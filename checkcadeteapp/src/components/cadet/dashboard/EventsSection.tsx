"use client";

import React, { useState, useEffect, useMemo } from "react";
import type { EventResponseDto } from "@/shared/api/generated/models";
import { useEvents } from "@/shared/hooks/useEvents";
import { EventCard } from "./EventCard";
import { EventDetailModal } from "./EventDetailModal";
import { useI18n } from "@/shared/i18n/I18nProvider";

type EventItem = EventResponseDto & { color: string };

export const EventsSection: React.FC = () => {
  const { eventsResponse, isLoadingEvents, isErrorEvents, refetchEvents } = useEvents();
  const { t } = useI18n();

  const events: EventItem[] = useMemo(() => {
    const rawList =
      (eventsResponse as any)?.data ??
      (Array.isArray(eventsResponse) ? eventsResponse : null);

    if (!Array.isArray(rawList)) return [];

    return rawList.map((event: EventResponseDto) => ({
      ...event,
      color: event.kind === "WORKSHOP" ? "#14E8C4" : event.kind === "MEETING" ? "#5B21C4" : "#00babc",
    }));
  }, [eventsResponse]);

  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [tabFilter, setTabFilter] = useState<"future" | "past">("future");

  const { futureEvents, pastEvents } = useMemo(() => {
    const now = Date.now();
    const future: EventItem[] = [];
    const past: EventItem[] = [];

    events.forEach((event) => {
      const endTime = new Date(event.endAt).getTime();
      if (endTime >= now) {
        future.push(event);
      } else {
        past.push(event);
      }
    });

    return { futureEvents: future, pastEvents: past };
  }, [events]);

  useEffect(() => {
    if (!isLoadingEvents && futureEvents.length === 0 && pastEvents.length > 0) {
      setTabFilter("past");
    }
  }, [futureEvents.length, pastEvents.length, isLoadingEvents]);

  const displayedEvents = tabFilter === "future" ? futureEvents : pastEvents;

  return (
    <section className="space-y-6">
      {/* Cabeçalho com abas de filtro */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-lavender/30 pb-4">
        <h2 className="font-heading font-black text-xl text-ink uppercase flex items-center gap-2">
          <span className="text-turquoise">_</span>{t("Eventos do Campus")}
        </h2>

        <div className="flex items-center gap-1 bg-lavender/10 p-1 rounded-sm">
          {(["future", "past"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setTabFilter(tab)}
              className={`px-4 py-2 text-xs font-bold uppercase tracking-wider transition-all rounded-sm ${
                tabFilter === tab
                  ? "bg-purple text-white shadow-sm"
                  : "text-purple/70 hover:text-purple"
              }`}
            >
              {tab === "future" ? t("Próximos") : t("Passados")} (
              {tab === "future" ? futureEvents.length : pastEvents.length})
            </button>
          ))}
        </div>
      </div>

      {/* Grid de Eventos */}
      {isLoadingEvents ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 bg-lavender/10 rounded-sm border border-lavender/20" />
          ))}
        </div>
      ) : isErrorEvents ? (
        <div className="bg-surface border border-rose-200/50 rounded-sm p-6 sm:p-8 text-center text-gray space-y-3">
          <p className="font-bold text-sm text-rose-600">{t("Erro ao carregar eventos do campus.")}</p>
          <button
            onClick={() => refetchEvents()}
            className="px-4 py-2 bg-purple text-white text-xs font-bold uppercase rounded hover:bg-purple-dark transition-colors"
          >
            {t("Tentar novamente")}
          </button>
        </div>
      ) : displayedEvents.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {displayedEvents.map((evt) => (
            <EventCard
              key={evt.id}
              event={evt}
              onSelect={setSelectedEvent}
            />
          ))}
        </div>
      ) : (
        <div className="bg-surface border border-lavender/30 rounded-sm p-6 sm:p-8 text-center text-gray">
          <p className="font-bold text-sm">{t("Nenhum evento encontrado nesta categoria.")}</p>
        </div>
      )}

      {/* Modal de Detalhes */}
      <EventDetailModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
      />
    </section>
  );
};
