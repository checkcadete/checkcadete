"use client";

import React, { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { enablePush, getPushState, isPushSupported } from "@/lib/notifications/push";
import type { PushState } from "@/lib/notifications/types";
import { ApiError } from "@/lib/http/errors";

const DISMISSED_KEY = "checkcadete:admin:push-banner-dismissed-at";
const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

export function PushActivationBanner() {
  const [isVisible, setIsVisible] = useState(false);
  const [isActivating, setIsActivating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isPushSupported()) return;

    const dismissedAt = localStorage.getItem(DISMISSED_KEY);
    if (dismissedAt) {
      const timeSinceDismissed = Date.now() - parseInt(dismissedAt, 10);
      if (timeSinceDismissed < FOURTEEN_DAYS_MS) {
        return;
      }
    }

    void getPushState().then((state: PushState) => {
      // Mostrar apenas se estiver no estado inicial ('default')
      if (state === "default") {
        setIsVisible(true);
      }
    });
  }, []);

  const handleDismiss = () => {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    setIsVisible(false);
  };

  const handleActivate = async () => {
    setIsActivating(true);
    setError(null);
    try {
      const newState = await enablePush();
      if (newState === "enabled" || newState === "denied") {
        setIsVisible(false);
      }
    } catch (err) {
      console.warn("Banner activation error:", err);
      setError(
        err instanceof ApiError ? err.message : "Não foi possível activar as notificações neste dispositivo.",
      );
    } finally {
      setIsActivating(false);
    }
  };

  if (!isVisible) return null;

  return (
    <div className="animate-fade-in mb-4 flex flex-col justify-between gap-3 rounded-lg border border-[#14E8C4]/40 bg-[#14E8C4]/5 p-4 shadow-sm sm:flex-row sm:items-center">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 shrink-0 rounded-lg bg-[#14E8C4]/20 p-2 text-[#14E8C4]">
          <Icon name="Bell" size="sm" />
        </div>
        <div className="space-y-0.5">
          <p className="text-text-primary text-xs font-bold tracking-tight uppercase">
            Activar Notificações do Staff
          </p>
          <p className="text-text-secondary text-[11px] leading-relaxed">
            Sabe imediatamente quando um posto ficar inutilizável, quando te atribuírem um ticket ou
            quando um ticket passar o prazo de SLA.
          </p>
          {error && <p className="text-[11px] font-medium text-red-400">{error}</p>}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
        <Button size="sm" variant="ghost" onClick={handleDismiss}>
          Agora não
        </Button>
        <Button
          size="sm"
          variant="primary"
          onClick={handleActivate}
          isLoading={isActivating}
          iconLeft="Check"
        >
          Activar
        </Button>
      </div>
    </div>
  );
}
