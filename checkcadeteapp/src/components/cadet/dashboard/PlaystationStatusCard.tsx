"use client";

import React from "react";
import Link from "next/link";
import { Icon } from "@/components/common/Icon";
import { useAuth } from "@/shared/hooks/useAuth";
import {
  usePlaystationEligibility,
  usePlaystationReservations,
} from "@/shared/hooks/usePlaystation";
import { formatLuanda, formatLuandaTime } from "@/shared/utils/playstation.utils";
import { useI18n } from "@/shared/i18n/I18nProvider";

export function PlaystationStatusCard() {
  const { isAuthenticated } = useAuth();
  const { t } = useI18n();
  const { data: eligibility, isLoading: isLoadingElig } = usePlaystationEligibility();
  const { data: resData } = usePlaystationReservations({ scope: "upcoming" });

  if (!isAuthenticated) return null;

  const nextReservation = resData?.reservations?.[0];
  const isEligible = eligibility?.eligible ?? false;

  return (
    <section className="bg-surface border-l-4 border-l-purple border-t border-r border-b border-lavender/30 rounded-sm p-4 sm:p-6 shadow-sm relative overflow-hidden group">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-purple/10 text-purple rounded-sm shrink-0 mt-0.5">
            <Icon name="Gamepad2" size="md" />
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-black uppercase text-purple tracking-widest">
                {t("Espaço Recreativo • Art. 3.º")}
              </span>
              {!isLoadingElig && (
                <span
                  className={`font-mono text-[9px] font-black uppercase px-2 py-0.5 rounded-sm border ${
                    isEligible
                      ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                      : "bg-coral/10 text-coral border-coral/30"
                  }`}
                >
                  {isEligible ? t("Elegível") : t("Critérios Pendentes")}
                </span>
              )}
            </div>

            <h3 className="font-heading font-black text-lg text-ink uppercase tracking-tight">
              {t("PlayStation 5 – Sala Comum")}
            </h3>

            {nextReservation ? (
              <p className="text-xs text-gray">
                {t("Próxima reserva agendada para")}{" "}
                <strong className="text-ink">
                  {t("{date} às {time}", {
                    date: formatLuanda(nextReservation.startsAt),
                    time: formatLuandaTime(nextReservation.startsAt),
                  })}
                </strong>{" "}
                {t("na consola {name}.", { name: nextReservation.console?.name ?? "—" })}
              </p>
            ) : (
              <p className="text-xs text-gray">
                {isEligible
                  ? t("Cumpre todos os critérios regulamentares. Consulta os horários livres e requisita uma sessão.")
                  : t("Consulta os critérios académicos e disciplinares necessários para requisitar a consola.")}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/cadet/playstation"
            className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-purple text-white text-xs font-black uppercase tracking-wider rounded-sm hover:bg-purple-dark transition-colors shadow-sm"
          >
            <span>{nextReservation ? t("Ver Reserva") : t("Aceder à PlayStation")}</span>
            <Icon name="ArrowRight" size="xs" />
          </Link>
        </div>
      </div>
    </section>
  );
}
