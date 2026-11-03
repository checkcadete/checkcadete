"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import type { EventResponseDto } from "@/shared/api/generated/models";
import { Icon } from "@/components/common/Icon";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { INTL_LOCALE } from "@/shared/i18n/config";

type EventItem = EventResponseDto & { color: string };

interface EventDetailModalProps {
  event: EventItem | null;
  onClose: () => void;
}

const formatDescription = (text: string) => {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/_(.*?)_/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[(.*?)\]\((.*?)\)/g, "$1")
    .replace(/#+\s*/g, "")
    .replace(/^-\s+/gm, "• ")
    .trim();
};

export const EventDetailModal: React.FC<EventDetailModalProps> = ({
  event,
  onClose,
}) => {
  const { t, locale } = useI18n();
  const kindLabel = event?.kind === "event" ? t("Evento") : event?.kind ?? t("Evento");
  const maxPeopleLabel = event
    ? event.maxPeople
      ? `${event.subscribers}/${event.maxPeople}`
      : t("{n} inscritos", { n: event.subscribers })
    : t("Sem dados");
  const capacityLabel = event
    ? event.maxPeople
      ? t("{n} vagas", { n: event.maxPeople })
      : t("Sem limite")
    : t("Sem dados");

  useEffect(() => {
    if (!event) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, [event]);

  if (!event) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-purple-deep/80 backdrop-blur-sm p-4">
      <div className="bg-surface max-w-lg w-full max-h-[90dvh] shadow-2xl animate-fade-in rounded-sm overflow-hidden relative">
        <div className="bg-42-stripe h-1.5 w-full" />
        <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-turquoise" />

        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto max-h-[calc(90dvh-1.5rem)]">
          <div className="flex items-start justify-between gap-2">
            <span
              className="text-[10px] font-bold tracking-widest uppercase px-2.5 py-1 text-white rounded"
              style={{ backgroundColor: event.color }}
            >
              {kindLabel}
            </span>
            <button
              onClick={onClose}
              aria-label={t("Fechar")}
              className="text-gray hover:text-purple p-1 transition-colors"
            >
              <Icon name="X" size="md" />
            </button>
          </div>

          <h3 className="break-words font-heading font-black text-xl sm:text-2xl text-ink uppercase tracking-tight">
            {event.name}
          </h3>

          <div className="max-h-52 overflow-y-auto rounded-sm border border-lavender/20 bg-lavender/5 p-4 text-sm leading-relaxed text-gray whitespace-pre-wrap">
            {formatDescription(event.description || t("Sem descrição disponível."))}
          </div>

          <div className="bg-lavender/10 border border-lavender/30 rounded-sm p-4 space-y-3 font-mono text-xs">
            <div className="flex justify-between items-center gap-3">
              <span className="shrink-0 text-purple/80 flex items-center gap-1.5">
                <Icon name="MapPin" size="xs" /> {t("Local:")}
              </span>
              <span className="min-w-0 break-words text-right font-black text-purple">{event.location}</span>
            </div>
            <div className="flex justify-between items-center gap-3">
              <span className="shrink-0 text-purple/80 flex items-center gap-1.5">
                <Icon name="Users" size="xs" /> {t("Participantes:")}
              </span>
              <span className="font-bold text-purple">{maxPeopleLabel}</span>
            </div>
            <div className="flex justify-between items-center gap-3">
              <span className="shrink-0 text-purple/80 flex items-center gap-1.5">
                <Icon name="Users" size="xs" /> {t("Capacidade:")}
              </span>
              <span className="font-bold text-purple">{capacityLabel}</span>
            </div>
            <div className="flex justify-between items-center gap-3">
              <span className="shrink-0 text-purple/80 flex items-center gap-1.5">
                <Icon name="Clock" size="xs" /> {t("Início:")}
              </span>
              <span className="font-bold text-purple">
                {new Date(event.beginAt ?? Date.now()).toLocaleString(INTL_LOCALE[locale])}
              </span>
            </div>
            <div className="flex justify-between items-center gap-3">
              <span className="shrink-0 text-purple/80 flex items-center gap-1.5">
                <Icon name="Clock" size="xs" /> {t("Fim:")}
              </span>
              <span className="font-bold text-purple">
                {new Date(event.endAt ?? Date.now()).toLocaleString(INTL_LOCALE[locale])}
              </span>
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={onClose}
              className="w-full bg-surface border border-lavender text-xs font-bold uppercase py-3 text-purple rounded hover:bg-lavender/10 transition-colors"
            >
              {t("Fechar")}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
