"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/common/Icon";
import { todayLuanda } from "@/shared/utils/playstation.utils";
import {
  usePlaystationRules,
  usePlaystationGames,
  usePlaystationAvailability,
  usePlaystationEligibility,
  usePlaystationReservations,
  usePlaystationReports,
  usePlaystationSanctions,
  usePlaystationActions,
} from "@/shared/hooks/usePlaystation";
import { PsOverviewTab } from "@/components/cadet/playstation/PsOverviewTab";
import { PsEligibilityTab } from "@/components/cadet/playstation/PsEligibilityTab";
import { PsBookingTab } from "@/components/cadet/playstation/PsBookingTab";
import { PsReservationsTab } from "@/components/cadet/playstation/PsReservationsTab";
import { PsGamesTab } from "@/components/cadet/playstation/PsGamesTab";
import { PsRulesTab } from "@/components/cadet/playstation/PsRulesTab";
import { useI18n } from "@/shared/i18n/I18nProvider";

type TabType = "overview" | "booking" | "eligibility" | "reservations" | "games" | "rules";

const TABS: readonly TabType[] = ["overview", "booking", "eligibility", "reservations", "games", "rules"];
const isTab = (value: string | null): value is TabType =>
  value !== null && (TABS as readonly string[]).includes(value);

/**
 * `useSearchParams` obriga a uma fronteira Suspense no build de produção.
 * As notificações abrem um separador directamente: `?tab=reservations`, `?tab=eligibility`, `?tab=rules`.
 */
export default function CadetPlayStationPage() {
  return (
    <Suspense fallback={null}>
      <CadetPlayStationContent />
    </Suspense>
  );
}

function CadetPlayStationContent() {
  const { t } = useI18n();
  const tabFromUrl = useSearchParams().get("tab");
  const [activeTab, setActiveTab] = useState<TabType>(isTab(tabFromUrl) ? tabFromUrl : "overview");

  // Uma notificação aberta com a página já visível muda só o URL: acompanhar a mudança
  useEffect(() => {
    if (isTab(tabFromUrl)) {
      setActiveTab(tabFromUrl);
    }
  }, [tabFromUrl]);
  const [selectedDate, setSelectedDate] = useState<string>(todayLuanda());
  const [reservationScope, setReservationScope] = useState<"all" | "upcoming" | "past">("upcoming");
  const [isRefreshingEligibility, setIsRefreshingEligibility] = useState(false);

  // Queries (chamadas em paralelo conforme guia secção 8.1)
  const rulesQuery = usePlaystationRules();
  const gamesQuery = usePlaystationGames();
  const availabilityQuery = usePlaystationAvailability(selectedDate);
  const eligibilityQuery = usePlaystationEligibility(isRefreshingEligibility);
  const upcomingReservationsQuery = usePlaystationReservations({ scope: "upcoming", perPage: 1 });
  const reservationsQuery = usePlaystationReservations({ scope: reservationScope });
  const reportsQuery = usePlaystationReports();
  const sanctionsQuery = usePlaystationSanctions();

  // Actions
  const {
    createReservation,
    isCreatingReservation,
    cancelReservation,
    isCancellingReservation,
    createReport,
    isCreatingReport,
  } = usePlaystationActions();

  const handleRefreshEligibility = async () => {
    setIsRefreshingEligibility(true);
    try {
      await eligibilityQuery.refetch();
    } finally {
      setIsRefreshingEligibility(false);
    }
  };

  const isEligible = eligibilityQuery.data?.eligible ?? false;
  const nextReservation = upcomingReservationsQuery.data?.reservations?.[0];
  const upcomingCount =
    upcomingReservationsQuery.data?.reservations.filter(
      (r) => r.status === "RESERVED" || r.status === "CHECKED_OUT",
    ).length ?? 0;

  return (
    <div className="animate-fade-in space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-lavender/30 pb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-[10px] font-black uppercase tracking-widest text-turquoise bg-purple px-2 py-0.5 rounded-sm">
              42 Luanda Campus
            </span>
            <span className="text-xs font-mono font-bold text-gray uppercase">
              {t("Espaço Recreativo")}
            </span>
          </div>
          <h1 className="font-heading font-black text-2xl text-ink uppercase flex items-center gap-2">
            <span className="text-turquoise">_</span>PlayStation 5
          </h1>
          <p className="text-xs text-gray mt-0.5 max-w-xl">
            {t("Gestão de reservas de consolas, verificação de critérios de elegibilidade (Art. 3.º), catálogo de jogos e regras de convivência.")}
          </p>
        </div>

        {/* Quick status badge */}
        <div className="flex items-center gap-3">
          <div
            className={`px-3 py-2 rounded-sm border flex items-center gap-2 text-xs font-mono font-bold uppercase ${
              isEligible
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600"
                : "bg-coral/10 border-coral/30 text-coral"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isEligible ? "bg-emerald-500 animate-pulse" : "bg-coral"
              }`}
            />
            {isEligible ? t("Acesso Permitido") : t("Critérios Pendentes")}
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-lavender/20">
        <button
          onClick={() => setActiveTab("overview")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-black uppercase tracking-wider rounded-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "overview"
              ? "bg-purple text-white shadow-md"
              : "text-gray hover:bg-lavender/20 hover:text-purple"
          }`}
        >
          <Icon name="Home" size="sm" />
          <span>{t("Início")}</span>
        </button>

        <button
          onClick={() => setActiveTab("booking")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-black uppercase tracking-wider rounded-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "booking"
              ? "bg-purple text-white shadow-md"
              : "text-gray hover:bg-lavender/20 hover:text-purple"
          }`}
        >
          <Icon name="CalendarPlus" size="sm" />
          <span>{t("Reservar Consola")}</span>
        </button>

        <button
          onClick={() => setActiveTab("eligibility")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-black uppercase tracking-wider rounded-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "eligibility"
              ? "bg-purple text-white shadow-md"
              : "text-gray hover:bg-lavender/20 hover:text-purple"
          }`}
        >
          <Icon name="ShieldCheck" size="sm" />
          <span>{t("Elegibilidade")}</span>
        </button>

        <button
          onClick={() => setActiveTab("reservations")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-black uppercase tracking-wider rounded-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "reservations"
              ? "bg-purple text-white shadow-md"
              : "text-gray hover:bg-lavender/20 hover:text-purple"
          }`}
        >
          <Icon name="BookmarkCheck" size="sm" />
          <span>{t("As Minhas Reservas")}</span>
          {upcomingCount > 0 && (
            <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-turquoise text-purple-deep font-black">
              {upcomingCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("games")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-black uppercase tracking-wider rounded-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "games"
              ? "bg-purple text-white shadow-md"
              : "text-gray hover:bg-lavender/20 hover:text-purple"
          }`}
        >
          <Icon name="Gamepad2" size="sm" />
          <span>{t("Catálogo de Jogos")}</span>
        </button>

        <button
          onClick={() => setActiveTab("rules")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-black uppercase tracking-wider rounded-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "rules"
              ? "bg-purple text-white shadow-md"
              : "text-gray hover:bg-lavender/20 hover:text-purple"
          }`}
        >
          <Icon name="Scale" size="sm" />
          <span>{t("Regras & Denúncias")}</span>
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === "overview" && (
        <PsOverviewTab
          nextReservation={nextReservation}
          eligibility={eligibilityQuery.data}
          isLoadingEligibility={eligibilityQuery.isLoading}
          rules={rulesQuery.data}
          isLoadingRules={rulesQuery.isLoading}
          onNavigateTab={setActiveTab}
          onCancelReservation={async (reservationId, reason) => {
            await cancelReservation({
              reservationId,
              dto: { reason },
            });
            upcomingReservationsQuery.refetch();
            reservationsQuery.refetch();
            availabilityQuery.refetch();
          }}
          isCancelling={isCancellingReservation}
        />
      )}

      {activeTab === "booking" && (
        <PsBookingTab
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          availability={availabilityQuery.data}
          isLoadingAvailability={availabilityQuery.isLoading}
          games={gamesQuery.data ?? []}
          rules={rulesQuery.data}
          isEligible={isEligible}
          onCreateReservation={async (dto) => {
            await createReservation({
              startsAt: dto.startsAt,
              durationMin: dto.durationMin,
              gameId: dto.gameId,
              participantLogins: dto.participantLogins,
            });
            availabilityQuery.refetch();
            upcomingReservationsQuery.refetch();
            reservationsQuery.refetch();
          }}
          isCreating={isCreatingReservation}
          onBookingSuccess={() => setActiveTab("reservations")}
          onRefreshAvailability={() => availabilityQuery.refetch()}
        />
      )}

      {activeTab === "eligibility" && (
        <PsEligibilityTab
          eligibility={eligibilityQuery.data}
          isLoading={eligibilityQuery.isLoading}
          onRefresh={handleRefreshEligibility}
          isRefreshing={isRefreshingEligibility || eligibilityQuery.isFetching}
        />
      )}

      {activeTab === "reservations" && (
        <PsReservationsTab
          reservations={reservationsQuery.data?.reservations ?? []}
          isLoading={reservationsQuery.isLoading}
          filterScope={reservationScope}
          onFilterChange={setReservationScope}
          noShowGraceMin={rulesQuery.data?.noShowGraceMin}
          onCancelReservation={async (reservationId, reason) => {
            await cancelReservation({
              reservationId,
              dto: { reason },
            });
            upcomingReservationsQuery.refetch();
            reservationsQuery.refetch();
            availabilityQuery.refetch();
          }}
          isCancelling={isCancellingReservation}
        />
      )}

      {activeTab === "games" && (
        <PsGamesTab
          games={gamesQuery.data ?? []}
          isLoading={gamesQuery.isLoading}
        />
      )}

      {activeTab === "rules" && (
        <PsRulesTab
          rules={rulesQuery.data}
          reports={reportsQuery.data ?? []}
          sanctions={sanctionsQuery.data ?? []}
          isLoadingReports={reportsQuery.isLoading}
          isLoadingSanctions={sanctionsQuery.isLoading}
          onCreateReport={async (dto) => {
            await createReport(dto);
            reportsQuery.refetch();
          }}
          isCreatingReport={isCreatingReport}
        />
      )}
    </div>
  );
}
