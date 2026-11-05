"use client";

import React, { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { disablePush, enablePush, getPushState, isPushSupported } from "@/lib/notifications/push";
import {
  fetchNotificationSettings,
  sendTestPush,
  updateNotificationSettings,
} from "@/lib/notifications/client";
import type {
  NotificationSettings,
  NotificationSettingsType,
  PushState,
} from "@/lib/notifications/types";
import { ApiError } from "@/lib/http/errors";

export default function NotificationSettingsPage() {
  const [pushState, setPushState] = useState<PushState>("default");
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isTestingPush, setIsTestingPush] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  // Horário de silêncio
  const [quietHoursEnabled, setQuietHoursEnabled] = useState(false);
  const [quietStart, setQuietStart] = useState("22:00");
  const [quietEnd, setQuietEnd] = useState("07:00");

  // Tipos silenciados locais
  const [mutedTypes, setMutedTypes] = useState<string[]>([]);

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      try {
        const [pState, sData] = await Promise.all([getPushState(), fetchNotificationSettings()]);
        setPushState(pState);
        setSettings(sData);
        setMutedTypes(sData.mutedTypes || []);

        if (sData.quietHoursStart && sData.quietHoursEnd) {
          setQuietHoursEnabled(true);
          setQuietStart(sData.quietHoursStart);
          setQuietEnd(sData.quietHoursEnd);
        } else {
          setQuietHoursEnabled(false);
        }
      } catch (err: any) {
        console.error("Failed to load notification settings:", err);
        setFeedback({
          type: "error",
          message:
            err instanceof ApiError
              ? err.message
              : "Não foi possível carregar as definições de notificações.",
        });
      } finally {
        setIsLoading(false);
      }
    }

    void load();
  }, []);

  const handleTogglePush = async () => {
    setFeedback(null);
    try {
      if (pushState === "enabled") {
        await disablePush();
        setPushState("default");
        setFeedback({
          type: "info",
          message: "Notificações push desactivadas neste dispositivo.",
        });
      } else {
        const newState = await enablePush();
        setPushState(newState);
        if (newState === "enabled") {
          setFeedback({
            type: "success",
            message: "Notificações push activadas com sucesso neste dispositivo!",
          });
        } else if (newState === "denied") {
          setFeedback({
            type: "error",
            message:
              "Bloqueaste as notificações no browser. Para autorizar, clica no ícone na barra de endereço.",
          });
        }
      }
    } catch (err: any) {
      console.error("Push toggle error:", err);
      setFeedback({
        type: "error",
        message: err?.message || "Erro ao alterar o estado das notificações push.",
      });
    }
  };

  const handleSendTestPush = async () => {
    setIsTestingPush(true);
    setFeedback(null);
    try {
      const result = await sendTestPush();
      const extras = [
        result.removed > 0 ? `${result.removed} removido(s) por já não existirem` : null,
        result.failed > 0 ? `${result.failed} com falha` : null,
      ].filter(Boolean);
      setFeedback({
        type: result.sent > 0 ? "success" : "error",
        message:
          result.sent > 0
            ? `Notificação de teste enviada para ${result.sent} de ${result.devices} dispositivo(s). Verifica o teu dispositivo.${extras.length ? ` (${extras.join(", ")})` : ""}`
            : `Não foi possível entregar o teste em nenhum dos ${result.devices} dispositivo(s) registado(s)${extras.length ? ` (${extras.join(", ")})` : ""}.`,
      });
    } catch (err: any) {
      console.error("Test push error:", err);
      setFeedback({
        type: "error",
        message:
          err?.message || "Falha ao enviar notificação de teste. Confirma se o push está activo.",
      });
    } finally {
      setIsTestingPush(false);
    }
  };

  const handleToggleType = (typeKey: string) => {
    setMutedTypes((prev) =>
      prev.includes(typeKey) ? prev.filter((t) => t !== typeKey) : [...prev, typeKey],
    );
  };

  const handleSaveSettings = async () => {
    setIsSaving(true);
    setFeedback(null);
    try {
      const qStart = quietHoursEnabled ? quietStart : null;
      const qEnd = quietHoursEnabled ? quietEnd : null;

      const message = await updateNotificationSettings({
        mutedTypes,
        quietHoursStart: qStart,
        quietHoursEnd: qEnd,
      });

      setFeedback({
        type: "success",
        message: message || "Preferências de notificação gravadas com sucesso!",
      });
    } catch (err: any) {
      console.error("Save settings error:", err);
      setFeedback({
        type: "error",
        message: err?.message || "Erro ao gravar preferências de notificação.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Filtra tipos destinados ao ADMIN (staff)
  const adminTypes: NotificationSettingsType[] =
    settings?.types.filter((t) => t.app === "ADMIN") || [];

  return (
    <div className="w-full space-y-6">
      {/* Page Header */}
      <div className="border-border/40 flex flex-col justify-between gap-4 border-b pb-5 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-text-primary font-heading text-xl font-black tracking-tight uppercase md:text-2xl">
              <span className="text-[#14E8C4]">_</span>Definições de Notificações
            </h1>
          </div>
          <p className="text-text-secondary mt-1 text-xs">
            Gere os alertas em tempo real no sino 🔔 e os avisos do sistema (Web Push) para o staff.
          </p>
        </div>
      </div>

      {/* Feedback banner */}
      {feedback && (
        <div
          className={`flex items-start gap-3 rounded-lg border p-3.5 text-xs ${
            feedback.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
              : feedback.type === "error"
                ? "border-red-500/30 bg-red-500/10 text-red-400"
                : "border-blue-500/30 bg-blue-500/10 text-blue-400"
          }`}
        >
          <Icon
            name={
              feedback.type === "success"
                ? "CheckCircle2"
                : feedback.type === "error"
                  ? "AlertCircle"
                  : "Info"
            }
            size="sm"
            className="mt-0.5 shrink-0"
          />
          <span className="leading-relaxed font-medium">{feedback.message}</span>
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center p-16">
          <Icon name="Loader2" size="xl" className="animate-spin text-[#14E8C4]" />
        </div>
      ) : (
        <>
          {/* Card 1: Este Dispositivo (Web Push) */}
          <Card className="bg-surface border-border space-y-4 p-5 sm:p-6">
            <div className="border-border/60 flex flex-col justify-between gap-4 border-b pb-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <h2 className="text-text-primary flex items-center gap-2 text-sm font-bold tracking-wider uppercase">
                  <Icon name="Monitor" size="xs" className="text-[#14E8C4]" />
                  Avisos Push neste Dispositivo
                </h2>
                <p className="text-text-secondary mt-1 text-xs">
                  Recebe avisos instantâneos do sistema no computador ou telemóvel mesmo com o
                  painel fechado.
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-3">
                {pushState === "enabled" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-400">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                    Activo
                  </span>
                ) : pushState === "denied" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 px-2.5 py-1 text-xs font-bold text-red-400">
                    Bloqueado
                  </span>
                ) : pushState === "server-off" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-yellow-500/15 px-2.5 py-1 text-xs font-bold text-yellow-400">
                    Indisponível no Servidor
                  </span>
                ) : pushState === "unsupported" ? (
                  <span className="bg-surface-muted text-text-secondary inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold">
                    Browser sem suporte
                  </span>
                ) : (
                  <span className="bg-surface-muted text-text-secondary inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold">
                    Desactivado
                  </span>
                )}

                {pushState !== "server-off" && pushState !== "unsupported" && (
                  <Button
                    size="sm"
                    variant={pushState === "enabled" ? "outline" : "primary"}
                    onClick={handleTogglePush}
                    disabled={pushState === "denied"}
                  >
                    {pushState === "enabled" ? "Desactivar Push" : "Activar Notificações"}
                  </Button>
                )}
              </div>
            </div>

            {pushState === "denied" && (
              <div className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">
                <Icon name="AlertTriangle" size="sm" className="mt-0.5 shrink-0" />
                <span>
                  Bloqueaste as notificações neste browser. Para activar, clica no ícone 🔒 na barra
                  de endereço do navegador e autoriza as Notificações para este site.
                </span>
              </div>
            )}

            {pushState === "enabled" && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs">
                <span className="text-text-secondary">
                  Tudo pronto. O teu browser está registado para receber avisos do staff.
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  iconLeft="Send"
                  onClick={handleSendTestPush}
                  isLoading={isTestingPush}
                >
                  Enviar Push de Teste
                </Button>
              </div>
            )}
          </Card>

          {/* Card 2: Horário de Silêncio */}
          <Card className="bg-surface border-border space-y-4 p-5 sm:p-6">
            <div className="border-border/60 flex items-center justify-between gap-4 border-b pb-4">
              <div className="min-w-0 flex-1">
                <h2 className="text-text-primary flex items-center gap-2 text-sm font-bold tracking-wider uppercase">
                  <Icon name="Moon" size="xs" className="text-[#14E8C4]" />
                  Horário de Silêncio (Não Incomodar)
                </h2>
                <p className="text-text-secondary mt-1 text-xs">
                  Neste horário não recebes notificações no dispositivo. Os alertas continuam a
                  aparecer no sino 🔔 sem interrupções.
                </p>
              </div>

              <label className="relative inline-flex shrink-0 cursor-pointer items-center">
                <input
                  type="checkbox"
                  checked={quietHoursEnabled}
                  onChange={(e) => setQuietHoursEnabled(e.target.checked)}
                  className="peer sr-only"
                />
                <div className="peer bg-surface-muted h-6 w-11 rounded-full peer-checked:bg-[#14E8C4] peer-focus:outline-none after:absolute after:top-[2px] after:left-[2px] after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-all after:content-[''] peer-checked:after:translate-x-full peer-checked:after:border-white" />
              </label>
            </div>

            {quietHoursEnabled && (
              <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-text-secondary block text-[11px] font-bold tracking-wider uppercase">
                    Início do Silêncio (Hora de Luanda):
                  </label>
                  <input
                    type="time"
                    value={quietStart}
                    onChange={(e) => setQuietStart(e.target.value)}
                    className="bg-background border-border text-text-primary w-full rounded-sm border px-3 py-2 text-xs focus:border-[#14E8C4] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-text-secondary block text-[11px] font-bold tracking-wider uppercase">
                    Fim do Silêncio (Hora de Luanda):
                  </label>
                  <input
                    type="time"
                    value={quietEnd}
                    onChange={(e) => setQuietEnd(e.target.value)}
                    className="bg-background border-border text-text-primary w-full rounded-sm border px-3 py-2 text-xs focus:border-[#14E8C4] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </Card>

          {/* Card 3: Tipos de Alerta do Staff */}
          <Card className="bg-surface border-border space-y-4 p-5 sm:p-6">
            <div className="border-border/60 border-b pb-3">
              <h2 className="text-text-primary flex items-center gap-2 text-sm font-bold tracking-wider uppercase">
                <Icon name="Bell" size="xs" className="text-[#14E8C4]" />
                Tipos de Alerta que Desejas Receber
              </h2>
              <p className="text-text-secondary mt-1 text-xs">
                Desliga os alertas que não te interessam receber no dispositivo (continuam no sino).
              </p>
            </div>

            <div className="divide-border/60 divide-y">
              {adminTypes.length === 0 && (
                <p className="text-text-secondary py-3.5 text-xs">
                  Ainda não há alertas do painel para ti. Os tipos disponíveis dependem das áreas a
                  que tens acesso.
                </p>
              )}
              {adminTypes.map((t) => {
                const isMuted = mutedTypes.includes(t.type);
                const isEnabled = !isMuted;

                return (
                  <div key={t.type} className="flex items-center justify-between gap-4 py-3.5">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-text-primary text-xs font-bold">{t.label}</p>
                      <p className="text-text-secondary text-[11px] leading-relaxed">
                        {t.description}
                      </p>
                    </div>

                    <label className="relative inline-flex shrink-0 cursor-pointer items-center">
                      <input
                        type="checkbox"
                        checked={isEnabled}
                        onChange={() => handleToggleType(t.type)}
                        className="peer sr-only"
                      />
                      <div className="peer bg-surface-muted h-5 w-9 rounded-full peer-checked:bg-[#14E8C4] peer-focus:outline-none after:absolute after:top-[2px] after:left-[2px] after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all after:content-[''] peer-checked:after:translate-x-full peer-checked:after:border-white" />
                    </label>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Save Action */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              size="md"
              variant="primary"
              iconLeft="Save"
              onClick={handleSaveSettings}
              isLoading={isSaving}
            >
              Gravar Preferências
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
