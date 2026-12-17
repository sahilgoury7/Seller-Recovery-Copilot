import type {
  AuditDetailResponse,
  AuditListResponse,
  DiscrepancyItem,
  DiscrepancyStatusPatchRequest,
  DraftGenerationResponse,
  HealthResponse,
  SellerTier,
} from "@/types/audit";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || "http://localhost:8000"
).replace(/\/$/, "");

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly missingColumns: string[];

  constructor(
    message: string,
    status: number,
    code = "API_ERROR",
    missingColumns: string[] = []
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.missingColumns = missingColumns;
  }
}

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  if (response.ok) {
    return (await response.json()) as T;
  }

  let detail = `Request failed (${response.status})`;
  let code = "API_ERROR";
  let missingColumns: string[] = [];

  try {
    const body = (await response.json()) as {
      detail?: string;
      code?: string;
      missing_columns?: string[];
    };
    if (body.detail) detail = body.detail;
    if (body.code) code = body.code;
    if (Array.isArray(body.missing_columns)) missingColumns = body.missing_columns;
  } catch {
    // Non-JSON error body
  }

  throw new ApiClientError(detail, response.status, code, missingColumns);
}

export async function getHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/v1/health`, { cache: "no-store" });
  return parseJsonOrThrow<HealthResponse>(res);
}

export async function runSampleAudit(
  sellerTier: SellerTier = "bronze",
  referenceDate?: string
): Promise<AuditDetailResponse> {
  const payload: { seller_tier: SellerTier; reference_date?: string } = {
    seller_tier: sellerTier,
  };
  if (referenceDate) payload.reference_date = referenceDate;

  const res = await fetch(`${API_BASE_URL}/api/v1/audits/sample`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<AuditDetailResponse>(res);
}

export async function uploadAudit(params: {
  settlementFile: File;
  skuCatalogFile?: File | null;
  sellerTier: SellerTier;
  referenceDate?: string;
}): Promise<AuditDetailResponse> {
  const formData = new FormData();
  formData.append("settlement_file", params.settlementFile);
  if (params.skuCatalogFile) {
    formData.append("sku_catalog_file", params.skuCatalogFile);
  }
  formData.append("seller_tier", params.sellerTier);
  if (params.referenceDate) {
    formData.append("reference_date", params.referenceDate);
  }

  const res = await fetch(`${API_BASE_URL}/api/v1/audits/upload`, {
    method: "POST",
    body: formData,
  });
  return parseJsonOrThrow<AuditDetailResponse>(res);
}

export async function listAudits(): Promise<AuditListResponse> {
  const res = await fetch(`${API_BASE_URL}/api/v1/audits`, { cache: "no-store" });
  return parseJsonOrThrow<AuditListResponse>(res);
}

export async function getAuditDetail(auditId: string): Promise<AuditDetailResponse> {
  const res = await fetch(`${API_BASE_URL}/api/v1/audits/${encodeURIComponent(auditId)}`, {
    cache: "no-store",
  });
  return parseJsonOrThrow<AuditDetailResponse>(res);
}

export async function generateOrGetDraft(
  discrepancyId: string,
  regenerate = false
): Promise<DraftGenerationResponse> {
  const res = await fetch(
    `${API_BASE_URL}/api/v1/discrepancies/${encodeURIComponent(discrepancyId)}/draft`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ regenerate }),
    }
  );
  return parseJsonOrThrow<DraftGenerationResponse>(res);
}

export async function patchDiscrepancyStatus(
  discrepancyId: string,
  payload: DiscrepancyStatusPatchRequest
): Promise<DiscrepancyItem> {
  const res = await fetch(
    `${API_BASE_URL}/api/v1/discrepancies/${encodeURIComponent(discrepancyId)}/status`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );
  return parseJsonOrThrow<DiscrepancyItem>(res);
}

export function getExportCsvUrl(auditId: string): string {
  return `${API_BASE_URL}/api/v1/audits/${encodeURIComponent(auditId)}/export`;
}

export function getClaimPackageUrl(discrepancyId: string): string {
  return `${API_BASE_URL}/api/v1/discrepancies/${encodeURIComponent(discrepancyId)}/package`;
}
