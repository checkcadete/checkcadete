"use client";

import React, { useState } from "react";
import { Icon } from "@/components/common/Icon";
import { Modal } from "@/components/common/Modal";
import {
  formatLuanda,
  formatOpenWeekdays,
  REPORT_CATEGORY_LABEL,
  REPORT_STATUS_LABEL,
  SANCTION_SEVERITY_LABEL,
  SANCTION_TYPE_LABEL,
} from "@/shared/utils/playstation.utils";
import type {
  PsReport,
  PsReportCategory,
  PsRulesData,
  PsSanction,
} from "@/shared/types/playstation.types";
import { useI18n } from "@/shared/i18n/I18nProvider";

const PS_POLICY_PDF_URL = "/docs/politica-playstation.pdf";

interface PsRulesTabProps {
  rules: PsRulesData | undefined;
  reports: PsReport[];
  sanctions: PsSanction[];
  isLoadingReports: boolean;
  isLoadingSanctions: boolean;
  onCreateReport: (data: {
    category: PsReportCategory;
    description: string;
    reportedLogin?: string;
    anonymous?: boolean;
  }) => Promise<void>;
  isCreatingReport: boolean;
}

export function PsRulesTab({
  rules,
  reports,
  sanctions,
  isLoadingReports,
  isLoadingSanctions,
  onCreateReport,
  isCreatingReport,
}: PsRulesTabProps) {
  const { t } = useI18n();
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [category, setCategory] = useState<PsReportCategory>("CONDUCT");
  const [description, setDescription] = useState("");
  const [reportedLogin, setReportedLogin] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSuccess, setReportSuccess] = useState(false);

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setReportError(t("Por favor descreve a ocorrência."));
      return;
    }

    setReportError(null);
    try {
      await onCreateReport({
        category,
        description: description.trim(),
        reportedLogin: reportedLogin.trim() ? reportedLogin.trim().toLowerCase() : undefined,
        anonymous: isAnonymous,
      });

      setReportSuccess(true);
      setTimeout(() => {
        setReportModalOpen(false);
        setReportSuccess(false);
        setDescription("");
        setReportedLogin("");
        setIsAnonymous(false);
      }, 1500);
    } catch (err: unknown) {
      const errorMsg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || t("Não foi possível submeter a denúncia.");
      setReportError(Array.isArray(errorMsg) ? errorMsg.join(" ") : errorMsg);
    }
  };

  return (
    <div className="space-y-6">
      {/* Botão de Denúncia e Cabeçalho */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 border-b border-lavender/30 pb-4">
        <div>
          <h3 className="font-heading font-black text-sm text-ink uppercase flex items-center gap-2">
            <span className="text-turquoise">_</span>{t("Regulamento do Espaço PlayStation")}
          </h3>
          <p className="text-xs text-gray mt-0.5">
            {t("Normas de convivência, disciplina e preservação dos equipamentos comuns.")}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <button
            onClick={() => setPolicyModalOpen(true)}
            className="px-4 py-2 bg-surface border border-purple/40 text-purple font-black uppercase text-xs rounded-sm hover:bg-purple/10 transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Icon name="BookOpen" size="xs" /> {t("Ler Política Completa")}
          </button>
          <button
            onClick={() => {
              setReportError(null);
              setReportSuccess(false);
              setReportModalOpen(true);
            }}
            className="px-4 py-2 bg-coral text-white font-black uppercase text-xs rounded-sm hover:bg-coral/80 transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Icon name="Flag" size="xs" /> {t("Fazer Denúncia (Art. 8.º)")}
          </button>
        </div>
      </div>

      {/* Cartões com Resumo das Normas */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Card 1: Horários */}
        <div className="bg-surface border border-lavender/30 rounded-sm p-5 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-purple">
            <Icon name="Clock" size="sm" />
            <h4 className="font-heading font-black text-xs uppercase text-ink">
              {t("Horários & Antecedência")}
            </h4>
          </div>
          <p className="text-xs text-gray leading-relaxed">
            {t("Funcionamento em")} <strong>{formatOpenWeekdays(rules?.openWeekdays, t)}</strong>{" "}
            {t("entre as")} <strong>{rules?.openTime ?? "—"}</strong> {t("e as")}{" "}
            <strong>{rules?.closeTime ?? "—"}</strong>. {t("Requisita com pelo menos")}{" "}
            <strong>{t("{n} minutos", { n: rules?.minAdvanceMin ?? "—" })}</strong> {t("de antecedência.")}
          </p>
        </div>

        {/* Card 2: Limites */}
        <div className="bg-surface border border-lavender/30 rounded-sm p-5 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-purple">
            <Icon name="Hourglass" size="sm" />
            <h4 className="font-heading font-black text-xs uppercase text-ink">
              {t("Limites Diários & Tolerância")}
            </h4>
          </div>
          <p className="text-xs text-gray leading-relaxed">
            {t("Tempo máximo diário de")}{" "}
            <strong>{t("{n} minutos", { n: rules?.maxDailyMin ?? "—" })}</strong> {t("por cadete.")}{" "}
            {t("Tolerância de comparência de")}{" "}
            <strong>{t("{n} minutos", { n: rules?.noShowGraceMin ?? "—" })}</strong>;{" "}
            {t("após este período a reserva é marcada como falta (Art. 5.º-d).")}
          </p>
        </div>

        {/* Card 3: Material */}
        <div className="bg-surface border border-lavender/30 rounded-sm p-5 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-purple">
            <Icon name="ShieldCheck" size="sm" />
            <h4 className="font-heading font-black text-xs uppercase text-ink">
              {t("Preservação & Cuidados")}
            </h4>
          </div>
          <p className="text-xs text-gray leading-relaxed">
            {t("É proibido comer ou beber junto das consolas. Os comandos e cabos devem ser devolvidos em bom estado. Danos materiais acarretam indemnização e medidas disciplinares (Art. 7.º).")}
          </p>
        </div>
      </div>

      {/* As Minhas Denúncias */}
      <div className="bg-surface border border-lavender/30 rounded-sm p-5 shadow-sm space-y-4">
        <h4 className="font-heading font-black text-xs uppercase text-ink flex items-center gap-2">
          <Icon name="FileText" size="xs" className="text-purple" /> {t("As Minhas Denúncias Submetidas")}
        </h4>

        {isLoadingReports ? (
          <div className="flex justify-center p-4">
            <Icon name="Loader2" size="sm" className="animate-spin text-purple" />
          </div>
        ) : reports.length === 0 ? (
          <p className="text-xs text-gray italic">{t("Não submeteste denúncias não-anónimas.")}</p>
        ) : (
          <div className="space-y-2">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="p-3 border border-lavender/20 rounded-sm flex items-start justify-between gap-3 text-xs"
              >
                <div className="min-w-0 break-words">
                  <span className="font-mono text-[10px] text-gray uppercase block">
                    {formatLuanda(rep.createdAt)} • {t(REPORT_CATEGORY_LABEL[rep.category] || rep.category)}
                  </span>
                  <p className="text-ink mt-0.5 line-clamp-2">{rep.description}</p>
                  {rep.reportedLogin && (
                    <span className="font-mono text-[10px] text-purple block mt-1">
                      {t("Denunciado:")} @{rep.reportedLogin}
                    </span>
                  )}
                  {rep.resolutionNote && (
                    <div className="mt-2 p-2 bg-emerald-500/10 border border-emerald-500/30 rounded-sm text-[11px] text-emerald-800">
                      <strong>{t("Conclusão do staff:")}</strong> {rep.resolutionNote}
                    </div>
                  )}
                </div>

                <span className="px-2 py-0.5 rounded-sm bg-lavender/20 text-purple-deep font-mono text-[10px] font-bold shrink-0">
                  {t(REPORT_STATUS_LABEL[rep.status] || rep.status)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* As Minhas Medidas Disciplinares / Sanções */}
      {isLoadingSanctions ? (
        <div className="flex justify-center p-4">
          <Icon name="Loader2" size="sm" className="animate-spin text-purple" />
        </div>
      ) : sanctions.length > 0 ? (
        <div className="bg-coral/5 border border-coral/30 rounded-sm p-5 space-y-3">
          <h4 className="font-heading font-black text-xs uppercase text-coral flex items-center gap-2">
            <Icon name="AlertTriangle" size="xs" /> {t("Medidas Disciplinares em Vigor (Art. 9.º)")}
          </h4>

          <div className="space-y-2">
            {sanctions.map((sanc) => (
              <div
                key={sanc.id}
                className="p-3 bg-surface border border-coral/30 rounded-sm flex items-start justify-between gap-3 text-xs"
              >
                <div className="min-w-0 break-words">
                  <div className="flex flex-wrap items-center gap-x-2">
                    <span className="font-bold text-coral uppercase">
                      {t(SANCTION_TYPE_LABEL[sanc.type] || sanc.type)}
                    </span>
                    <span className="text-[10px] font-mono text-gray">
                      {t("Gravidade:")} {t(SANCTION_SEVERITY_LABEL[sanc.severity] || sanc.severity)}
                    </span>
                  </div>
                  <p className="text-ink mt-1">{sanc.reason}</p>
                  {sanc.articleViolated && (
                    <span className="font-mono text-[10px] text-gray block mt-1">
                      {t("Artigo:")} {sanc.articleViolated}
                    </span>
                  )}
                  {sanc.revokedAt && (
                    <span className="font-mono text-[10px] text-emerald-600 block mt-1 font-bold">
                      {t("Revogada pelo staff em:")} {formatLuanda(sanc.revokedAt)}
                    </span>
                  )}
                </div>

                <div className="shrink-0 text-right space-y-1">
                  {sanc.revokedAt ? (
                    <span className="px-2 py-0.5 rounded-sm bg-lavender/10 text-gray font-mono text-[10px] font-bold block border border-lavender/30">
                      {t("Revogada")}
                    </span>
                  ) : sanc.inForce ? (
                    <span className="px-2 py-0.5 rounded-sm bg-coral/20 text-coral font-mono text-[10px] font-black block border border-coral/30 animate-pulse">
                      {t("Em vigor")}
                    </span>
                  ) : null}
                  <span className="font-mono text-[10px] text-gray block">
                    {sanc.endsAt ? t("Até {date}", { date: formatLuanda(sanc.endsAt) }) : t("Sem data de fim")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Modal Política Completa */}
      <Modal
        isOpen={policyModalOpen}
        onClose={() => setPolicyModalOpen(false)}
        title={t("Política de Utilização")}
        size="lg"
      >
        <div className="space-y-3 text-white">
          <iframe
            src={`${PS_POLICY_PDF_URL}#view=FitH`}
            title={t("Política de Utilização da PlayStation 42 Luanda")}
            className="w-full h-[42dvh] bg-white rounded-sm border border-lavender/20"
          />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-[11px] text-lavender/70">
              {t("Não consegues ver o documento? Abre-o numa nova aba.")}
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={PS_POLICY_PDF_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 border border-lavender/30 text-lavender font-bold uppercase text-[11px] rounded-sm hover:text-turquoise hover:border-turquoise transition-colors flex items-center gap-1.5"
              >
                <Icon name="ExternalLink" size="xs" /> {t("Abrir")}
              </a>
              <a
                href={PS_POLICY_PDF_URL}
                download="Politica-PlayStation-42-Luanda.pdf"
                className="px-3 py-1.5 bg-turquoise text-purple-deep font-black uppercase text-[11px] rounded-sm hover:bg-turquoise/80 transition-colors flex items-center gap-1.5"
              >
                <Icon name="Download" size="xs" /> {t("Descarregar")}
              </a>
            </div>
          </div>
        </div>
      </Modal>

      {/* Modal Fazer Denúncia */}
      <Modal
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        title={t("Fazer Denúncia (Art. 8.º)")}
      >
        <form onSubmit={handleSubmitReport} className="space-y-4 text-white">
          {reportSuccess ? (
            <div className="p-4 bg-emerald-500/20 border border-emerald-500 rounded-sm text-center space-y-2">
              <Icon name="CheckCircle" size="lg" className="text-emerald-400 mx-auto" />
              <h4 className="font-heading font-black uppercase text-sm">{t("Denúncia Submetida")}</h4>
              <p className="text-xs text-lavender">
                {t("A ocorrência foi registada e será analisada com total confidencialidade pelo staff.")}
              </p>
            </div>
          ) : (
            <>
              {reportError && (
                <div className="p-3 bg-coral/20 border border-coral rounded-sm text-xs text-coral">
                  {reportError}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-mono text-lavender uppercase mb-1">
                  {t("Categoria da Ocorrência")}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PsReportCategory)}
                  className="w-full bg-purple-deep border border-lavender/30 rounded-sm px-3 py-2 text-xs text-white focus:outline-none focus:border-turquoise"
                >
                  <option value="CONDUCT">{t("Conduta (Art. 6.º)")}</option>
                  <option value="DAMAGE">{t("Danos no equipamento (Art. 7.º)")}</option>
                  <option value="RULES">{t("Incumprimento das regras (Art. 4.º)")}</option>
                  <option value="CONTENT">{t("Conteúdos impróprios (Art. 6.º)")}</option>
                  <option value="OTHER">{t("Outro")}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-lavender uppercase mb-1">
                  {t("Login do Cadete Envolvido (Opcional)")}
                </label>
                <input
                  type="text"
                  placeholder={t("ex: jdoe")}
                  value={reportedLogin}
                  onChange={(e) => setReportedLogin(e.target.value)}
                  className="w-full bg-purple-deep border border-lavender/30 rounded-sm px-3 py-2 text-xs text-white placeholder:text-lavender/40 focus:outline-none focus:border-turquoise font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-lavender uppercase mb-1">
                  {t("Descrição dos Fatos")}
                </label>
                <textarea
                  required
                  rows={4}
                  maxLength={2000}
                  placeholder={t("Descreve detalhadamente o ocorrido (horário, equipamento, circunstâncias)...")}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-purple-deep border border-lavender/30 rounded-sm px-3 py-2 text-xs text-white placeholder:text-lavender/40 focus:outline-none focus:border-turquoise"
                />
                <div className="flex justify-between items-center text-[10px] text-lavender/60 mt-1">
                  <span>{t("Máximo de 2000 caracteres")}</span>
                  <span>{description.length}/2000</span>
                </div>
              </div>

              <div className="pt-1 space-y-1">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="anonymousCheck"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="rounded text-turquoise focus:ring-0 cursor-pointer"
                  />
                  <label
                    htmlFor="anonymousCheck"
                    className="text-xs text-lavender cursor-pointer select-none font-bold"
                  >
                    {t("Submeter denúncia de forma anónima")}
                  </label>
                </div>
                <p className="text-[11px] text-lavender/70 pl-6">
                  {t("Aviso: Se escolheres \"anónima\", o teu nome não fica guardado em lado nenhum, mas também não poderás acompanhar o estado da denúncia em \"As minhas denúncias\".")}
                </p>
              </div>

              <div className="pt-2 flex flex-wrap justify-end gap-3 border-t border-lavender/20">
                <button
                  type="button"
                  onClick={() => setReportModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold uppercase text-lavender hover:text-white"
                >
                  {t("Cancelar")}
                </button>
                <button
                  type="submit"
                  disabled={isCreatingReport}
                  className="px-5 py-2 bg-coral text-white font-black uppercase text-xs rounded-sm hover:bg-coral/80 transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  {isCreatingReport && <Icon name="Loader2" size="xs" className="animate-spin" />}
                  {t("Submeter Denúncia")}
                </button>
              </div>
            </>
          )}
        </form>
      </Modal>
    </div>
  );
}
