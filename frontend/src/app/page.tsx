"use client";

import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { BRANDING } from "@/lib/branding";
import { getHealth } from "@/services/apiClient";
import type { HealthResponse } from "@/types/audit";

export default function HomePage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>("");

  useEffect(() => {
    let active = true;
    getHealth()
      .then((data) => {
        if (active) setHealth(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : "Backend unreachable");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="mx-auto max-w-4xl p-6 space-y-6">
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">{BRANDING.appName}</h1>
            <p className="text-sm text-[var(--text-secondary)]">{BRANDING.tagline}</p>
          </div>
          {health ? (
            <Badge tone={health.groq_configured ? "success" : "warning"}>
              {health.groq_configured ? "Backend + Groq Live" : "Backend Ready (Template Mode)"}
            </Badge>
          ) : errorMsg ? (
            <Badge tone="danger">Backend Offline</Badge>
          ) : (
            <Badge tone="neutral">Checking Backend...</Badge>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary">Primary Action</Button>
          <Button variant="secondary">Secondary Action</Button>
        </div>
      </Card>
    </main>
  );
}
