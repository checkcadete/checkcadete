# Especificação Técnica de Design Tokens - Check Cadete Admin

Esta documentação fornece a referência completa de todos os **Design Tokens** definidos nas Issues **ISSUE-004, ISSUE-005, ISSUE-006, ISSUE-007 e ISSUE-010**.

---

## ISSUE-004 — Sistema de Espaçamentos

Baseado em uma grelha modular de **4px / 8px**.

### Tabela de Tokens de Espaçamento

| Token | Variável CSS    | Rem        | Pixels | Uso Recomendado                      |
| ----- | --------------- | ---------- | ------ | ------------------------------------ |
| `3xs` | `--spacing-3xs` | `0.125rem` | 2px    | Distâncias microscópicas             |
| `2xs` | `--spacing-2xs` | `0.25rem`  | 4px    | Padding interno de badges pequenas   |
| `xs`  | `--spacing-xs`  | `0.5rem`   | 8px    | Gap entre ícones e texto             |
| `sm`  | `--spacing-sm`  | `0.75rem`  | 12px   | Padding em inputs e botões compactos |
| `md`  | `--spacing-md`  | `1rem`     | 16px   | Padding padrão de componentes        |
| `lg`  | `--spacing-lg`  | `1.5rem`   | 24px   | Padding interno em cards e modais    |
| `xl`  | `--spacing-xl`  | `2rem`     | 32px   | Espaçamento entre containers         |
| `2xl` | `--spacing-2xl` | `3rem`     | 48px   | Espaçamento vertical entre seções    |
| `3xl` | `--spacing-3xl` | `4rem`     | 64px   | Separação de blocos principais       |
| `4xl` | `--spacing-4xl` | `6rem`     | 96px   | Hero banners                         |

---

## ISSUE-005 — Sistema de Border Radius

| Token  | Variável CSS    | Valor            | Aplicação em Componentes            |
| ------ | --------------- | ---------------- | ----------------------------------- |
| `none` | `--radius-none` | `0px`            | Cantos retos                        |
| `sm`   | `--radius-sm`   | `0.25rem` (4px)  | Badges retangulares, tooltips, tags |
| `md`   | `--radius-md`   | `0.5rem` (8px)   | Botões, inputs, dropdowns, selects  |
| `lg`   | `--radius-lg`   | `0.75rem` (12px) | Cards, popovers, painéis            |
| `xl`   | `--radius-xl`   | `1rem` (16px)    | Modais, dialogs, drawers            |
| `2xl`  | `--radius-2xl`  | `1.5rem` (24px)  | Banners destacados                  |
| `full` | `--radius-full` | `9999px`         | Avatares, pills, badges circulares  |

---

## ISSUE-006 — Sistema de Sombras (Elevation)

| Token  | Variável CSS    | Valor                                     | Aplicação                           |
| ------ | --------------- | ----------------------------------------- | ----------------------------------- |
| `none` | `--shadow-none` | `none`                                    | Elementos planos                    |
| `xs`   | `--shadow-xs`   | `0 1px 2px 0 rgba(0, 0, 0, 0.05)`         | Botões secundários                  |
| `sm`   | `--shadow-sm`   | `0 2px 4px -1px rgba(0, 0, 0, 0.06)...`   | Cards padrão                        |
| `md`   | `--shadow-md`   | `0 4px 12px -2px rgba(0, 0, 0, 0.08)...`  | Hover em cards, dropdowns, tooltips |
| `lg`   | `--shadow-lg`   | `0 12px 24px -4px rgba(0, 0, 0, 0.12)...` | Sidebar, gavetas laterais           |
| `xl`   | `--shadow-xl`   | `0 24px 48px -12px rgba(0, 0, 0, 0.25)`   | Modais e dialogs sobrepostos        |

---

## ISSUE-007 — Centralização de Design Tokens

Exportados no módulo `src/lib/tokens/index.ts`:

```typescript
import { DESIGN_TOKENS } from "@/lib/tokens";

// Exemplo de consumo programático:
const cardRadius = DESIGN_TOKENS.componentRadius.card; // 'var(--radius-card)'
const primarySpacing = DESIGN_TOKENS.spacing.md.value; // '1rem'
```

### Z-Index Tokens

- `--z-hide`: `-1`
- `--z-base`: `0`
- `--z-dropdown`: `1000`
- `--z-sticky`: `1100`
- `--z-fixed`: `1200`
- `--z-drawer`: `1250`
- `--z-modal-backdrop`: `1300`
- `--z-modal`: `1400`
- `--z-tooltip`: `1600`
- `--z-toast`: `1700`

---

## ISSUE-010 — Escala Tipográfica

| Nível       | Classe CSS          | Tamanho            | Peso           | Line Height | Tracking          |
| ----------- | ------------------- | ------------------ | -------------- | ----------- | ----------------- |
| Display LG  | `.text-display-lg`  | `4rem` (64px)      | Bold (700)     | `1` (Tight) | `-0.05em`         |
| Display MD  | `.text-display-md`  | `3rem` (48px)      | Bold (700)     | `1.25`      | `-0.025em`        |
| Display SM  | `.text-display-sm`  | `2.25rem` (36px)   | Bold (700)     | `1.25`      | `-0.025em`        |
| Heading H1  | `.text-heading-h1`  | `2rem` (32px)      | Bold (700)     | `1.25`      | `-0.025em`        |
| Heading H2  | `.text-heading-h2`  | `1.5rem` (24px)    | Semibold (600) | `1.375`     | `-0.025em`        |
| Heading H3  | `.text-heading-h3`  | `1.25rem` (20px)   | Semibold (600) | `1.375`     | `0em`             |
| Heading H4  | `.text-heading-h4`  | `1.125rem` (18px)  | Semibold (600) | `1.5`       | `0em`             |
| Subtitle LG | `.text-subtitle-lg` | `1.125rem` (18px)  | Medium (500)   | `1.625`     | `0em`             |
| Subtitle MD | `.text-subtitle-md` | `1rem` (16px)      | Medium (500)   | `1.625`     | `0em`             |
| Body LG     | `.text-body-lg`     | `1.125rem` (18px)  | Regular (400)  | `1.625`     | `0em`             |
| Body MD     | `.text-body-md`     | `1rem` (16px)      | Regular (400)  | `1.5`       | `0em`             |
| Body SM     | `.text-body-sm`     | `0.875rem` (14px)  | Regular (400)  | `1.5`       | `0em`             |
| Label LG    | `.text-label-lg`    | `0.875rem` (14px)  | Semibold (600) | `1.25`      | `0.025em`         |
| Label MD    | `.text-label-md`    | `0.75rem` (12px)   | Semibold (600) | `1.25`      | `0.025em`         |
| Overline    | `.text-overline`    | `0.6875rem` (11px) | Bold (700)     | `1.25`      | `0.1em uppercase` |
