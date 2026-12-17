"""CSV/XLSX ingestion, column alias normalization, and SKU catalog merging."""

import io
import re
from pathlib import Path

import pandas as pd

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
MAX_ROWS_PER_UPLOAD = 5000
ALLOWED_EXTENSIONS = {".csv", ".xlsx"}

REQUIRED_SETTLEMENT_COLUMNS = (
    "order_id",
    "order_item_id",
    "sku",
    "zone",
    "order_date",
    "selling_price_inr",
    "billed_shipping_ex_gst",
    "billed_commission_ex_gst",
)

COLUMN_ALIASES: dict[str, str] = {
    "order_id": "order_id",
    "orderid": "order_id",
    "flipkart_order_id": "order_id",
    "order_item_id": "order_item_id",
    "orderitemid": "order_item_id",
    "item_id": "order_item_id",
    "sku": "sku",
    "seller_sku": "sku",
    "sku_id": "sku",
    "fsn_sku": "sku",
    "zone": "zone",
    "shipping_zone": "zone",
    "delivery_zone": "zone",
    "order_date": "order_date",
    "dispatch_date": "order_date",
    "created_date": "order_date",
    "settlement_date": "settlement_date",
    "payout_date": "settlement_date",
    "billing_date": "settlement_date",
    "selling_price_inr": "selling_price_inr",
    "selling_price": "selling_price_inr",
    "sale_amount": "selling_price_inr",
    "item_price": "selling_price_inr",
    "selling_amount": "selling_price_inr",
    "billed_shipping_ex_gst": "billed_shipping_ex_gst",
    "shipping_fee": "billed_shipping_ex_gst",
    "billed_shipping_fee": "billed_shipping_ex_gst",
    "logistics_fee": "billed_shipping_ex_gst",
    "shipping_charges": "billed_shipping_ex_gst",
    "billed_commission_ex_gst": "billed_commission_ex_gst",
    "commission_fee": "billed_commission_ex_gst",
    "referral_fee": "billed_commission_ex_gst",
    "marketplace_fee": "billed_commission_ex_gst",
    "commission": "billed_commission_ex_gst",
    "product_title": "product_title",
    "title": "product_title",
    "product_name": "product_title",
    "category": "category",
    "vertical": "category",
    "product_category": "category",
    "dead_weight_g": "dead_weight_g",
    "dead_weight": "dead_weight_g",
    "weight_g": "dead_weight_g",
    "weight_grams": "dead_weight_g",
    "length_cm": "length_cm",
    "length": "length_cm",
    "breadth_cm": "breadth_cm",
    "breadth": "breadth_cm",
    "width_cm": "width_cm_alias",
    "height_cm": "height_cm",
    "height": "height_cm",
    "billed_weight_slab": "billed_weight_slab",
    "weight_slab": "billed_weight_slab",
    "gst_on_fees_inr": "gst_on_fees_inr",
    "gst_on_fees": "gst_on_fees_inr",
    "fee_gst": "gst_on_fees_inr",
}

ZONE_ALIASES: dict[str, str] = {
    "local": "local",
    "zonal": "zonal",
    "regional": "zonal",
    "national": "national",
}


class IngestionValidationError(Exception):
    """Structured validation error raised on bad upload files or schemas."""

    def __init__(
        self,
        message: str,
        code: str = "VALIDATION_ERROR",
        missing_columns: list[str] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.missing_columns = missing_columns or []


def _normalize_header(raw_header: object) -> str:
    cleaned = str(raw_header).strip().lower()
    cleaned = re.sub(r"[^a-z0-9]+", "_", cleaned).strip("_")
    mapped = COLUMN_ALIASES.get(cleaned, cleaned)
    return "breadth_cm" if mapped == "width_cm_alias" else mapped


def _read_tabular_bytes(
    content: bytes,
    filename: str,
    max_upload_mb: int = 5,
    label: str = "settlement_file",
) -> pd.DataFrame:
    if not content:
        raise IngestionValidationError(f"{label} is empty.", code="EMPTY_FILE")

    max_bytes = max_upload_mb * 1024 * 1024
    if len(content) > max_bytes:
        raise IngestionValidationError(
            f"{label} exceeds the {max_upload_mb} MB upload limit.",
            code="FILE_TOO_LARGE",
        )

    ext = Path(filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise IngestionValidationError(
            f"Unsupported file format '{ext or 'unknown'}' for {label}. Upload .csv or .xlsx.",
            code="UNSUPPORTED_FORMAT",
        )

    try:
        buffer = io.BytesIO(content)
        df = pd.read_csv(buffer) if ext == ".csv" else pd.read_excel(buffer, engine="openpyxl")
    except Exception as exc:
        raise IngestionValidationError(
            f"Could not parse {label} ({filename}): {exc}",
            code="PARSE_ERROR",
        ) from exc

    if df.empty:
        raise IngestionValidationError(f"{label} contains 0 order rows.", code="EMPTY_ROWS")

    if len(df) > MAX_ROWS_PER_UPLOAD:
        raise IngestionValidationError(
            f"{label} exceeds maximum {MAX_ROWS_PER_UPLOAD} rows per upload.",
            code="ROW_LIMIT_EXCEEDED",
        )

    df = df.dropna(how="all").copy()
    if df.empty:
        raise IngestionValidationError(f"{label} contains only blank rows.", code="EMPTY_ROWS")

    normalized_cols = [_normalize_header(col) for col in df.columns]
    df.columns = normalized_cols
    # Keep first occurrence if duplicate aliased columns exist
    df = df.loc[:, ~df.columns.duplicated()]
    return df


def _validate_required_strings(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    for text_col in ("order_id", "order_item_id", "sku", "zone"):
        if out[text_col].isna().any():
            raise IngestionValidationError(
                f"Column '{text_col}' contains empty values.",
                code="MISSING_VALUES",
            )
        out[text_col] = out[text_col].astype(str).str.strip()
        if (out[text_col] == "").any():
            raise IngestionValidationError(
                f"Column '{text_col}' contains blank strings.",
                code="MISSING_VALUES",
            )
    out["sku"] = out["sku"].str.upper()
    out["zone"] = out["zone"].str.lower().map(ZONE_ALIASES)
    if out["zone"].isna().any():
        raise IngestionValidationError(
            "Invalid 'zone' values. Allowed: local, zonal (regional), national.",
            code="INVALID_ZONE",
        )
    return out


def _validate_and_coerce_settlement(df: pd.DataFrame) -> pd.DataFrame:
    missing = [col for col in REQUIRED_SETTLEMENT_COLUMNS if col not in df.columns]
    if missing:
        raise IngestionValidationError(
            f"Missing required settlement columns: {', '.join(missing)}",
            code="MISSING_COLUMNS",
            missing_columns=missing,
        )

    out = _validate_required_strings(df)
    for num_col in ("selling_price_inr", "billed_shipping_ex_gst", "billed_commission_ex_gst"):
        coerced = pd.to_numeric(out[num_col], errors="coerce")
        if coerced.isna().any():
            raise IngestionValidationError(
                f"Column '{num_col}' must contain valid numeric values.",
                code="INVALID_NUMBER",
            )
        out[num_col] = coerced.astype(float)

    if (out["selling_price_inr"] <= 0).any():
        raise IngestionValidationError(
            "Column 'selling_price_inr' must be greater than 0.",
            code="INVALID_PRICE",
        )

    out["order_date"] = _normalize_date_series(out["order_date"], "order_date")
    if "settlement_date" in out.columns:
        raw_settlement = out["settlement_date"].fillna(out["order_date"])
        out["settlement_date"] = _normalize_date_series(raw_settlement, "settlement_date")
    else:
        out["settlement_date"] = out["order_date"]

    return out


def _normalize_date_series(series: pd.Series, column_name: str) -> pd.Series:
    parsed = pd.to_datetime(series, errors="coerce")
    if parsed.isna().any():
        raise IngestionValidationError(
            f"Column '{column_name}' contains invalid dates (expected YYYY-MM-DD).",
            code="INVALID_DATE",
        )
    return parsed.dt.strftime("%Y-%m-%d")


def _merge_sku_catalog(
    settlement_df: pd.DataFrame,
    catalog_df: pd.DataFrame | None,
) -> pd.DataFrame:
    merged = settlement_df.copy()
    optional_cols = (
        "product_title",
        "category",
        "dead_weight_g",
        "length_cm",
        "breadth_cm",
        "height_cm",
    )

    if catalog_df is not None:
        if "sku" not in catalog_df.columns:
            raise IngestionValidationError(
                "SKU catalog file must contain a 'sku' column.",
                code="MISSING_CATALOG_SKU",
                missing_columns=["sku"],
            )
        cat = catalog_df.copy()
        cat["sku"] = cat["sku"].astype(str).str.strip().str.upper()
        cat = cat.drop_duplicates(subset=["sku"], keep="first")
        keep_cols = ["sku", *[c for c in optional_cols if c in cat.columns]]
        merged = merged.merge(cat[keep_cols], on="sku", how="left", suffixes=("", "_cat"))

        for col in optional_cols:
            cat_col = f"{col}_cat"
            if cat_col in merged.columns:
                if col in merged.columns:
                    merged[col] = merged[col].combine_first(merged[cat_col])
                else:
                    merged[col] = merged[cat_col]
                merged.drop(columns=[cat_col], inplace=True)

    for num_col in ("dead_weight_g", "length_cm", "breadth_cm", "height_cm", "gst_on_fees_inr"):
        if num_col in merged.columns:
            merged[num_col] = pd.to_numeric(merged[num_col], errors="coerce")
        else:
            merged[num_col] = float("nan")

    if "product_title" not in merged.columns:
        merged["product_title"] = merged["sku"]
    else:
        merged["product_title"] = merged["product_title"].fillna(merged["sku"]).astype(str)

    if "category" not in merged.columns:
        merged["category"] = "general_merchandise"
    else:
        merged["category"] = (
            merged["category"]
            .fillna("general_merchandise")
            .astype(str)
            .str.strip()
            .str.lower()
            .str.replace(" ", "_", regex=False)
        )

    if "billed_weight_slab" not in merged.columns:
        merged["billed_weight_slab"] = ""
    else:
        merged["billed_weight_slab"] = (
            merged["billed_weight_slab"].fillna("").astype(str).str.strip()
        )

    return merged


def parse_and_merge_uploads(
    settlement_bytes: bytes,
    settlement_filename: str,
    catalog_bytes: bytes | None = None,
    catalog_filename: str | None = None,
    max_upload_mb: int = 5,
) -> pd.DataFrame:
    """Parse settlement + optional SKU catalog bytes and return normalized DataFrame."""
    raw_settlement = _read_tabular_bytes(
        settlement_bytes,
        settlement_filename,
        max_upload_mb=max_upload_mb,
        label="settlement_file",
    )
    settlement_df = _validate_and_coerce_settlement(raw_settlement)

    catalog_df: pd.DataFrame | None = None
    if catalog_bytes is not None and len(catalog_bytes) > 0:
        catalog_df = _read_tabular_bytes(
            catalog_bytes,
            catalog_filename or "sku_catalog.csv",
            max_upload_mb=max_upload_mb,
            label="sku_catalog_file",
        )

    return _merge_sku_catalog(settlement_df, catalog_df)


def load_sample_dataframes() -> pd.DataFrame:
    """Load the built-in 12-order Flipkart sample dataset through the ingestion pipeline."""
    sample_dir = DATA_DIR / "sample_dataset"
    settlement_path = sample_dir / "sample_settlement.csv"
    catalog_path = sample_dir / "sample_sku_catalog.csv"

    return parse_and_merge_uploads(
        settlement_bytes=settlement_path.read_bytes(),
        settlement_filename=settlement_path.name,
        catalog_bytes=catalog_path.read_bytes(),
        catalog_filename=catalog_path.name,
    )
