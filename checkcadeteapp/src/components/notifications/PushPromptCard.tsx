"use client";

import React, { useEffect, useState } from "react";
import { Icon } from "@/components/common/Icon";
import {
  enablePush,
  getPushState,
  isPushSupported,
  needsInstallForPush,
} from "@/lib/notifications/push";
import type { PushState } from "@/lib/notifications/types";

const DISMISSED_KEY = "checkcadete:app:push-prompt-dismissed-at";
const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

export function PushPromptCard() {
  const [isVisible, setIsVisible] = useState(false);
  const [isActivating, setIsActivating] = useState(false);

  useEffect(() => {
    if (!isPushSupported() || needsInstallForPush()) return;

    const dismissedAt = localStorage.getItem(DISMISSED_KEY);
    if (dismissedAt) {
      const timeSinceDismissed = Date.now() - parseInt(dismissedAt, 10);
      if (timeSinceDismissed < FOURTEEN_DAYS_MS) {
        return;
      }
    }

    void getPushState().then((state: PushState) => {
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
    try {
      const newState = await enablePush();
      if (newState === "enabled" || newState === "denied") {
        setIsVisible(false);
      }
    } catch (err) {
      console.warn("Cadet push activation error:", err);
    } finally {
      setIsActivating(false);
    }
  };

  if (!isVisible) return null;

  return (
    <div className="my-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-sm border border-purple/30 bg-purple/5 p-4 shadow-sm animate-in fade-in">
      <div className="flex items-start gap-3">
        <div className="rounded-sm bg-purple/10 p-2 text-purple shrink-0 mt-0.5">
          <Icon name="Bell" size="sm" />
        </div>
        <div className="space-y-0.5">
          <p className="text-xs font-black text-ink uppercase tracking-tight">
            Queres ser avisado das tuas actividades?
          </p>
          <p className="text-[11px] text-gray leading-relaxed">
            Activa as notificações para receberes um aviso no telemóvel quando os teus reportes forem
            resolvidos ou a tua reserva da PlayStation estiver a começar.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
        <button
          type="button"
          onClick={handleDismiss}
          className="px-3 py-1.5 text-xs font-bold text-gray hover:text-ink transition-colors"
        >
          Agora não
        </button>
        <button
          type="button"
          onClick={handleActivate}
          disabled={isActivating}
          className="flex items-center gap-1.5 rounded-sm bg-purple px-3.5 py-1.5 text-xs font-black text-white hover:bg-purple-dark transition-all disabled:opacity-50"
        >
          {isActivating ? (
            <Icon name="Loader2" size="xs" className="animate-spin" />
          ) : (
            <Icon name="Check" size="xs" />
          )}
          <span>Activar</span>
        </button>
      </div>
    </div>
  );
}
