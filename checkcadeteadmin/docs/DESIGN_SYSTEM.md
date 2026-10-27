# Design System Specification - Check Cadete Admin

Este documento é a especificação máster da arquitetura do **Design System (v2.0)** do Check Cadete Admin, detalhando o alinhamento com as Issues **ISSUE-004 a ISSUE-013**.

---

## 🏛️ Arquitetura de Arquivos de Estilo e Tokens

A estrutura do sistema visual é modular e desacoplada em arquivos CSS universais e definições TypeScript exportáveis:

```
src/
├── assets/styles/
│   ├── colors.css        # Paleta HSL e tokens semânticos Light/Dark
│   ├── tokens.css        # Variáveis CSS universais (Spacing, Radius, Sombras, Z-Index)
│   ├── typography.css    # Classes e propriedades da Escala Tipográfica
│   ├── grid.css          # Grid 12 colunas, containers fluidos/fixos e padrões de layout
│   ├── motion.css        # Animações, transições, micro-interações e reduced-motion
│   └── globals.css       # Resets globais e integração @theme inline com Tailwind v4
└── lib/tokens/
    ├── spacing.ts        # Módulo TypeScript de Espaçamentos (ISSUE-004)
    ├── radius.ts         # Módulo TypeScript de Border Radius (ISSUE-005)
    ├── shadows.ts        # Módulo TypeScript de Sombras/Elevação (ISSUE-006)
    ├── typography.ts     # Módulo TypeScript da Escala Tipográfica (ISSUE-010)
    ├── breakpoints.ts    # Módulo TypeScript de Breakpoints (ISSUE-009)
    ├── motion.ts         # Módulo TypeScript de Motion (ISSUE-012)
    ├── grid.ts           # Módulo TypeScript de Grid (ISSUE-008)
    └── index.ts          # Centralizador de Design Tokens (ISSUE-007)
```

---

## 🎯 Resumo de Implementação por Issue

### ISSUE-004 — Sistema de Espaçamentos (Spacing System)

- **Objetivo**: Criar uma escala padronizada baseada em múltiplos de **4px / 8px**.
- **Regra**: Todos os componentes utilizam unicamente os tokens padronizados.
- **Implementação**: Tokens CSS `--spacing-3xs` a `--spacing-4xl` e TypeScript `SPACING_TOKENS`.

### ISSUE-005 — Sistema de Border Radius

- **Objetivo**: Eliminar valores arbitrários de `border-radius`.
- **Tokens**: `Small` (4px), `Medium` (8px), `Large` (12px), `Extra Large` (16px) e `Full` (9999px).
- **Implementação**: Tokens CSS `--radius-sm` a `--radius-full` e utilitários dinâmicos por componente em `radius.ts`.

### ISSUE-006 — Sistema de Sombras (Elevation)

- **Objetivo**: Criar níveis de profundidade consistentes sem sombras fora do padrão.
- **Níveis**: `Shadow XS`, `Shadow SM`, `Shadow MD`, `Shadow LG`, `Shadow XL`.
- **Implementação**: Tokens CSS `--shadow-xs` a `--shadow-xl` com suporte dinâmico a temas claro e escuro.

### ISSUE-007 — Design Tokens

- **Objetivo**: Centralizar todos os valores visuais reutilizáveis.
- **Escopo**: Colors, Typography, Radius, Spacing, Shadows, Opacity, Border Width, Animation, Z-index, Sizes, Duration, Breakpoints.
- **Implementação**: Centralizados em `src/lib/tokens/index.ts` e exportados via `@theme inline` no Tailwind CSS v4.

### ISSUE-008 — Sistema de Grid

- **Objetivo**: Estrutura de layout de 12 colunas para toda a aplicação.
- **Escopo**: Layout Fluido e Layout Fixo, Gutters responsivos e padrões para Dashboard, Formulários, Tabelas e Modais.

### ISSUE-009 — Breakpoints Responsivos

- **Breakpoints**: Mobile (320px), Mobile Large (480px/640px), Tablet (768px), Laptop (1024px), Desktop (1280px), Desktop Large (1440px) e Ultra Wide (1920px).

### ISSUE-010 — Escala Tipográfica

- **Objetivo**: Relacionar tamanho, peso, altura de linha e espaçamento de letras.
- **Níveis**: Display (LG, MD, SM), Headings (H1-H4), Subtitles (LG, MD), Body (LG, MD, SM), Labels (LG, MD, SM), Captions (LG, SM) e Overline.

### ISSUE-011 — Sistema de Ícones

- **Biblioteca**: `lucide-react`.
- **Componente**: `<Icon name="..." size="md" strokeWidth={2} ariaLabel="..." />` em `src/components/ui/Icon.tsx`.

### ISSUE-012 — Motion Guidelines

- **Objetivo**: Animações suaves de alta performance sem comprometer acessibilidade.
- **Duracoes**: 150ms, 200ms, 300ms, 500ms.
- **Acessibilidade**: Prefers-reduced-motion respeitado em CSS.

### ISSUE-013 — Responsividade e Adaptive Design

- **Estratégia**: Mobile-First em toda a interface.
- **Comportamentos**: Reorganização de colunas, conversão de tabelas em cards responsivos em mobile e menu colapsável/drawer.
