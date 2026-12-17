export interface BrandingConfig {
  appName: string;
  tagline: string;
  hackathonBadge: string;
}

export const BRANDING: BrandingConfig = {
  appName: process.env.NEXT_PUBLIC_APP_NAME?.trim() || "Seller Recovery Copilot",
  tagline: process.env.NEXT_PUBLIC_TAGLINE?.trim() || "Hisaab Python • Proof AI",
  hackathonBadge: process.env.NEXT_PUBLIC_HACKATHON_BADGE?.trim() || "",
};
