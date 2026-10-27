# Catálogo de Componentes UI - Check Cadete Admin

Esta documentação descreve todos os **componentes base** criados sob as diretrizes do **Design System v2.0**, incluindo suporte a tokens, variantes e acessibilidade.

---

## 🛠️ Lista de Componentes

### 1. `Button` (`src/components/ui/Button.tsx`)

- **Variantes**: `primary`, `secondary`, `outline`, `ghost`, `destructive`, `success`.
- **Tamanhos**: `sm` (h-8), `md` (h-10), `lg` (h-12).
- **Radius**: `--radius-button` (`0.5rem`).
- **Sombras**: `--shadow-xs` base, `--shadow-md` no hover.
- **Interações**: `.interactive-hover`, `.interactive-press`, `.focus-ring`.

### 2. `Card` (`src/components/ui/Card.tsx`)

- **Subcomponentes**: `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`.
- **Elevação**: Prop `elevation` (`none`, `xs`, `sm`, `md`, `lg`, `xl`).
- **Radius**: Prop `radius` (`sm`, `md`, `lg`, `xl`).

### 3. `Input` (`src/components/ui/Input.tsx`)

- **Recursos**: Suporte a rótulos (`label`), mensagens de erro/ajuda, ícone à esquerda (`iconLeft`) e ícone à direita (`iconRight`).
- **Radius**: `--radius-input` (`0.5rem`).
- **Focus**: Ring outline `--color-ring`.

### 4. `Modal` (`src/components/ui/Modal.tsx`)

- **Recursos**: Diálogo modal acessível com escotilha de tecla `Escape`, trava de rolagem no body, backdrop desfocado e rodapé com ações.
- **Elevation**: `--shadow-xl`.
- **Radius**: `--radius-modal` (`1rem`).
- **Adaptabilidade (ISSUE-013)**: Bottom-sheet em telas pequenas (mobile), diálogo centralizado em telas tablet/desktop.

### 5. `Icon` (`src/components/ui/Icon.tsx` - ISSUE-011)

- **Componente Base**: Invoca ícones da biblioteca `lucide-react`.
- **Escala**: `xs` (12px), `sm` (16px), `md` (20px), `lg` (24px), `xl` (32px).
- **Acessibilidade**: Atribui `aria-hidden="true"` automaticamente para ícones decorativos ou `role="img"` quando `ariaLabel` for informado.

### 6. `Badge` (`src/components/ui/Badge.tsx`)

- **Variantes**: `primary`, `secondary`, `success`, `warning`, `error`, `info`, `outline`.
- **Radius**: `--radius-badge` (`9999px` full rounded).

### 7. `Avatar` (`src/components/ui/Avatar.tsx`)

- **Tamanhos**: `xs` (24px), `sm` (32px), `md` (40px), `lg` (48px), `xl` (64px).
- **Fallback**: Exibe as iniciais caso a imagem falhe em carregar.

### 8. `Skeleton` (`src/components/ui/Skeleton.tsx` - ISSUE-012)

- **Variantes**: `text`, `circular`, `rectangular`.
- **Animação**: Efeito shimmer contínuo respeitando a preferência de movimento reduzido do utilizador.

### 9. `Toast` (`src/components/ui/Toast.tsx`)

- **Variantes**: `info`, `success`, `warning`, `error`.
- **Animação**: Entrada via `slideInRight` com curva de aceleração de mola (`ease-spring`).

### 10. `Table` (`src/components/ui/Table.tsx` - ISSUE-008 & ISSUE-013)

- **Tabela Adaptativa**: Renderiza uma tabela de dados completa e interativa em monitores desktop (`>= md`) e converte automaticamente a informação para uma lista de cartões empilhados em dispositivos móveis (`< md`).
