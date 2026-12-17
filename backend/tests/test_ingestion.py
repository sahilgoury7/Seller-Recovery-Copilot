"""Unit tests for CSV/XLSX ingestion, column alias mapping, and validation guards."""

import io

import pandas as pd
import pytest

from app.services.ingestion import (
    IngestionValidationError,
    load_sample_dataframes,
    parse_and_merge_uploads,
)


def test_load_sample_dataset_merges_catalog_cleanly() -> None:
    """Verify sample CSVs load all 12 rows and keep missing-weight row intact."""
    df = load_sample_dataframes()
    assert len(df) == 12
    assert set(df["zone"].unique()) == {"local", "zonal", "national"}

    missing_row = df.loc[df["order_item_id"] == "OI9010"].iloc[0]
    assert pd.isna(missing_row["dead_weight_g"])
    assert missing_row["product_title"] == "Handcrafted Table Lamp"


def test_messy_header_aliases_and_regional_zone_mapping() -> None:
    """Verify case-insensitive aliases and 'Regional' -> 'zonal' normalization."""
    csv_text = (
        "Order ID,OrderItemId,Seller SKU,Delivery Zone,Dispatch Date,"
        "Sale Amount,Logistics Fee,Referral Fee,Dead Weight,Width cm,Length,Height\n"
        "OD101,OI101, sku-a1 ,Regional,2026-12-10,1200,113,132,350,15,20,5\n"
    ).encode("utf-8")

    df = parse_and_merge_uploads(csv_text, "messy_flipkart.csv")
    assert len(df) == 1
    row = df.iloc[0]
    assert row["order_id"] == "OD101"
    assert row["sku"] == "SKU-A1"
    assert row["zone"] == "zonal"
    assert row["settlement_date"] == "2026-12-10"
    assert row["breadth_cm"] == 15.0
    assert row["dead_weight_g"] == 350.0


def test_xlsx_upload_roundtrip() -> None:
    """Verify .xlsx Excel settlement and SKU catalog merge."""
    settlement_df = pd.DataFrame(
        [
            {
                "Order ID": "OD202",
                "Order Item ID": "OI202",
                "SKU": "mouse-500",
                "Zone": "National",
                "Order Date": "2026-12-12",
                "Selling Price": 1299.0,
                "Shipping Fee": 115.0,
                "Commission Fee": 116.91,
            }
        ]
    )
    catalog_df = pd.DataFrame(
        [
            {
                "SKU": "MOUSE-500",
                "Product Name": "Wireless Optical Mouse",
                "Category": "electronics_small",
                "Dead Weight": 480,
                "Length": 14,
                "Breadth": 10,
                "Height": 6,
            }
        ]
    )
    s_buf = io.BytesIO()
    c_buf = io.BytesIO()
    settlement_df.to_excel(s_buf, index=False, engine="openpyxl")
    catalog_df.to_excel(c_buf, index=False, engine="openpyxl")

    df = parse_and_merge_uploads(
        settlement_bytes=s_buf.getvalue(),
        settlement_filename="settlement.xlsx",
        catalog_bytes=c_buf.getvalue(),
        catalog_filename="catalog.xlsx",
    )
    assert len(df) == 1
    assert df.iloc[0]["product_title"] == "Wireless Optical Mouse"
    assert df.iloc[0]["dead_weight_g"] == 480.0


def test_missing_required_columns_raises_validation_error() -> None:
    """Verify missing required headers produce structured IngestionValidationError."""
    bad_csv = b"order_id,sku,zone\nOD1,SKU1,local\n"
    with pytest.raises(IngestionValidationError) as exc_info:
        parse_and_merge_uploads(bad_csv, "bad.csv")

    err = exc_info.value
    assert err.code == "MISSING_COLUMNS"
    assert "order_item_id" in err.missing_columns
    assert "billed_shipping_ex_gst" in err.missing_columns


def test_file_extension_empty_and_size_guards() -> None:
    """Verify format, empty file, and MB cap protections."""
    with pytest.raises(IngestionValidationError) as ext_err:
        parse_and_merge_uploads(b"a,b\n1,2\n", "report.pdf")
    assert ext_err.value.code == "UNSUPPORTED_FORMAT"

    with pytest.raises(IngestionValidationError) as empty_err:
        parse_and_merge_uploads(b"", "empty.csv")
    assert empty_err.value.code == "EMPTY_FILE"

    oversized = b"a" * (2 * 1024 * 1024)
    with pytest.raises(IngestionValidationError) as size_err:
        parse_and_merge_uploads(oversized, "big.csv", max_upload_mb=1)
    assert size_err.value.code == "FILE_TOO_LARGE"
