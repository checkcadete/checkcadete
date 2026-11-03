"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import {
  ADMIN_GUIDES,
  ADMIN_CATEGORIES,
  type AdminCategoryFilter,
  type AdminModuleGuide,
} from "@/data/adminGuideData";

const STORAGE_COMPLETED_KEY = "checkcadete_completed_admin_guides";

type ActiveTab = "passos" | "interface" | "resolucao" | "boas-praticas";

export default function ComoUsarAdminPage() {
  const [selectedModuleId, setSelectedModuleId] = useState<string>("painel");
  const [categoryFilter, setCategoryFilter] = useState<AdminCategoryFilter>("Todos os Módulos");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeTab, setActiveTab] = useState<ActiveTab>("passos");

  const [completedGuides, setCompletedGuides] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const stored = localStorage.getItem(STORAGE_COMPLETED_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const toggleComplete = (id: string) => {
    setCompletedGuides((prev) => {
      const updated = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem(STORAGE_COMPLETED_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  // Filtered guides based on search & category
  const filteredGuides = useMemo(() => {
    return ADMIN_GUIDES.filter((guide) => {
      const matchesCategory =
        categoryFilter === "Todos os Módulos" || guide.category === categoryFilter;

      const q = searchQuery.toLowerCase().trim();
      if (!q) return matchesCategory;

      const matchesSearch =
        guide.title.toLowerCase().includes(q) ||
        guide.subtitle.toLowerCase().includes(q) ||
        guide.objective.toLowerCase().includes(q) ||
        guide.roleRequired.toLowerCase().includes(q) ||
        guide.steps.some(
          (s) => s.title.toLowerCase().includes(q) || s.detail.toLowerCase().includes(q),
        ) ||
        guide.troubleshooting.some(
          (t) => t.issue.toLowerCase().includes(q) || t.solution.toLowerCase().includes(q),
        );

      return matchesCategory && matchesSearch;
    });
  }, [categoryFilter, searchQuery]);

  // Active guide
  const activeGuide: AdminModuleGuide = useMemo(() => {
    return ADMIN_GUIDES.find((g) => g.id === selectedModuleId) || ADMIN_GUIDES[0];
  }, [selectedModuleId]);

  const isCompleted = completedGuides.includes(activeGuide.id);

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <div
        className="border-module-deep-border bg-module-deep relative overflow-hidden border p-5 text-white shadow-2xl sm:p-6 md:p-8"
        style={{ clipPath: "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)" }}
      >
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <div className="bg-module-deep-accent absolute top-0 bottom-0 left-0 w-2" />
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background:
              "radial-gradient(ellipse at 85% 20%, var(--color-module-accent) 0%, transparent 60%), linear-gradient(115deg, transparent 40%, var(--color-module-mid) 40%, var(--color-module-mid) 60%, transparent 60%)",
          }}
        />

        <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Badge variant="brand" icon="BookOpen">
                Manual Operacional & Guia de Acesso Rápido
              </Badge>
              <span className="text-module-deep-accent text-xs font-extrabold tracking-widest uppercase">
                42 Luanda Backoffice
              </span>
            </div>
            <h1 className="text-xl font-black tracking-tight text-white uppercase sm:text-2xl">
              <span className="text-module-deep-accent">_</span>COMO USAR CADA SESSÃO DO ADMIN
            </h1>
            <p className="text-module-deep-fg mt-1 max-w-[56rem] text-xs leading-relaxed sm:mt-2 sm:text-sm">
              Instruções estruturadas, procedimentos passo a passo, atalhos rápidos e resolução de
              ocorrências para todas as 13 sessões operacionais da escola. Sem vídeos, com acesso
              imediato à prática.
            </p>

            {/* Micro-stats strip */}
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-2 text-xs">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/90 backdrop-blur-xs">
                <span className="bg-module-deep-accent h-2 w-2 rounded-full" />
                <span className="font-bold">{ADMIN_GUIDES.length}</span> módulos documentados
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/90 backdrop-blur-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span className="font-bold">{completedGuides.length}</span> procedimentos concluídos
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/90 backdrop-blur-xs">
                <span className="h-2 w-2 rounded-full bg-sky-400" />
                Acesso Rápido em 1 Clique
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {/* <Button
              variant="outline"
              size="sm"
              iconLeft="Printer"
              onClick={() => window.print()}
              className="border-white/20 bg-white/10 text-white hover:bg-white/20"
            >
              Imprimir Manual
            </Button> */}
            <Link href={activeGuide.route}>
              <Button variant="brand" size="sm" iconRight="ArrowRight">
                Abrir {activeGuide.title.split("&")[0]}
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Category Underlined Navigation Tabs */}
      <div className="border-border/60 flex flex-wrap items-center gap-2 border-b pb-px">
        {ADMIN_CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-black tracking-wider uppercase transition-colors ${
              categoryFilter === cat
                ? "border-module-accent text-brand-on-surface dark:text-module-accent border-b-2"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            {cat}
            <span
              className={`ml-1.5 rounded-full px-2 py-0.5 text-[10px] font-black ${
                categoryFilter === cat
                  ? "bg-module-accent/15 text-brand-on-surface dark:text-module-accent"
                  : "bg-secondary/40 text-text-muted"
              }`}
            >
              {cat === "Todos os Módulos"
                ? ADMIN_GUIDES.length
                : ADMIN_GUIDES.filter((g) => g.category === cat).length}
            </span>
          </button>
        ))}
      </div>

      {/* Search Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <Input
            iconLeft="Search"
            placeholder="Pesquisar por sessão, funcionalidade (ex: scanner, qr code, bloqueio, avaria, ps5, pdf)…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        {searchQuery && (
          <Button variant="ghost" size="sm" iconLeft="X" onClick={() => setSearchQuery("")}>
            Limpar Filtro ({filteredGuides.length} encontrados)
          </Button>
        )}
      </div>

      {/* QUICK ACCESS GRID (13 Modules) */}
      <div className="space-y-3">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-text-primary flex items-center gap-2 text-sm font-black tracking-wider uppercase">
            <Icon name="Compass" size="xs" className="text-module-accent" />
            Acesso Rápido às Sessões do Sistema ({filteredGuides.length})
          </h2>
          <span className="text-text-muted text-xs">
            Clique em qualquer módulo para inspecionar os detalhes e instruções
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7">
          {filteredGuides.map((guide) => {
            const isSelected = guide.id === selectedModuleId;
            const completed = completedGuides.includes(guide.id);

            return (
              <button
                key={guide.id}
                type="button"
                onClick={() => {
                  setSelectedModuleId(guide.id);
                  setActiveTab("passos");
                  const detailElem = document.getElementById("active-guide-detail");
                  if (detailElem) {
                    detailElem.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }}
                className={`relative flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition-all duration-200 ${
                  isSelected
                    ? "border-module-accent bg-module-accent/10 ring-module-accent/40 shadow-md ring-2"
                    : "border-border/60 bg-surface/70 hover:border-module-accent/50 hover:bg-surface"
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-lg shadow-xs"
                    style={{ backgroundColor: `${guide.color}25` }}
                  >
                    <Icon name={guide.icon} size="sm" style={{ color: guide.color }} />
                  </div>
                  {completed && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                      <Icon name="Check" size="xs" />
                    </span>
                  )}
                </div>

                <div className="mt-1 w-full min-w-0">
                  <h3 className="text-text-primary truncate text-xs font-black tracking-tight">
                    {guide.title.split("&")[0]}
                  </h3>
                  <span className="text-text-muted line-clamp-1 text-[10px]">{guide.badge}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* DETAILED ACTIVE SESSION SECTION */}
      <div id="active-guide-detail" className="space-y-6 pt-2">
        <Card elevation="md" radius="lg" cutCorner className="border-border/60 overflow-hidden">
          {/* Header of Active Guide */}
          <CardHeader className="border-border/50 bg-surface/80 border-b p-4 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-4">
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl shadow-lg ring-2 ring-white/10"
                  style={{ backgroundColor: `${activeGuide.color}25` }}
                >
                  <Icon name={activeGuide.icon} size="lg" style={{ color: activeGuide.color }} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase"
                      style={{
                        backgroundColor: `${activeGuide.color}20`,
                        color: activeGuide.color,
                      }}
                    >
                      {activeGuide.category}
                    </span>
                    <Badge variant="outline" size="sm">
                      {activeGuide.roleRequired}
                    </Badge>
                    <span className="text-text-muted font-mono text-xs font-bold">
                      Frequência: {activeGuide.frequency}
                    </span>
                  </div>
                  <h2 className="text-text-primary mt-1 text-xl font-black tracking-tight break-words sm:text-2xl">
                    {activeGuide.title}
                  </h2>
                  <p className="text-text-secondary mt-1 text-sm">{activeGuide.subtitle}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  variant={isCompleted ? "outline" : "brand"}
                  size="sm"
                  iconLeft={isCompleted ? "CheckCircle2" : "Check"}
                  onClick={() => toggleComplete(activeGuide.id)}
                  className={isCompleted ? "border-emerald-500/50 text-emerald-400" : ""}
                >
                  {isCompleted ? "Procedimento Lido" : "Marcar como Lido"}
                </Button>
                <Link href={activeGuide.route}>
                  <Button variant="brand" size="sm" iconRight="ArrowRight">
                    Aceder à Sessão Agora
                  </Button>
                </Link>
              </div>
            </div>

            {/* Quick Actions Bar for Active Guide */}
            {activeGuide.quickActions.length > 0 && (
              <div className="border-border/40 mt-5 flex flex-wrap items-center gap-2 border-t pt-4">
                <span className="text-text-muted text-[11px] font-black tracking-wider uppercase">
                  Ações Rápidas:
                </span>
                {activeGuide.quickActions.map((action, idx) => (
                  <Link key={idx} href={action.href}>
                    <Button
                      variant="outline"
                      size="xs"
                      iconLeft={action.icon}
                      className="hover:border-module-accent/50 text-text-primary"
                    >
                      {action.label}
                    </Button>
                  </Link>
                ))}
              </div>
            )}
          </CardHeader>

          {/* Session Overview Banner */}
          <div className="border-border/40 bg-secondary/15 border-b p-5">
            <h4 className="text-text-muted flex items-center gap-1.5 text-xs font-black uppercase">
              <Icon name="Target" size="xs" className="text-module-accent" />
              Objetivo & Quando Utilizar Esta Sessão
            </h4>
            <p className="text-text-primary mt-1 text-sm leading-relaxed">
              {activeGuide.objective}
            </p>
          </div>

          {/* Interactive Navigation Tabs for Active Guide */}
          <div className="border-border/50 bg-surface/40 flex flex-wrap border-b px-2 sm:px-6">
            <button
              onClick={() => setActiveTab("passos")}
              className={`flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-black tracking-wider uppercase transition-colors ${
                activeTab === "passos"
                  ? "border-module-accent text-brand-on-surface dark:text-module-accent"
                  : "text-text-muted hover:text-text-primary border-transparent"
              }`}
            >
              <Icon name="ListOrdered" size="xs" />
              Passo a Passo Operacional ({activeGuide.steps.length})
            </button>
            <button
              onClick={() => setActiveTab("interface")}
              className={`flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-black tracking-wider uppercase transition-colors ${
                activeTab === "interface"
                  ? "border-module-accent text-brand-on-surface dark:text-module-accent"
                  : "text-text-muted hover:text-text-primary border-transparent"
              }`}
            >
              <Icon name="LayoutGrid" size="xs" />
              Elementos da Interface ({activeGuide.uiElements.length})
            </button>
            <button
              onClick={() => setActiveTab("resolucao")}
              className={`flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-black tracking-wider uppercase transition-colors ${
                activeTab === "resolucao"
                  ? "border-module-accent text-brand-on-surface dark:text-module-accent"
                  : "text-text-muted hover:text-text-primary border-transparent"
              }`}
            >
              <Icon name="HelpCircle" size="xs" />
              Resolução de Problemas ({activeGuide.troubleshooting.length})
            </button>
            <button
              onClick={() => setActiveTab("boas-praticas")}
              className={`flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-black tracking-wider uppercase transition-colors ${
                activeTab === "boas-praticas"
                  ? "border-module-accent text-brand-on-surface dark:text-module-accent"
                  : "text-text-muted hover:text-text-primary border-transparent"
              }`}
            >
              <Icon name="ShieldCheck" size="xs" />
              Boas Práticas & Regras 42
            </button>
          </div>

          <CardContent className="p-4 sm:p-6">
            {/* TAB 1: PASSO A PASSO OPERACIONAL */}
            {activeTab === "passos" && (
              <div className="space-y-4">
                <div className="mb-2">
                  <h3 className="text-text-primary text-sm font-black tracking-wide uppercase">
                    Procedimento Operacional Recomendado
                  </h3>
                  <p className="text-text-muted text-xs">
                    Siga esta sequência para realizar a operação sem desvios ou erros de registo.
                  </p>
                </div>

                <div className="space-y-3.5">
                  {activeGuide.steps.map((step) => (
                    <div
                      key={step.stepNumber}
                      className="border-border/60 bg-surface/70 hover:border-module-accent/40 rounded-xl border p-4.5 transition-all"
                    >
                      <div className="flex items-start gap-3.5">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-black shadow-xs"
                          style={{
                            backgroundColor: `${activeGuide.color}20`,
                            color: activeGuide.color,
                          }}
                        >
                          0{step.stepNumber}
                        </span>
                        <div className="flex-1 space-y-1.5">
                          <h4 className="text-text-primary text-sm font-black tracking-wide">
                            {step.title}
                          </h4>
                          <p className="text-text-secondary text-xs leading-relaxed">
                            {step.detail}
                          </p>
                          {step.tip && (
                            <div className="border-module-accent/30 bg-module-accent/10 text-text-primary mt-2 flex items-center gap-2 rounded-lg border p-2 text-[11px]">
                              <Icon
                                name="Sparkles"
                                size="xs"
                                className="text-module-accent shrink-0"
                              />
                              <span>
                                <strong className="text-module-accent">Dica Pro:</strong> {step.tip}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 2: ELEMENTOS DA INTERFACE */}
            {activeTab === "interface" && (
              <div className="space-y-4">
                <div className="mb-2">
                  <h3 className="text-text-primary text-sm font-black tracking-wide uppercase">
                    Guia de Elementos e Painéis da Tela
                  </h3>
                  <p className="text-text-muted text-xs">
                    Compreenda a finalidade de cada botão, indicador e tabela presente neste módulo.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {activeGuide.uiElements.map((elem, idx) => (
                    <div
                      key={idx}
                      className="border-border/60 bg-surface/80 rounded-xl border p-4 transition-all"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-text-primary text-xs font-black uppercase">
                          {elem.name}
                        </h4>
                        {elem.tag && (
                          <Badge variant="outline" size="sm">
                            {elem.tag}
                          </Badge>
                        )}
                      </div>
                      <p className="text-text-secondary mt-1.5 text-xs leading-relaxed">
                        {elem.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: RESOLUÇÃO DE PROBLEMAS */}
            {activeTab === "resolucao" && (
              <div className="space-y-4">
                <div className="mb-2">
                  <h3 className="text-text-primary text-sm font-black tracking-wide uppercase">
                    Resolução de Problemas & Casos Especiais
                  </h3>
                  <p className="text-text-muted text-xs">
                    Soluções diretas para as dúvidas e bloqueios mais comuns enfrentados no campus.
                  </p>
                </div>

                <div className="space-y-3">
                  {activeGuide.troubleshooting.map((item, idx) => (
                    <div
                      key={idx}
                      className="border-border/60 bg-surface/80 space-y-2 rounded-xl border p-4.5"
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-xs font-bold text-amber-400">
                          ?
                        </span>
                        <h4 className="text-text-primary text-xs font-black tracking-wide">
                          {item.issue}
                        </h4>
                      </div>
                      <div className="pl-7">
                        <p className="text-text-secondary text-xs leading-relaxed">
                          <strong className="text-emerald-400">Solução Recomendada:</strong>{" "}
                          {item.solution}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: BOAS PRÁTICAS & REGRAS 42 */}
            {activeTab === "boas-praticas" && (
              <div className="space-y-4">
                <div className="mb-2">
                  <h3 className="text-text-primary text-sm font-black tracking-wide uppercase">
                    Boas Práticas e Conformidade Operacional
                  </h3>
                  <p className="text-text-muted text-xs">
                    Normas e procedimentos acordados para o funcionamento harmonioso da 42 Luanda.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {activeGuide.bestPractices.map((practice, idx) => (
                    <div
                      key={idx}
                      className="border-border/60 bg-secondary/10 flex items-start gap-3 rounded-xl border p-4"
                    >
                      <Icon
                        name="CheckCircle"
                        size="xs"
                        className="mt-0.5 shrink-0 text-emerald-400"
                      />
                      <p className="text-text-secondary text-xs leading-relaxed">{practice}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* OPERATIONAL MATRIX TABLE */}
      <Card elevation="sm" radius="lg" cutCorner className="border-border/60 mt-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Icon name="SlidersHorizontal" size="sm" className="text-module-accent" />
            MATRIZ OPERACIONAL DE ATALHOS & FREQUÊNCIAS (TODAS AS SESSÕES)
          </CardTitle>
          <CardDescription>
            Guia consolidado para o staff de turno na portaria, bocal, cantina e coordenação.
          </CardDescription>
        </CardHeader>
        <CardContent className="border-border/50 overflow-x-auto border-t p-0">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-secondary/30 text-text-secondary text-[11px] font-black tracking-wider uppercase">
              <tr>
                <th className="px-4 py-3.5">Módulo / Sessão</th>
                <th className="px-4 py-3.5">Ação Principal</th>
                <th className="px-4 py-3.5">Frequência</th>
                <th className="px-4 py-3.5">Responsável</th>
                <th className="px-4 py-3.5 text-right">Atalho</th>
              </tr>
            </thead>
            <tbody className="divide-border/50 text-text-secondary divide-y">
              {ADMIN_GUIDES.map((g) => (
                <tr key={g.id} className="hover:bg-secondary/20 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                        style={{ backgroundColor: `${g.color}25` }}
                      >
                        <Icon name={g.icon} size="xs" style={{ color: g.color }} />
                      </div>
                      <span className="text-text-primary font-bold">{g.title.split("&")[0]}</span>
                    </div>
                  </td>
                  <td className="max-w-[20rem] truncate px-4 py-3">{g.subtitle}</td>
                  <td className="px-4 py-3 font-mono font-bold text-amber-400">{g.frequency}</td>
                  <td className="px-4 py-3">{g.roleRequired}</td>
                  <td className="px-4 py-3 text-right">
                    <Link href={g.route}>
                      <Button variant="ghost" size="xs" iconRight="ArrowRight">
                        Aceder
                      </Button>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
