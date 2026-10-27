# Design System & Guidelines - Check Cadete Admin

Este documento detalha todas as diretrizes visuais, sistemas de tokens, componentes e padrões de layout implementados no **Check Cadete Admin** em cumprimento das Issues **ISSUE-004 a ISSUE-013**.

---

## ISSUE-004 — Sistema de Espaçamentos (Spacing System)

Escala padronizada de espaçamentos baseada em múltiplos de **4px / 8px**.

### Escala de Tokens

| Token         | Valor CSS  | Valor (px) | Aplicação Recomendada                               |
| ------------- | ---------- | ---------- | --------------------------------------------------- |
| `3XS`         | `0.125rem` | 2px        | Micro espaçamentos, borders finos                   |
| `2XS`         | `0.25rem`  | 4px        | Margem interna de badges, gaps mínimos              |
| `XS`          | `0.5rem`   | 8px        | Padding de botões pequenos, gap entre ícone e texto |
| `SM`          | `0.75rem`  | 12px       | Padding interno de inputs, badges e itens de lista  |
| `MD`          | `1rem`     | 16px       | Padding padrão de componentes, gap em grids         |
| `LG`          | `1.5rem`   | 24px       | Padding de cards, modais e contêineres              |
| `XL`          | `2rem`     | 32px       | Espaçamento entre blocos de conteúdo                |
| `XXL` / `2XL` | `3rem`     | 48px       | Espaçamento vertical entre seções                   |
| `3XL`         | `4rem`     | 64px       | Separação de layouts principais                     |
| `4XL`         | `6rem`     | 96px       | Banners hero e landing pages                        |

---

## ISSUE-005 — Sistema de Border Radius

Padronização de cantos arredondados sem valores arbitrários.

### Escala de Radius

| Token                          | Valor            | Elementos Aplicados                   |
| ------------------------------ | ---------------- | ------------------------------------- |
| `Small` (`sm`)                 | `0.25rem` (4px)  | Badges retangulares, tooltips, tags   |
| `Medium` (`md`)                | `0.5rem` (8px)   | Botões, inputs, selects, dropdowns    |
| `Large` (`lg`)                 | `0.75rem` (12px) | Cards, popovers, painéis              |
| `Extra Large` (`xl` / `modal`) | `1rem` (16px)    | Modais, dialogs, drawers de navegação |
| `2X Large` (`2xl`)             | `1.5rem` (24px)  | Heros, containers destacados          |
| `Full` (`full`)                | `9999px`         | Avatares, pills, badges circulares    |

---

## ISSUE-006 — Sistema de Sombras (Elevation)

Definição de níveis de profundidade visual (elevação) para hierarquia da interface.

| Nível       | Token CSS     | Uso                                           |
| ----------- | ------------- | --------------------------------------------- |
| `Flat`      | `shadow-none` | Cards simples sem elevação                    |
| `Shadow XS` | `--shadow-xs` | Botões flat, elementos interativos discretos  |
| `Shadow SM` | `--shadow-sm` | Cards padrão da interface                     |
| `Shadow MD` | `--shadow-md` | Dropdowns, popovers, tooltips, cards em hover |
| `Shadow LG` | `--shadow-lg` | Sidebar fixa, painéis elevados                |
| `Shadow XL` | `--shadow-xl` | Modais e caixas de diálogo sobrepostas        |

---

## ISSUE-007 — Design Tokens

Centralização dos valores visuais em tokens reutilizáveis integrados com Tailwind CSS v4 e TypeScript (`src/lib/tokens/index.ts`).

- **Cores**: Escalas de primária, secundária, estado (sucesso, aviso, erro, info) e texto.
- **Tipografia**: Escala modular de tamanhos, pesos e line-heights.
- **Radius & Espaçamento**: Escalas base do projeto.
- **Sombras & Opacidade**: Tokens de elevação e estados disabled/hover.
- **Z-Index**: Níveis rigorosos (`z-dropdown: 1000`, `z-sticky: 1100`, `z-modal: 1400`, `z-toast: 1700`).
- **Breakpoints**: Pontos de quebra de dispositivo.

---

## ISSUE-008 — Sistema de Grid

Estrutura de layout de 12 colunas adaptável para layout **Fluido** e **Fixo**.

- **Colunas**: 12 colunas responsivas (`.grid-12`, `.col-span-*`).
- **Gutters**: Responsive gap (`12px` mobile, `16px` tablet, `24px` desktop, `32px` ultrawide).
- **Padrões de Layout**:
  - `Dashboard`: Sidebar + Header + Grid de Conteúdo
  - `Formulários`: Grid de 1 ou 2 colunas com campos empilhados
  - `Tabelas`: Data grid adaptável
  - `Modais`: Centered dialog layout

---

## ISSUE-009 — Breakpoints Responsivos

| Breakpoint    | Chave               | Min-Width         | Dispositivo Alvo              |
| ------------- | ------------------- | ----------------- | ----------------------------- |
| Mobile        | `xs`                | `320px`           | Smartphones retrato           |
| Mobile Large  | `sm`                | `480px` / `640px` | Smartphones paisagem          |
| Tablet        | `md`                | `768px`           | Tablets e telas pequenas      |
| Laptop        | `lg`                | `1024px`          | Laptops e monitores compactos |
| Desktop       | `xl`                | `1280px`          | Desktops padrão               |
| Desktop Large | `2xl`               | `1440px`          | Monitores Widescreen          |
| Ultra Wide    | `3xl` / `ultrawide` | `1920px`          | Monitores Ultra-wide          |

---

## ISSUE-010 — Escala Tipográfica

Escala tipográfica baseada na fonte **Inter** relacionando tamanho, peso, altura de linha e espaçamento de letras.

- **Display (LG/MD/SM)**: Títulos de alto impacto (`64px`, `48px`, `36px`).
- **Headings (H1-H4)**: Hierarquia de títulos (`32px`, `24px`, `20px`, `18px`).
- **Subtitles (LG/MD)**: Subtítulos e apoios (`18px`, `16px`).
- **Body (LG/MD/SM)**: Corpo de texto legível (`18px`, `16px`, `14px`).
- **Labels (LG/MD/SM)**: Rotulagem de campos e botões (`14px`, `12px`, `11px`).
- **Captions (LG/SM)**: Textos de suporte e metadados (`12px`, `11px`).
- **Overline**: Texto em caixa alta rastreado (`11px` bold uppercase).

---

## ISSUE-011 — Sistema de Ícones

- **Biblioteca**: `lucide-react`.
- **Componente Base**: `<Icon name="..." size="md" strokeWidth={2} ariaLabel="..." />`.
- **Tamanhos Padrão**: `xs` (12px), `sm` (16px), `md` (20px), `lg` (24px), `xl` (32px).
- **Acessibilidade**: Atributos `aria-hidden="true"` automáticos para ícones decorativos ou `role="img"` com `aria-label` para ícones semânticos.

---

## ISSUE-012 — Motion Guidelines

Diretrizes de animações e micro-interações de alta performance.

- **Durações**: Fast (`150ms`), Normal (`200ms`), Slow (`300ms`), Ultra-slow (`500ms`).
- **Curvas (Easing)**: Ease Default, Ease Out, Ease Spring, Ease Bounce.
- **Padrões**:
  - `Hover`: Scale 1.02, elevation shift (`150ms ease-out`).
  - `Press`: Scale 0.97 (`100ms ease-in-out`).
  - `Focus`: Ring outline glow transition.
  - `Loading`: Skeleton shimmer loaders.
- **Acessibilidade**: `@media (prefers-reduced-motion: reduce)` desativa transformações espaciais.

---

## ISSUE-013 — Responsividade e Adaptive Design

Abordagem **Mobile-First** em toda a aplicação.

- **Navegação**: Menu Hambúrguer / Drawer em mobile -> Sidebar fixa em desktop.
- **Tabelas**: Cartões empilhados em mobile -> Tabela completa em tablet/desktop.
- **Formulários & Modais**: Fullscreen bottom-sheet em mobile -> Dialog centralizado em desktop.
