"use client";

import React from "react";
import type { EventResponseDto } from "@/shared/api/generated/models";
import { Icon } from "@/components/common/Icon";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { INTL_LOCALE } from "@/shared/i18n/config";

type EventItem = EventResponseDto & { color: string };

interface EventCardProps {
  event: EventItem;
  onSelect: (event: EventItem) => void;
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

export const EventCard: React.FC<EventCardProps> = ({
  event,
  onSelect,
}) => {
  const { t, locale } = useI18n();
  const startDate = new Date(event.beginAt ?? Date.now());
  const kindLabel = event.kind === "event" ? t("Evento") : event.kind;
  const subscribersLabel = event.maxPeople
    ? `${event.subscribers}/${event.maxPeople}`
    : t("{n} inscritos", { n: event.subscribers });

  return (
    <div className="bg-surface border border-lavender/30 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all flex flex-col rounded-sm overflow-hidden group">
      <div className="h-1.5 w-full bg-turquoise" style={{ backgroundColor: event.color }} />
      <div className="p-5 space-y-4 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <span
            className="text-[10px] font-bold tracking-widest uppercase px-2.5 py-1 text-white rounded"
            style={{ backgroundColor: event.color }}
          >
            {kindLabel}
          </span>
          <span className="font-mono text-xs text-purple/60 font-bold bg-lavender/10 px-2 py-1 rounded">
            {subscribersLabel}
          </span>
        </div>

        <h3 className="break-words font-heading font-black text-lg text-ink uppercase tracking-tight group-hover:text-purple transition-colors">
          {event.name}
        </h3>

        <p className="text-sm text-gray line-clamp-2 leading-relaxed">{formatDescription(event.description || t("Sem descrição disponível."))}</p>

        <div className="border-t border-lavender/20 pt-4 flex flex-col gap-2 mt-4">
          <div className="flex items-center gap-2 text-xs text-purple font-bold uppercase">
            <Icon name="Clock" size="xs" className="text-turquoise" />
            {startDate.toLocaleDateString(INTL_LOCALE[locale], { day: "2-digit", month: "short" })} •{" "}
            {startDate.toLocaleTimeString(INTL_LOCALE[locale], { hour: "2-digit", minute: "2-digit" })}
          </div>
          <div className="flex items-center gap-2 text-xs text-purple font-bold uppercase">
            <Icon name="MapPin" size="xs" className="text-turquoise" />
            {event.location}
          </div>
        </div>
      </div>

      <div className="border-t border-lavender/20 p-4 bg-lavender/5">
        <button
          onClick={() => onSelect(event)}
          className="w-full bg-surface border border-lavender text-xs font-bold uppercase py-2.5 text-purple rounded hover:bg-lavender/10 transition-colors"
        >
          {t("Detalhes")}
        </button>
      </div>
    </div>
  );
};
