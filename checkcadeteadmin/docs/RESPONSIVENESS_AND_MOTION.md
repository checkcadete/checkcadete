# Guidelines de Responsividade & Motion - Check Cadete Admin

Esta documentação detalha as regras de **Sistema de Grid (ISSUE-008)**, **Breakpoints Responsivos (ISSUE-009)**, **Motion Guidelines (ISSUE-012)** e **Adaptive Design (ISSUE-013)**.

---

## 📐 ISSUE-008: Sistema de Grid

O layout utiliza uma estrutura de **12 colunas** adaptável:

### Regras de Container

- `.container-fixed`: Largura máxima por breakpoint (`sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`, `2xl: 1400px`, `ultrawide: 1920px`).
- `.container-fluid`: Ocupa 100% da largura horizontal com padding responsivo nas laterais.

### Gutters e Margens por Dispositivo

- **Mobile**: Margem `16px` (`1rem`), Gutter `12px` (`0.75rem`).
- **Tablet**: Margem `24px` (`1.5rem`), Gutter `16px` (`1rem`).
- **Desktop**: Margem `32px` (`2rem`), Gutter `24px` (`1.5rem`).
- **Ultrawide**: Margem `48px` (`3rem`), Gutter `32px` (`2rem`).

---

## 📱 ISSUE-009 & ISSUE-013: Breakpoints e Adaptive Design

Estratégia **Mobile-First**:

```
Mobile (< 640px) ──> Tablet (768px) ──> Laptop (1024px) ──> Desktop (1280px+)
```

### Comportamento Adaptativo dos Componentes

1. **Sidebar / Navegação**:
   - Dispositivos Móveis e Tablets (`< 1024px`): Gaveta oculta acionada por menu hambúrguer com fundo escurecido (overlay).
   - Desktop (`>= 1024px`): Painel fixo de 264px de largura com navegação persistente.
2. **Tabelas de Dados**:
   - Dispositivos Móveis (`< 768px`): Cartões responsivos individuais com pares chave-valor.
   - Tablet / Desktop (`>= 768px`): Tabela com cabeçalho fixo e ordenação.
3. **Modais e Formulários**:
   - Dispositivos Móveis (`< 640px`): Ocupa quase toda a tela (bottom-sheet) com botões empilhados.
   - Desktop (`>= 640px`): Caixa de diálogo centralizada com botões alinhados à direita.

---

## 🎬 ISSUE-012: Motion Guidelines

### Escala de Durações

- **Fast (`150ms`)**: Hover, active, focus, tooltips, dropdowns.
- **Normal (`200ms`)**: Transição de cores, menus colapsáveis.
- **Slow (`300ms`)**: Modais, toasts, gavetas laterais (drawers).
- **Ultra-slow (`500ms`)**: Transições de página completas.

### Curvas de Aceleração (Easing Functions)

- **Ease Default**: `cubic-bezier(0.4, 0, 0.2, 1)`
- **Ease Out**: `cubic-bezier(0, 0, 0.2, 1)` (Usado na maioria das entradas)
- **Ease Spring**: `cubic-bezier(0.175, 0.885, 0.32, 1.275)` (Usado para toasters e modais com efeito dinâmico)

### Prefers Reduced Motion

Quando o utilizador ativa a opção de acessibilidade de movimento reduzido no seu sistema operacional, a seguinte regra CSS força o cancelamento de animações espaciais:

```css
@media (prefers-reduced-motion: reduce) {
  *,
  ::before,
  ::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```
