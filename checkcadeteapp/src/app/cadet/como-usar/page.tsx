"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { Icon } from "@/components/common/Icon";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { CADET_GUIDES, type CadetSessionGuide } from "@/data/cadetGuideData";

export default function CadetComoUsarPage() {
  const { t } = useI18n();
  const [selectedSessionId, setSelectedSessionId] = useState<string>("qrcode");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [expandedFaqIndex, setExpandedFaqIndex] = useState<number | null>(null);

  // Filter sessions based on search query
  const filteredSessions = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return CADET_GUIDES;
    return CADET_GUIDES.filter((item) => {
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.objective.toLowerCase().includes(q) ||
        item.howItWorks.some(
          (step) =>
            step.title.toLowerCase().includes(q) || step.desc.toLowerCase().includes(q),
        ) ||
        item.faqs.some(
          (faq) => faq.q.toLowerCase().includes(q) || faq.a.toLowerCase().includes(q),
        ) ||
        item.rules.some((rule) => rule.toLowerCase().includes(q))
      );
    });
  }, [searchQuery]);

  // Selected active session
  const activeSession: CadetSessionGuide = useMemo(() => {
    return (
      filteredSessions.find((s) => s.id === selectedSessionId) ||
      filteredSessions[0] ||
      CADET_GUIDES[0]
    );
  }, [filteredSessions, selectedSessionId]);

  return (
    <div className="animate-fade-in relative z-10 space-y-6 sm:space-y-8 pb-12">
      {/* Hero Banner */}
      <div className="relative overflow-hidden bg-purple p-6 sm:p-8 text-white shadow-xl clip-42-corner-lg lg:clip-none lg:rounded-sm">
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <div className="bg-turquoise absolute top-0 bottom-0 left-0 w-1.5" />
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "linear-gradient(115deg, transparent 40%, var(--color-purple-dark) 40%, var(--color-purple-dark) 60%, transparent 60%)",
          }}
        />

        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="flex items-center gap-1.5 rounded-full bg-turquoise/20 px-2.5 py-0.5 text-[10px] font-black text-turquoise uppercase tracking-wider">
                <Icon name="BookOpen" size="xs" />
                {t("Manual do Cadete • Guia Rápido")}
              </span>
              <span className="text-[10px] font-black tracking-widest text-lavender uppercase">
                42 Luanda
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-heading font-black tracking-tight text-white uppercase">
              <span className="text-turquoise">_</span>
              {t("COMO USAR O CHECKCADETE")}
            </h1>
            <p className="font-mono text-xs text-lavender max-w-[42rem] mt-1 sm:mt-1.5 leading-relaxed">
              {t(
                "Instruções práticas e diretas para todas as áreas da tua vida no campus: refeições, presenças, reservas na PlayStation, tickets de computadores e progressão no Cursus. Sem vídeos, acesso imediato.",
              )}
            </p>
          </div>

          <div className="shrink-0 flex items-center gap-2">
            <Link
              href="/cadet/qrcode"
              className="bg-turquoise text-purple-deep hover:bg-teal transition-colors font-black text-xs flex items-center gap-2 shadow-md px-4 py-2.5 rounded-sm uppercase"
            >
              <Icon name="QrCode" size="sm" />
              <span>{t("Meu QR")}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Action Dock (4 Cards for Cadets) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-black tracking-wider text-gray uppercase flex items-center gap-1.5">
            <Icon name="Zap" size="xs" className="text-turquoise" />
            {t("Atalhos de Acesso Rápido")}
          </span>
          <span className="text-[10px] font-mono text-gray">42 Luanda Essentials</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <Link
            href="/cadet/qrcode"
            className="group flex flex-col p-3.5 bg-surface border border-lavender/30 rounded-sm hover:border-turquoise hover:shadow-md transition-all clip-42-corner-sm"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="h-8 w-8 rounded-sm bg-turquoise/15 flex items-center justify-center text-turquoise group-hover:scale-105 transition-transform">
                <Icon name="QrCode" size="sm" />
              </div>
              <Icon
                name="ArrowUpRight"
                size="xs"
                className="text-gray group-hover:text-turquoise transition-colors"
              />
            </div>
            <span className="text-xs font-black text-ink uppercase tracking-wide">
              {t("Cartão QR")}
            </span>
            <span className="text-[10px] text-gray line-clamp-1 mt-0.5">
              {t("Check-in e cantina")}
            </span>
          </Link>

          <Link
            href="/cadet/meals"
            className="group flex flex-col p-3.5 bg-surface border border-lavender/30 rounded-sm hover:border-turquoise hover:shadow-md transition-all clip-42-corner-sm"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="h-8 w-8 rounded-sm bg-[#F4763C]/15 flex items-center justify-center text-[#F4763C] group-hover:scale-105 transition-transform">
                <Icon name="UtensilsCrossed" size="sm" />
              </div>
              <Icon
                name="ArrowUpRight"
                size="xs"
                className="text-gray group-hover:text-[#F4763C] transition-colors"
              />
            </div>
            <span className="text-xs font-black text-ink uppercase tracking-wide">
              {t("Cantina 42")}
            </span>
            <span className="text-[10px] text-gray line-clamp-1 mt-0.5">
              {t("Ementa e horários")}
            </span>
          </Link>

          <Link
            href="/cadet/helpdesk"
            className="group flex flex-col p-3.5 bg-surface border border-lavender/30 rounded-sm hover:border-turquoise hover:shadow-md transition-all clip-42-corner-sm"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="h-8 w-8 rounded-sm bg-[#00E5FF]/15 flex items-center justify-center text-[#00E5FF] group-hover:scale-105 transition-transform">
                <Icon name="LifeBuoy" size="sm" />
              </div>
              <Icon
                name="ArrowUpRight"
                size="xs"
                className="text-gray group-hover:text-[#00E5FF] transition-colors"
              />
            </div>
            <span className="text-xs font-black text-ink uppercase tracking-wide">
              {t("Helpdesk SGA")}
            </span>
            <span className="text-[10px] text-gray line-clamp-1 mt-0.5">
              {t("Avarias de postos")}
            </span>
          </Link>

          <Link
            href="/cadet/playstation"
            className="group flex flex-col p-3.5 bg-surface border border-lavender/30 rounded-sm hover:border-turquoise hover:shadow-md transition-all clip-42-corner-sm"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="h-8 w-8 rounded-sm bg-[#2E75FF]/15 flex items-center justify-center text-[#2E75FF] group-hover:scale-105 transition-transform">
                <Icon name="Gamepad2" size="sm" />
              </div>
              <Icon
                name="ArrowUpRight"
                size="xs"
                className="text-gray group-hover:text-[#2E75FF] transition-colors"
              />
            </div>
            <span className="text-xs font-black text-ink uppercase tracking-wide">
              {t("PlayStation 5")}
            </span>
            <span className="text-[10px] text-gray line-clamp-1 mt-0.5">
              {t("Reservas e jogos")}
            </span>
          </Link>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray">
          <Icon name="Search" size="sm" />
        </div>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t("Pesquisar por assunto (ex: refeição, avaria, ps5, qr code, pace, faltas)…")}
          className="w-full pl-10 pr-10 py-3 bg-surface border border-lavender/40 rounded-sm text-xs font-bold text-ink placeholder:text-gray focus:outline-none focus:border-purple focus:ring-1 focus:ring-purple transition-all"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery("")}
            className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray hover:text-ink text-xs font-black"
          >
            ✕
          </button>
        )}
      </div>

      {/* Horizontal / Grid Session Selector */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-black tracking-wider text-gray uppercase">
            {t("Escolhe uma Sessão para Ver Instruções Detalhadas:")}
          </span>
          <span className="text-[10px] font-mono text-gray">
            {filteredSessions.length} {t("disponíveis")}
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
          {filteredSessions.map((session) => {
            const isSelected = session.id === activeSession.id;
            return (
              <button
                key={session.id}
                type="button"
                onClick={() => {
                  setSelectedSessionId(session.id);
                  setExpandedFaqIndex(null);
                  const detailElem = document.getElementById("cadet-session-detail");
                  if (detailElem) {
                    detailElem.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }}
                className={`shrink-0 flex items-center gap-2.5 px-3.5 py-2.5 rounded-sm border text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                  isSelected
                    ? "bg-purple text-white border-purple shadow-md"
                    : "bg-surface text-gray border-lavender/30 hover:bg-lavender/40 hover:text-purple"
                }`}
              >
                <Icon
                  name={session.icon}
                  size="sm"
                  className={isSelected ? "text-turquoise" : "text-gray"}
                />
                <span>{t(session.shortTitle)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Session Detailed Card */}
      <div id="cadet-session-detail" className="bg-surface border border-lavender/40 rounded-sm shadow-md overflow-hidden">
        {/* Card Header */}
        <div className="p-5 sm:p-6 border-b border-lavender/30 bg-lavender/10">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-sm shadow-sm"
                style={{ backgroundColor: `${activeSession.color}20`, color: activeSession.color }}
              >
                <Icon name={activeSession.icon} size="md" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="rounded px-2 py-0.5 text-[9px] font-black uppercase tracking-wider"
                    style={{
                      backgroundColor: `${activeSession.color}15`,
                      color: activeSession.color,
                    }}
                  >
                    {t(activeSession.badge)}
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-heading font-black text-ink uppercase tracking-tight break-words">
                  <span style={{ color: activeSession.color }}>_</span>
                  {t(activeSession.title)}
                </h2>
                <p className="text-xs text-gray mt-0.5 leading-relaxed">
                  {t(activeSession.subtitle)}
                </p>
              </div>
            </div>

            <Link
              href={activeSession.route}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-purple text-white hover:bg-purple-deep transition-colors text-xs font-black uppercase tracking-wider rounded-sm shadow-sm shrink-0"
            >
              <span>{t(activeSession.quickActionText)}</span>
              <Icon name="ArrowRight" size="xs" className="text-turquoise" />
            </Link>
          </div>
        </div>

        {/* Objective Section */}
        <div className="p-5 sm:p-6 border-b border-lavender/20 bg-surface">
          <div className="flex items-center gap-2 mb-2 text-xs font-black text-purple uppercase tracking-wider">
            <Icon name="Target" size="xs" />
            <span>{t("Para Que Serve Esta Sessão")}</span>
          </div>
          <p className="text-xs sm:text-sm text-ink leading-relaxed">
            {t(activeSession.objective)}
          </p>
        </div>

        {/* Step by Step Guide */}
        <div className="p-5 sm:p-6 border-b border-lavender/20 space-y-4">
          <div className="flex items-center gap-2 text-xs font-black text-purple uppercase tracking-wider">
            <Icon name="ListOrdered" size="xs" />
            <span>{t("Como Funciona Passo a Passo")}</span>
          </div>

          <div className="space-y-3">
            {activeSession.howItWorks.map((step) => (
              <div
                key={step.step}
                className="p-3.5 sm:p-4 rounded-sm border border-lavender/30 bg-lavender/5 flex items-start gap-3.5 hover:border-turquoise/50 transition-colors"
              >
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm font-mono text-xs font-black shadow-xs"
                  style={{
                    backgroundColor: `${activeSession.color}20`,
                    color: activeSession.color,
                  }}
                >
                  0{step.step}
                </span>
                <div className="flex-1 min-w-0 space-y-1">
                  <h3 className="text-xs sm:text-sm font-black text-ink uppercase tracking-wide">
                    {t(step.title)}
                  </h3>
                  <p className="text-xs text-gray leading-relaxed">{t(step.desc)}</p>
                  {step.tip && (
                    <div className="mt-2 flex items-center gap-2 rounded-sm bg-turquoise/10 border border-turquoise/30 p-2 text-[11px] text-ink">
                      <Icon name="Sparkles" size="xs" className="text-turquoise shrink-0" />
                      <span>
                        <strong className="text-purple-deep uppercase">{t("Dica Pro:")}</strong>{" "}
                        {t(step.tip)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Campus Rules & Etiquette */}
        <div className="p-5 sm:p-6 border-b border-lavender/20 space-y-3 bg-lavender/5">
          <div className="flex items-center gap-2 text-xs font-black text-amber-500 uppercase tracking-wider">
            <Icon name="ShieldAlert" size="xs" />
            <span>{t("Regras Importantes do Campus & Convivência")}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {activeSession.rules.map((rule, idx) => (
              <div
                key={idx}
                className="p-3 rounded-sm border border-lavender/30 bg-surface flex items-start gap-2.5 text-xs text-gray"
              >
                <span className="text-amber-500 font-bold">•</span>
                <span className="leading-relaxed">{t(rule)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* FAQs */}
        {activeSession.faqs.length > 0 && (
          <div className="p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-black text-purple uppercase tracking-wider">
              <Icon name="HelpCircle" size="xs" />
              <span>{t("Perguntas Frequentes / Dúvidas")}</span>
            </div>

            <div className="space-y-2">
              {activeSession.faqs.map((faq, idx) => {
                const isOpen = expandedFaqIndex === idx;
                return (
                  <div
                    key={idx}
                    className="border border-lavender/30 rounded-sm overflow-hidden bg-surface"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedFaqIndex(isOpen ? null : idx)}
                      className="w-full p-3 text-left flex items-center justify-between gap-3 text-xs font-black text-ink uppercase tracking-wide hover:bg-lavender/20 transition-colors"
                    >
                      <span className="flex items-center gap-2 min-w-0 break-words">
                        <span className="text-turquoise shrink-0">?</span>
                        {t(faq.q)}
                      </span>
                      <Icon
                        name={isOpen ? "ChevronUp" : "ChevronDown"}
                        size="xs"
                        className="text-gray shrink-0"
                      />
                    </button>
                    {isOpen && (
                      <div className="p-3 pt-0 text-xs text-gray leading-relaxed border-t border-lavender/20 bg-lavender/5">
                        {t(faq.a)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Campus Support & Bocal Info */}
      <div className="p-5 sm:p-6 border border-lavender/40 rounded-sm bg-surface shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
              <h3 className="text-xs font-black tracking-wider text-ink uppercase">
                {t("Precisas de Ajuda Presencial no Campus?")}
              </h3>
            </div>
            <p className="text-xs text-gray max-w-[36rem]">
              {t(
                "O Bocal da 42 Luanda está localizado no átrio central, junto à entrada dos clusters. Dirige-te ao balcão para dúvidas de hardware, cartões extraviados ou questões académicas.",
              )}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/cadet/helpdesk"
              className="px-4 py-2 bg-lavender/40 hover:bg-lavender text-purple font-black text-xs uppercase tracking-wider rounded-sm transition-colors"
            >
              {t("Abrir Ticket SGA")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
