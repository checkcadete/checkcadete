"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/common/Icon";
import {
  disablePush,
  enablePush,
  getPushState,
  isPushSupported,
  needsInstallForPush,
} from "@/lib/notifications/push";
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

export default function CadetNotificationSettingsPage() {
  const [pushState, setPushState] = useState<PushState>("default");
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isTestingPush, setIsTestingPush] = useState(false);
  const [isTogglingPush, setIsTogglingPush] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const [mutedTypes, setMutedTypes] = useState<string[]>([]);
  const isIosNotInstalled = needsInstallForPush();

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      try {
        const [pState, sData] = await Promise.all([
          getPushState(),
          fetchNotificationSettings(),
        ]);
        setPushState(pState);
        setSettings(sData);
        setMutedTypes(sData.mutedTypes || []);
      } catch (err: any) {
        console.error("Failed to load cadet notification settings:", err);
        setFeedback({
          type: "error",
          message: "Não foi possível carregar as tuas definições de notificações.",
        });
      } finally {
        setIsLoading(false);
      }
    }

    void load();
  }, []);

  const handleTogglePush = async () => {
    setIsTogglingPush(true);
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
            message: "Notificações push activadas com sucesso!",
          });
        } else if (newState === "denied") {
          setFeedback({
            type: "error",
            message:
              "Bloqueaste as notificações no teu browser. Para autorizar, clica no ícone na barra de endereço.",
          });
        }
      }
    } catch (err: any) {
      console.error("Push toggle error in app:", err);
      setFeedback({
        type: "error",
        message: err?.message || "Erro ao alterar o estado das notificações.",
      });
    } finally {
      setIsTogglingPush(false);
    }
  };

  const handleSendTestPush = async () => {
    setIsTestingPush(true);
    setFeedback(null);
    try {
      await sendTestPush();
      setFeedback({
        type: "success",
        message: "Notificação de teste enviada! Verifica o ecrã do teu dispositivo.",
      });
    } catch (err: any) {
      console.error("Test push error in app:", err);
      setFeedback({
        type: "error",
        message: err?.message || "Falha ao enviar push de teste.",
      });
    } finally {
      setIsTestingPush(false);
    }
  };

  const handleToggleType = (typeKey: string) => {
    setMutedTypes((prev) =>
      prev.includes(typeKey)
        ? prev.filter((t) => t !== typeKey)
        : [...prev, typeKey]
    );
  };

  const handleSaveSettings = async () => {
    setIsSaving(true);
    setFeedback(null);
    try {
      await updateNotificationSettings({
        mutedTypes,
      });

      setFeedback({
        type: "success",
        message: "As tuas preferências de notificação foram guardadas!",
      });
    } catch (err: any) {
      console.error("Save settings error in app:", err);
      setFeedback({
        type: "error",
        message: err?.message || "Erro ao guardar preferências.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const cadetTypes: NotificationSettingsType[] =
    settings?.types.filter((t) => t.app === "APP") || [];

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-12">
      {/* Top Breadcrumb / Title */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Link
              href="/cadet"
              className="shrink-0 text-gray hover:text-ink transition-colors p-1 rounded-md"
              aria-label="Voltar"
            >
              <Icon name="ArrowLeft" size="sm" />
            </Link>
            <h1 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-ink flex items-center">
              <span className="text-turquoise mr-1">_</span>Definições de Notificações
            </h1>
          </div>
          <p className="text-xs text-gray ml-7">
            Escolhe que avisos queres receber no telemóvel e no sino da CheckCadete.
          </p>
        </div>
      </div>

      {/* Feedback banner */}
      {feedback && (
        <div
          className={`flex items-start gap-3 rounded-sm border p-4 text-xs ${
            feedback.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
              : feedback.type === "error"
              ? "border-red-500/30 bg-red-500/10 text-red-700"
              : "border-blue-500/30 bg-blue-500/10 text-blue-700"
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
          <span className="font-bold leading-relaxed">{feedback.message}</span>
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center p-16">
          <Icon name="Loader2" size="xl" className="text-purple animate-spin" />
        </div>
      ) : (
        <>
          {/* Card 1: Este Dispositivo */}
          <div className="rounded-sm border border-lavender/30 bg-surface p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-lavender/20 pb-4">
              <div>
                <h2 className="text-sm font-black uppercase tracking-wider text-ink flex items-center gap-2">
                  <Icon name="Bell" size="xs" className="text-purple" />
                  Avisos Push no Telemóvel
                </h2>
                <p className="text-xs text-gray mt-1">
                  Recebe avisos mesmo com a app fechada quando um reporte for resolvido ou uma reserva estiver pronta.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 sm:shrink-0">
                {pushState === "enabled" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    Activo
                  </span>
                ) : pushState === "denied" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 px-3 py-1 text-xs font-bold text-red-700">
                    Bloqueado
                  </span>
                ) : pushState === "server-off" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-yellow-500/15 px-3 py-1 text-xs font-bold text-yellow-700">
                    Servidor sem push
                  </span>
                ) : pushState === "unsupported" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-lavender/10 px-3 py-1 text-xs font-bold text-gray">
                    Não suportado
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-lavender/10 px-3 py-1 text-xs font-bold text-gray">
                    Desactivado
                  </span>
                )}

                {!isIosNotInstalled && pushState !== "server-off" && pushState !== "unsupported" && (
                  <button
                    type="button"
                    onClick={handleTogglePush}
                    disabled={pushState === "denied" || isTogglingPush}
                    aria-busy={isTogglingPush}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm px-4 py-2 text-xs font-black transition-all ${
                      pushState === "enabled"
                        ? "border border-lavender/40 text-ink hover:bg-lavender/10"
                        : "bg-purple text-white hover:bg-purple-dark"
                    } disabled:cursor-not-allowed disabled:opacity-50`}
                  >
                    {isTogglingPush && <Icon name="Loader2" size="xs" className="animate-spin" />}
                    {isTogglingPush
                      ? pushState === "enabled"
                        ? "A desactivar..."
                        : "A activar..."
                      : pushState === "enabled"
                      ? "Desactivar"
                      : "Activar Notificações"}
                  </button>
                )}
              </div>
            </div>

            {/* iPhone specific instruction banner */}
            {isIosNotInstalled && (
              <div className="rounded-sm bg-purple/10 border border-purple/30 p-4 text-xs text-ink space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-purple">
                  <Icon name="Smartphone" size="sm" />
                  <span>No iPhone: Adicionar ao Ecrã Principal</span>
                </div>
                <p className="text-[11px] text-gray leading-relaxed">
                  Para receberes notificações no iPhone, a app tem de estar no teu ecrã principal:
                  toca no botão de <strong>Partilhar ⬆️</strong> no Safari e depois em{" "}
                  <strong>Adicionar ao ecrã principal</strong>. Abre a CheckCadete a partir do novo
                  ícone e poderás activar as notificações aqui.
                </p>
              </div>
            )}

            {pushState === "denied" && (
              <div className="rounded-sm bg-red-500/10 border border-red-500/30 p-4 text-xs text-red-700 flex items-start gap-2.5">
                <Icon name="AlertTriangle" size="sm" className="shrink-0 mt-0.5" />
                <span>
                  Bloqueaste as notificações neste navegador. Para activar, toca no ícone de definições/cadeado
                  da página e autoriza as Notificações.
                </span>
              </div>
            )}

            {pushState === "enabled" && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs">
                <span className="text-gray">
                  Notificações activas. O teu telemóvel irá receber avisos em tempo real.
                </span>
                <button
                  type="button"
                  onClick={handleSendTestPush}
                  disabled={isTestingPush}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-lavender/40 px-3 py-1.5 text-xs font-bold text-ink hover:bg-lavender/10 transition-colors disabled:opacity-50"
                >
                  {isTestingPush ? (
                    <Icon name="Loader2" size="xs" className="animate-spin text-purple" />
                  ) : (
                    <Icon name="Send" size="xs" className="text-purple" />
                  )}
                  <span>Enviar teste</span>
                </button>
              </div>
            )}
          </div>

          {/* Card 2: Que avisos receber */}
          <div className="rounded-sm border border-lavender/30 bg-surface p-4 sm:p-6 shadow-sm space-y-4">
            <div className="border-b border-lavender/20 pb-3">
              <h2 className="text-sm font-black uppercase tracking-wider text-ink flex items-center gap-2">
                <Icon name="SlidersHorizontal" size="xs" className="text-purple" />
                Preferências de Alertas
              </h2>
              <p className="text-xs text-gray mt-1">
                Escolhe que tipo de novidades queres receber. Os avisos desligados continuam a aparecer
                no sino da app.
              </p>
            </div>

            <div className="divide-y divide-lavender/15">
              {cadetTypes.map((t) => {
                const isMuted = mutedTypes.includes(t.type);
                const isEnabled = !isMuted;

                return (
                  <div key={t.type} className="flex items-center justify-between py-3.5 gap-4">
                    <div className="space-y-0.5">
                      <p className="text-xs font-black text-ink">{t.label}</p>
                      <p className="text-[11px] text-gray leading-relaxed">{t.description}</p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={isEnabled}
                      aria-label={t.label}
                      onClick={() => handleToggleType(t.type)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-purple/40 focus-visible:ring-offset-2 ${
                        isEnabled ? "border-purple bg-purple" : "border-gray/40 bg-gray/25"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white shadow-md ring-1 ring-black/10 transition-transform ${
                          isEnabled ? "translate-x-[22px]" : "translate-x-[2px]"
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Save Action */}
          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleSaveSettings}
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-sm bg-purple px-6 py-2.5 text-xs font-black text-white hover:bg-purple-dark transition-all disabled:opacity-50 shadow-md"
            >
              {isSaving ? (
                <Icon name="Loader2" size="xs" className="animate-spin" />
              ) : (
                <Icon name="Save" size="xs" />
              )}
              <span>Guardar Preferências</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
