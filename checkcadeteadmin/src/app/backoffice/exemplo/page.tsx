"use client";

import React, { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Grid, Col } from "@/components/layout/Grid";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/ui/Toast";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tooltip } from "@/components/ui/Tooltip";
import { Dropdown } from "@/components/ui/Dropdown";
import { Table } from "@/components/ui/Table";
import { SPACING_TOKENS, RADIUS_TOKENS, SHADOW_TOKENS, TYPOGRAPHY_TOKENS } from "@/lib/tokens";

interface CadetRecord extends Record<string, unknown> {
  id: string;
  name: string;
  cadetId: string;
  campus: string;
  status: "Ativo" | "Pendente" | "Inativo";
  level: string;
  lastCheckIn: string;
}

const MOCK_CADETS: CadetRecord[] = [
  {
    id: "1",
    name: "Eduardo Malungo",
    cadetId: "CAD-2026-001",
    campus: "Luanda Central",
    status: "Ativo",
    level: "Nível 42",
    lastCheckIn: "Hoje, 14:20",
  },
  {
    id: "2",
    name: "Ana Beatriz Silva",
    cadetId: "CAD-2026-042",
    campus: "Bengo Tech",
    status: "Ativo",
    level: "Nível 38",
    lastCheckIn: "Hoje, 12:15",
  },
  {
    id: "3",
    name: "Carlos Alberto Santos",
    cadetId: "CAD-2026-089",
    campus: "Huambo Campus",
    status: "Pendente",
    level: "Nível 12",
    lastCheckIn: "Ontem, 18:45",
  },
  {
    id: "4",
    name: "Mariana Costa",
    cadetId: "CAD-2026-104",
    campus: "Benguela Hub",
    status: "Inativo",
    level: "Nível 05",
    lastCheckIn: "Há 3 dias",
  },
];

export default function BackofficeDashboardPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toastVisible, setToastVisible] = useState(true);
  const [selectedCadet, setSelectedCadet] = useState<CadetRecord | null>(null);

  return (
    <DashboardLayout>
      <div className="animate-fade-in relative z-10 space-y-8">
        {/* Marca d'água Chevron 42 no fundo da página */}
        <svg
          className="pointer-events-none fixed -right-24 -bottom-32 z-0 h-[32rem] w-[32rem] opacity-[0.08] sm:-right-16"
          viewBox="0 0 400 400"
          fill="none"
        >
          <path d="M40 40 L200 200 L40 360" stroke="#14E8C4" strokeWidth="26" />
          <path d="M160 40 L320 200 L160 360" stroke="#5B21C4" strokeWidth="26" />
        </svg>

        <DashboardView
          onOpenModal={() => setIsModalOpen(true)}
          toastVisible={toastVisible}
          onCloseToast={() => setToastVisible(false)}
          onSelectCadet={(cadet) => {
            setSelectedCadet(cadet);
            setIsModalOpen(true);
          }}
        />

        {/* Modal Global para Detalhes e Cadastro de Cadetes */}
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={
            selectedCadet ? `Detalhes do Cadete: ${selectedCadet.name}` : "Novo Registro de Cadete"
          }
          description="Formulário responsivo padronizado com a identidade 42 Luanda"
          footer={
            <>
              <Button variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
                Cancelar
              </Button>
              <Button
                variant="primary"
                size="sm"
                iconLeft="Check"
                onClick={() => setIsModalOpen(false)}
              >
                Salvar Cadete
              </Button>
            </>
          }
        >
          <div className="pattern-form-grid">
            <Input
              label="Nome Completo"
              placeholder="Ex: Eduardo Malungo"
              defaultValue={selectedCadet?.name || ""}
            />
            <Input
              label="ID do Cadete"
              placeholder="Ex: CAD-2026-001"
              defaultValue={selectedCadet?.cadetId || ""}
            />
            <Input
              label="Campus / Polo"
              placeholder="Ex: Luanda Central"
              defaultValue={selectedCadet?.campus || ""}
            />
            <Input
              label="Nível"
              placeholder="Ex: Nível 42"
              defaultValue={selectedCadet?.level || ""}
            />
          </div>
        </Modal>
      </div>
    </DashboardLayout>
  );
}

/* ============================================
   1. Dashboard View (Design 42 Luanda)
   ============================================ */
function DashboardView({
  onOpenModal,
  toastVisible,
  onCloseToast,
  onSelectCadet,
}: {
  onOpenModal: () => void;
  toastVisible: boolean;
  onCloseToast: () => void;
  onSelectCadet: (cadet: CadetRecord) => void;
}) {
  return (
    <div className="space-y-6">
      {/* Notificação Toast */}
      {toastVisible && (
        <Toast
          variant="info"
          title="Backoffice Autenticado — 42 Luanda System"
          message="Painel sincronizado com a identidade visual da 42 Luanda (roxo profundo, turquesa e cortes angulares)."
          onClose={onCloseToast}
        />
      )}

      {/* Hero Banner 42 Luanda (Bloco Sólido, Corte Diagonal, Faixa Tracejada) */}
      <div
        className="relative overflow-hidden border border-[#3E1C7E] bg-[#1B0B3F] p-5 text-white shadow-2xl sm:p-6 md:p-8"
        style={{ clipPath: "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)" }}
      >
        {/* Faixa tracejada diagonal no topo */}
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />

        {/* Accent Bar Esquerda */}
        <div className="absolute top-0 bottom-0 left-0 w-2 bg-[#14E8C4]" />

        {/* Diagonal gradient block inside header */}
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "linear-gradient(115deg, transparent 40%, #5B21C4 40%, #5B21C4 60%, transparent 60%)",
          }}
        />

        <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Badge variant="brand" icon="Sparkles">
                CheckCadete Admin v2.0
              </Badge>
              <span className="text-xs font-extrabold tracking-widest text-[#14E8C4] uppercase">
                42 Network Luanda
              </span>
            </div>
            <h1 className="text-xl font-black tracking-tight text-white uppercase sm:text-2xl">
              <span className="text-[#14E8C4]">_</span>PAINEL GERAL DE CADETES
            </h1>
            <p className="mt-1 max-w-[42rem] text-xs leading-relaxed text-[#E2D9F3] sm:mt-2 sm:text-sm">
              Sistema de controlo de presenças, métricas de assiduidade e validação de check-ins em
              tempo real.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <Button variant="outline" iconLeft="RefreshCw" size="sm">
              Atualizar Dados
            </Button>
            <Button variant="brand" iconLeft="Plus" size="sm" onClick={onOpenModal} cutCorner>
              Novo Cadete
            </Button>
          </div>
        </div>
      </div>

      {/* Cartões de Métricas (Analytics Grid em 4 Colunas) */}
      <Grid cols={4} gap="md">
        <Col span={12} smSpan={6} lgSpan={3}>
          <Card elevation="md" cutCorner accentBar interactive>
            <CardContent className="flex items-center justify-between p-6">
              <div>
                <span className="text-text-muted flex items-center gap-1 text-xs font-black tracking-wider uppercase">
                  <span className="text-[#14E8C4]">_</span>Total Cadetes
                </span>
                <h3 className="text-text-primary mt-1 text-3xl font-black">1,420</h3>
                <span className="mt-2 flex items-center gap-1 text-xs font-extrabold tracking-wide text-[#14E8C4] uppercase">
                  <Icon name="TrendingUp" size="xs" /> +12.5% este mês
                </span>
              </div>
              <div className="flex h-14 w-14 items-center justify-center border border-[#14E8C4]/40 bg-[#5B21C4]/20 text-[#14E8C4]">
                <Icon name="Users" size="lg" />
              </div>
            </CardContent>
          </Card>
        </Col>

        <Col span={12} smSpan={6} lgSpan={3}>
          <Card elevation="md" cutCorner accentBar interactive>
            <CardContent className="flex items-center justify-between p-6">
              <div>
                <span className="text-text-muted flex items-center gap-1 text-xs font-black tracking-wider uppercase">
                  <span className="text-[#14E8C4]">_</span>Check-ins Hoje
                </span>
                <h3 className="text-text-primary mt-1 text-3xl font-black">842</h3>
                <span className="mt-2 flex items-center gap-1 text-xs font-extrabold tracking-wide text-emerald-400 uppercase">
                  <Icon name="CheckCircle" size="xs" /> 98% assiduidade
                </span>
              </div>
              <div className="flex h-14 w-14 items-center justify-center border border-emerald-500/40 bg-emerald-500/20 text-emerald-400">
                <Icon name="UserCheck" size="lg" />
              </div>
            </CardContent>
          </Card>
        </Col>

        <Col span={12} smSpan={6} lgSpan={3}>
          <Card elevation="md" cutCorner accentBar interactive>
            <CardContent className="flex items-center justify-between p-6">
              <div>
                <span className="text-text-muted flex items-center gap-1 text-xs font-black tracking-wider uppercase">
                  <span className="text-[#14E8C4]">_</span>Pendências
                </span>
                <h3 className="text-text-primary mt-1 text-3xl font-black">34</h3>
                <span className="mt-2 flex items-center gap-1 text-xs font-extrabold tracking-wide text-amber-400 uppercase">
                  <Icon name="AlertTriangle" size="xs" /> Requer verificação
                </span>
              </div>
              <div className="flex h-14 w-14 items-center justify-center border border-amber-500/40 bg-amber-500/20 text-amber-400">
                <Icon name="Clock" size="lg" />
              </div>
            </CardContent>
          </Card>
        </Col>

        <Col span={12} smSpan={6} lgSpan={3}>
          <Card elevation="md" cutCorner accentBar interactive>
            <CardContent className="flex items-center justify-between p-6">
              <div>
                <span className="text-text-muted flex items-center gap-1 text-xs font-black tracking-wider uppercase">
                  <span className="text-[#14E8C4]">_</span>Eventos Ativos
                </span>
                <h3 className="text-text-primary mt-1 text-3xl font-black">08</h3>
                <span className="mt-2 flex items-center gap-1 text-xs font-extrabold tracking-wide text-[#14E8C4] uppercase">
                  <Icon name="Calendar" size="xs" /> Em andamento
                </span>
              </div>
              <div className="flex h-14 w-14 items-center justify-center border border-[#14E8C4]/40 bg-[#5B21C4]/20 text-[#14E8C4]">
                <Icon name="Award" size="lg" />
              </div>
            </CardContent>
          </Card>
        </Col>
      </Grid>

      {/* Tabela de Cadetes Recentes */}
      <Card elevation="md" radius="lg">
        <CardHeader>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <CardTitle>CADETES RECENTES</CardTitle>
              <CardDescription>
                Lista completa de cadetes cadastrados no campus 42 Luanda.
              </CardDescription>
            </div>
            <div className="flex w-full items-center gap-3 sm:w-auto">
              <Input
                iconLeft="Search"
                placeholder="Filtrar por nome..."
                className="w-full sm:w-64"
                showPrefix={false}
              />
              <Dropdown
                align="right"
                trigger={
                  <Button variant="outline" size="sm" iconRight="ChevronDown">
                    Ações
                  </Button>
                }
                items={[
                  { id: "export", label: "Exportar CSV", icon: "Download" },
                  { id: "print", label: "Imprimir Relatório", icon: "Printer" },
                  { id: "clear", label: "Limpar Filtros", icon: "Trash2", destructive: true },
                ]}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0 sm:p-6">
          <Table<CadetRecord>
            keyExtractor={(row) => row.id}
            data={MOCK_CADETS}
            columns={[
              {
                key: "name",
                header: "Cadete",
                render: (row) => (
                  <div className="flex items-center gap-3">
                    <Avatar fallback={row.name} size="sm" />
                    <div>
                      <p className="text-text-primary flex items-center gap-1 text-sm font-black uppercase">
                        <span className="text-[#14E8C4]">_</span>
                        {row.name}
                      </p>
                      <p className="text-text-muted font-mono text-xs">{row.cadetId}</p>
                    </div>
                  </div>
                ),
              },
              { key: "campus", header: "Campus / Polo" },
              { key: "level", header: "Nível" },
              {
                key: "status",
                header: "Status",
                render: (row) => (
                  <Badge
                    variant={
                      row.status === "Ativo"
                        ? "success"
                        : row.status === "Pendente"
                          ? "warning"
                          : "error"
                    }
                  >
                    {row.status}
                  </Badge>
                ),
              },
              { key: "lastCheckIn", header: "Último Check-in" },
              {
                key: "actions",
                header: "Ações",
                render: (row) => (
                  <Button
                    variant="ghost"
                    size="sm"
                    iconLeft="Eye"
                    onClick={() => onSelectCadet(row)}
                  >
                    Ver
                  </Button>
                ),
              },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}

/* ============================================
   2. Design Tokens View (42 Brand System Catalog)
   ============================================ */
function DesignTokensView() {
  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden border border-[#3E1C7E] bg-[#1B0B3F] p-5 text-white shadow-xl sm:p-8">
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <h1 className="flex items-center text-2xl font-black tracking-tight text-white uppercase sm:text-3xl">
          <span className="mr-1 text-[#14E8C4]">_</span>CENTRAL DE DESIGN TOKENS 42
        </h1>
        <p className="mt-2 text-sm text-[#E2D9F3]">
          Especificação dos tokens visuais, paleta de cores (Roxo Profundo & Turquesa), espaçamentos
          e geometria.
        </p>
      </div>

      <Grid cols={12} gap="lg">
        <Col span={12} lgSpan={6}>
          <Card elevation="sm" radius="lg">
            <CardHeader>
              <CardTitle>ESPAÇAMENTOS</CardTitle>
              <CardDescription>Escala de múltiplos base de 4px / 8px.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.entries(SPACING_TOKENS).map(([key, item]) => (
                <div
                  key={key}
                  className="bg-secondary/40 border-border flex items-center justify-between gap-3 border p-2.5"
                >
                  <span className="text-text-primary min-w-0 font-mono text-xs font-bold break-all">
                    --spacing-{key} ({item.value})
                  </span>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-text-muted text-xs">{item.px}px</span>
                    <div
                      className="h-4 bg-[#14E8C4]"
                      style={{ width: `${Math.min(item.px, 120)}px` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </Col>

        <Col span={12} lgSpan={6}>
          <Card elevation="sm" radius="lg">
            <CardHeader>
              <CardTitle>PALETA & CORTE ANGULAR</CardTitle>
              <CardDescription>
                Identidade visual da 42 Luanda com cantos vivos e recortes diagonais.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3">
              {Object.entries(RADIUS_TOKENS).map(([key, item]) => (
                <div
                  key={key}
                  className="flex flex-col items-center justify-center border border-[#14E8C4]/40 bg-[#1B0B3F] p-4 text-white"
                  style={{ borderRadius: item.value }}
                >
                  <span className="text-xs font-black text-[#14E8C4] uppercase">{key}</span>
                  <span className="text-xs text-[#E2D9F3]">{item.value}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </Col>

        <Col span={12} lgSpan={6}>
          <Card elevation="sm" radius="lg">
            <CardHeader>
              <CardTitle>ELEVAÇÃO & SOMBRAS</CardTitle>
              <CardDescription>Camadas de profundidade e contraste HSL.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {Object.entries(SHADOW_TOKENS).map(([key, item]) => (
                <div
                  key={key}
                  className={`border-border bg-surface flex items-center justify-between border p-4 ${item.value}`}
                >
                  <span className="text-text-primary text-sm font-black uppercase">
                    {item.label}
                  </span>
                  <span className="text-text-muted font-mono text-xs">--shadow-{key}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </Col>

        <Col span={12} lgSpan={6}>
          <Card elevation="sm" radius="lg">
            <CardHeader>
              <CardTitle>ESCALA TIPOGRÁFICA</CardTitle>
              <CardDescription>
                Tipografia condensada em maiúsculas com padrão _label.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.entries(TYPOGRAPHY_TOKENS)
                .slice(0, 6)
                .map(([key, item]) => (
                  <div
                    key={key}
                    className="border-border flex items-center justify-between border-b p-2.5"
                  >
                    <div>
                      <p className={`text-text-primary font-black uppercase ${item.className}`}>
                        <span className="text-[#14E8C4]">_</span>
                        {key}
                      </p>
                      <p className="text-text-muted text-xs">
                        {item.size} • {item.weight}
                      </p>
                    </div>
                    <Badge variant="outline">{item.lineHeight}</Badge>
                  </div>
                ))}
            </CardContent>
          </Card>
        </Col>
      </Grid>
    </div>
  );
}

/* ============================================
   3. Components Playground View
   ============================================ */
function ComponentsPlaygroundView({
  onOpenModal,
  onShowToast,
}: {
  onOpenModal: () => void;
  onShowToast: () => void;
}) {
  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden border border-[#3E1C7E] bg-[#1B0B3F] p-5 text-white shadow-xl sm:p-8">
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <h1 className="flex items-center text-2xl font-black tracking-tight text-white uppercase sm:text-3xl">
          <span className="mr-1 text-[#14E8C4]">_</span>BIBLIOTECA DE COMPONENTES
        </h1>
        <p className="mt-2 text-sm text-[#E2D9F3]">
          Componentes reutilizáveis com suporte a botões estilo &quot;FAZ ENTER&quot;, badges,
          modais e formulários.
        </p>
      </div>

      <Grid cols={12} gap="lg">
        <Col span={12} lgSpan={6}>
          <Card elevation="sm" radius="lg">
            <CardHeader>
              <CardTitle>BOTÕES & VARIANTES</CardTitle>
              <CardDescription>Interações com blocos sólidos e destaque turquesa.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary" size="sm">
                  Primary
                </Button>
                <Button variant="brand" size="sm">
                  Brand
                </Button>
                <Button variant="secondary" size="sm">
                  Secondary
                </Button>
                <Button variant="outline" size="sm">
                  Outline
                </Button>
                <Button variant="ghost" size="sm">
                  Ghost
                </Button>
                <Button variant="destructive" size="sm">
                  Destructive
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary" size="sm" iconLeft="Plus" cutCorner>
                  Com Corte Diagonal
                </Button>
                <Button variant="brand" size="md" iconLeft="Check">
                  FAZ ENTER
                </Button>
                <Button variant="outline" size="lg" iconRight="ArrowRight">
                  Entrar com 42
                </Button>
              </div>
            </CardContent>
          </Card>
        </Col>

        <Col span={12} lgSpan={6}>
          <Card elevation="sm" radius="lg">
            <CardHeader>
              <CardTitle>ÍCONES & BADGES</CardTitle>
              <CardDescription>Badges com padronização _label da 42 Luanda.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4 text-[#14E8C4]">
                <Icon name="Shield" size="xs" ariaLabel="Shield XS" />
                <Icon name="Shield" size="sm" ariaLabel="Shield SM" />
                <Icon name="Shield" size="md" ariaLabel="Shield MD" />
                <Icon name="Shield" size="lg" ariaLabel="Shield LG" />
                <Icon name="Shield" size="xl" ariaLabel="Shield XL" />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Badge variant="primary" icon="Sparkles">
                  Primary
                </Badge>
                <Badge variant="brand">Brand 42</Badge>
                <Badge variant="success" icon="CheckCircle">
                  Sucesso
                </Badge>
                <Badge variant="warning" icon="AlertTriangle">
                  Aviso
                </Badge>
                <Badge variant="error" icon="XCircle">
                  Erro
                </Badge>
                <Badge variant="info" icon="Info">
                  Info
                </Badge>
              </div>
            </CardContent>
          </Card>
        </Col>

        <Col span={12} lgSpan={6}>
          <Card elevation="sm" radius="lg">
            <CardHeader>
              <CardTitle>INTERAÇÕES & ANIMAÇÕES</CardTitle>
              <CardDescription>Testar diálogos modais, toasts e tooltips.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-4">
              <Button variant="brand" iconLeft="Maximize2" size="sm" onClick={onOpenModal}>
                Abrir Modal
              </Button>
              <Button variant="outline" iconLeft="Bell" size="sm" onClick={onShowToast}>
                Exibir Toast
              </Button>
              <Tooltip content="Tooltip com estilo 42 Luanda">
                <Button variant="secondary" iconLeft="HelpCircle" size="sm">
                  Hover Tooltip
                </Button>
              </Tooltip>
            </CardContent>
          </Card>
        </Col>

        <Col span={12} lgSpan={6}>
          <Card elevation="sm" radius="lg">
            <CardHeader>
              <CardTitle>CARREGAMENTO SKELETON</CardTitle>
              <CardDescription>Efeito shimmer responsivo.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-3">
                <Skeleton variant="circular" width={40} height={40} />
                <div className="flex-1 space-y-1.5">
                  <Skeleton variant="text" width="60%" />
                  <Skeleton variant="text" width="40%" />
                </div>
              </div>
              <Skeleton variant="rectangular" height={80} />
            </CardContent>
          </Card>
        </Col>
      </Grid>
    </div>
  );
}

/* ============================================
   4. Cadets Management View
   ============================================ */
function CadetsManagementView() {
  return (
    <div className="space-y-6">
      <div className="relative flex flex-col justify-between gap-4 overflow-hidden border border-[#3E1C7E] bg-[#1B0B3F] p-5 text-white shadow-xl sm:flex-row sm:items-center sm:p-8">
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <div>
          <h1 className="flex items-center text-2xl font-black tracking-tight text-white uppercase sm:text-3xl">
            <span className="mr-1 text-[#14E8C4]">_</span>GESTÃO DE CADETES
          </h1>
          <p className="mt-1 text-sm text-[#E2D9F3]">
            Visualização e administração de todos os cadetes inscritos no programa.
          </p>
        </div>
        <Button variant="brand" iconLeft="Plus" size="sm" cutCorner>
          Cadastrar Cadete
        </Button>
      </div>

      <Table<CadetRecord>
        keyExtractor={(row) => row.id}
        data={MOCK_CADETS}
        columns={[
          { key: "name", header: "Nome" },
          { key: "cadetId", header: "Matrícula" },
          { key: "campus", header: "Campus" },
          { key: "level", header: "Nível" },
          {
            key: "status",
            header: "Status",
            render: (row) => (
              <Badge variant={row.status === "Ativo" ? "success" : "warning"}>{row.status}</Badge>
            ),
          },
        ]}
      />
    </div>
  );
}

/* ============================================
   5. Events View
   ============================================ */
function EventsView() {
  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden border border-[#3E1C7E] bg-[#1B0B3F] p-5 text-white shadow-xl sm:p-8">
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <h1 className="flex items-center text-2xl font-black tracking-tight text-white uppercase sm:text-3xl">
          <span className="mr-1 text-[#14E8C4]">_</span>EVENTOS E WORKSHOPS
        </h1>
        <p className="mt-1 text-sm text-[#E2D9F3]">
          Calendário de atividades, hackathons e avaliações entre pares.
        </p>
      </div>

      <Grid cols={3} gap="md">
        <Card elevation="md" radius="lg" cutCorner accentBar>
          <CardHeader>
            <Badge variant="brand" className="w-fit">
              Hackathon
            </Badge>
            <CardTitle className="mt-2">HACKATHON 42 LUANDA</CardTitle>
            <CardDescription>Campus Luanda Central • 28 de Julho</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-text-secondary text-sm leading-relaxed">
              Maratona intensiva de 24 horas focada em desenvolvimento colaborativo de software.
            </p>
          </CardContent>
          <CardFooter>
            <span className="text-xs font-black text-[#14E8C4] uppercase">120 Inscritos</span>
            <Button variant="outline" size="sm">
              Ver Detalhes
            </Button>
          </CardFooter>
        </Card>
      </Grid>
    </div>
  );
}

/* ============================================
   6. Settings View
   ============================================ */
function SettingsView({
  isDarkMode,
  onToggleDarkMode,
}: {
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
}) {
  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden border border-[#3E1C7E] bg-[#1B0B3F] p-5 text-white shadow-xl sm:p-8">
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <h1 className="flex items-center text-2xl font-black tracking-tight text-white uppercase sm:text-3xl">
          <span className="mr-1 text-[#14E8C4]">_</span>CONFIGURAÇÕES DO SISTEMA
        </h1>
        <p className="mt-1 text-sm text-[#E2D9F3]">
          Ajustes de preferências, tema visual e personalização do painel.
        </p>
      </div>

      <Card elevation="sm" radius="lg">
        <CardHeader>
          <CardTitle>APARÊNCIA E TEMA</CardTitle>
          <CardDescription>
            Alternar entre Light Mode e Dark Mode com paleta baseada na 42 Luanda.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <p className="text-text-primary flex items-center gap-1 text-sm font-black uppercase">
              <span className="text-[#14E8C4]">_</span>Modo Escuro (Dark Mode)
            </p>
            <p className="text-text-muted mt-1 text-xs">
              Tema atual: {isDarkMode ? "Roxo Profundo (Dark Theme)" : "Tema Claro (Light Theme)"}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            iconLeft={isDarkMode ? "Sun" : "Moon"}
            onClick={onToggleDarkMode}
          >
            {isDarkMode ? "Mudar para Light Mode" : "Mudar para Dark Mode"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
