"use client";

import React, { useState } from "react";
import { Icon } from "@/components/common/Icon";
import { Modal } from "@/components/common/Modal";
import {
  formatLuanda,
  formatLuandaTime,
  RESERVATION_STATUS_COLOR,
  RESERVATION_STATUS_LABEL,
} from "@/shared/utils/playstation.utils";
import type { PsReservation } from "@/shared/types/playstation.types";
import { useI18n } from "@/shared/i18n/I18nProvider";

interface PsReservationsTabProps {
  reservations: PsReservation[];
  isLoading: boolean;
  filterScope: "all" | "upcoming" | "past";
  onFilterChange: (scope: "all" | "upcoming" | "past") => void;
  onCancelReservation: (reservationId: string, reason?: string) => Promise<void>;
  isCancelling: boolean;
  /** Tolerância de comparência configurada (GET /playstation/rules). */
  noShowGraceMin?: number;
}

export function PsReservationsTab({
  reservations,
  isLoading,
  filterScope,
  onFilterChange,
  onCancelReservation,
  isCancelling,
  noShowGraceMin,
}: PsReservationsTabProps) {
  const { t } = useI18n();
  const [cancelModalId, setCancelModalId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState<string>("");
  const [cancelError, setCancelError] = useState<string | null>(null);

  const handleConfirmCancel = async () => {
    if (!cancelModalId) return;
    setCancelError(null);
    try {
      await onCancelReservation(cancelModalId, cancelReason || undefined);
      setCancelModalId(null);
      setCancelReason("");
    } catch (err: unknown) {
      const errorMsg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || t("Não foi possível cancelar a reserva.");
      setCancelError(Array.isArray(errorMsg) ? errorMsg.join(" ") : errorMsg);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filtros e Topo */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 border-b border-lavender/30 pb-4">
        <div className="flex items-center gap-1.5 p-1 bg-purple/10 rounded-sm border border-lavender/30 w-fit">
          <button
            onClick={() => onFilterChange("upcoming")}
            className={`px-3 py-1.5 text-xs font-bold uppercase rounded-sm transition-colors ${
              filterScope === "upcoming"
                ? "bg-purple text-white shadow-sm"
                : "text-purple hover:bg-lavender/30"
            }`}
          >
            {t("Próximas")}
          </button>
          <button
            onClick={() => onFilterChange("past")}
            className={`px-3 py-1.5 text-xs font-bold uppercase rounded-sm transition-colors ${
              filterScope === "past"
                ? "bg-purple text-white shadow-sm"
                : "text-purple hover:bg-lavender/30"
            }`}
          >
            {t("Histórico")}
          </button>
          <button
            onClick={() => onFilterChange("all")}
            className={`px-3 py-1.5 text-xs font-bold uppercase rounded-sm transition-colors ${
              filterScope === "all"
                ? "bg-purple text-white shadow-sm"
                : "text-purple hover:bg-lavender/30"
            }`}
          >
            {t("Todas")}
          </button>
        </div>

        <span className="text-xs font-mono font-bold text-gray">
          {reservations.length === 1
            ? t("Total: 1 reserva")
            : t("Total: {n} reservas", { n: reservations.length })}
        </span>
      </div>

      {/* Lembrete de Levantamento */}
      <div className="bg-lavender/10 border-l-4 border-l-turquoise p-4 rounded-r-sm flex items-start gap-3">
        <Icon name="QrCode" size="sm" className="text-purple mt-0.5 shrink-0" />
        <div className="text-xs text-ink">
          <span className="font-bold uppercase tracking-wider block mb-0.5">
            {t("Procedimento de Levantamento (Art. 4.º-g)")}
          </span>
          <p className="text-gray leading-relaxed">
            {t("Dirige-te à recepção 5 minutos antes do início e apresenta o teu")}{" "}
            <strong>{t("Cartão Digital com QR Code")}</strong>.{" "}
            {t("A tolerância máxima para comparência é de {n} minutos (Art. 5.º-d).", { n: noShowGraceMin ?? "—" })}
          </p>
        </div>
      </div>

      {/* Lista de Reservas */}
      {isLoading ? (
        <div className="flex justify-center items-center h-48 bg-surface border border-lavender/30 rounded-sm">
          <div className="animate-spin text-purple">
            <Icon name="Loader2" size="xl" />
          </div>
        </div>
      ) : reservations.length === 0 ? (
        <div className="bg-surface border border-lavender/30 rounded-sm p-6 sm:p-8 text-center space-y-3">
          <Icon name="CalendarCheck2" size="xl" className="text-gray mx-auto" />
          <h3 className="font-heading font-black text-ink uppercase text-lg">
            {t("Nenhuma Reserva Encontrada")}
          </h3>
          <p className="text-gray text-xs max-w-sm mx-auto">
            {t("Não tens nenhuma reserva nesta visualização. Podes requisitar um horário na aba \"Reservar Consola\".")}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reservations.map((res) => {
            const isFuture = new Date(res.startsAt) > new Date();
            const canCancel = isFuture && res.status === "RESERVED";
            const statusColor = RESERVATION_STATUS_COLOR[res.status] || {
              bg: "bg-lavender/10",
              text: "text-gray",
              border: "border-gray/30",
            };

            return (
              <div
                key={res.id}
                className="bg-surface border border-lavender/30 rounded-sm p-5 shadow-sm space-y-4 relative overflow-hidden"
              >
                <div className="flex items-start justify-between gap-2 border-b border-lavender/20 pb-3">
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] text-gray uppercase block">
                      {formatLuanda(res.startsAt)}
                    </span>
                    <h4 className="font-heading font-black text-base text-ink uppercase mt-0.5">
                      {res.console?.name ?? "—"}
                    </h4>
                  </div>

                  <span
                    className={`shrink-0 font-mono text-[10px] font-black uppercase px-2.5 py-1 rounded-sm border ${statusColor.bg} ${statusColor.text} ${statusColor.border}`}
                  >
                    {t(RESERVATION_STATUS_LABEL[res.status] || res.status)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] font-mono text-gray uppercase block">{t("Horário")}</span>
                    <span className="font-bold text-ink">
                      {formatLuandaTime(res.startsAt)} – {formatLuandaTime(res.endsAt)}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] font-mono text-gray uppercase block">{t("Jogo")}</span>
                    <span className="font-bold text-ink truncate block">
                      {res.game?.title || t("Não especificado")}
                    </span>
                  </div>
                </div>

                {/* Colegas Participantes */}
                {res.participants && res.participants.length > 0 && (
                  <div className="pt-2 border-t border-lavender/10">
                    <span className="text-[10px] font-mono text-gray uppercase block mb-1">
                      {t("Jogadores Adicionais:")}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {res.participants.map((p) => (
                        <span
                          key={p.id}
                          className="px-2 py-0.5 rounded-sm bg-purple/10 text-purple font-mono text-[10px] font-bold"
                        >
                          @{p.user.login}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Detalhes de Estado Adicionais */}
                {res.extendedMin > 0 && (
                  <div className="text-[10px] font-mono text-purple font-bold">
                    {t("Prolongamento concedido: +{n} min", { n: res.extendedMin })}
                  </div>
                )}

                {res.status === "CANCELLED" && res.cancelReason && (
                  <div className="p-2.5 bg-lavender/5 border border-lavender/30 rounded-sm text-xs text-gray">
                    <span className="font-bold text-[10px] uppercase text-gray block">{t("Motivo do cancelamento:")}</span>
                    {res.cancelReason}
                  </div>
                )}

                {res.status === "CHECKED_OUT" && (
                  <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-sm text-xs text-emerald-800 flex items-center gap-2 font-medium">
                    <Icon name="Gamepad2" size="xs" className="text-emerald-600 animate-pulse" />
                    <span>{t("Sessão em curso até")} {formatLuandaTime(res.endsAt)}</span>
                  </div>
                )}

                {res.status === "RETURNED" && res.returnCondition === "DAMAGED" && (
                  <div className="p-2 bg-coral/10 border border-coral/30 rounded-sm text-xs text-coral font-bold space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <Icon name="AlertTriangle" size="xs" /> {t("Devolvida com danos registados")}
                    </div>
                    {res.returnNotes && (
                      <p className="text-[11px] text-gray font-normal pl-5">{res.returnNotes}</p>
                    )}
                  </div>
                )}

                {/* Cancelar reserva */}
                {canCancel && (
                  <div className="pt-2 flex justify-end">
                    <button
                      onClick={() => setCancelModalId(res.id)}
                      className="px-3 py-1.5 text-coral text-xs font-bold uppercase rounded-sm border border-coral/30 hover:bg-coral hover:text-white transition-colors"
                    >
                      {t("Cancelar Reserva")}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de Confirmação de Cancelamento */}
      <Modal
        isOpen={!!cancelModalId}
        onClose={() => setCancelModalId(null)}
        title={t("Cancelar Reserva")}
      >
        <div className="space-y-4 text-white">
          <p className="text-xs text-lavender">
            {t("Tens a certeza que pretendes cancelar esta reserva? O horário voltará a ficar disponível para outros colegas.")}
          </p>

          {cancelError && (
            <div className="p-3 bg-coral/20 border border-coral rounded-sm text-xs text-coral">
              {cancelError}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-mono text-lavender uppercase mb-1">
              {t("Motivo do cancelamento (opcional)")}
            </label>
            <input
              type="text"
              placeholder={t("Ex: Imprevisto no projeto...")}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full bg-purple-deep border border-lavender/30 rounded-sm px-3 py-2 text-xs text-white focus:outline-none focus:border-turquoise"
            />
          </div>

          <div className="pt-2 flex flex-wrap justify-end gap-3 border-t border-lavender/20">
            <button
              onClick={() => setCancelModalId(null)}
              className="px-4 py-2 text-xs font-bold uppercase text-lavender hover:text-white"
            >
              {t("Voltar")}
            </button>
            <button
              onClick={handleConfirmCancel}
              disabled={isCancelling}
              className="px-4 py-2 bg-coral text-white font-black uppercase text-xs rounded-sm hover:bg-coral/80 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {isCancelling && <Icon name="Loader2" size="xs" className="animate-spin" />}
              {t("Confirmar Cancelamento")}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
