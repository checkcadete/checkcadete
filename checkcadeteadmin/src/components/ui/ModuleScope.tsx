"use client";

import React, { createContext, useContext } from "react";

/**
 * Rotas que correm com palete própria, mapeadas para a classe que a activa
 * (ver `.module-eventos` e `.module-42ping` em
 * `src/assets/styles/colors.css`). As duas paletes saem da mesma parede
 * arcade do átrio — uma fica com o lado quente, outra com o frio. Sem entrada
 * aqui, a rota usa a palete roxo/turquesa por omissão do backoffice.
 */
const MODULE_SCOPES: Record<string, string> = {
  "/backoffice/playstation": "module-playstation",
};

/** Classe de escopo da rota, ou "" para a palete por omissão. */
export function moduleScopeForPath(pathname: string): string {
  const match = Object.keys(MODULE_SCOPES).find(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
  return match ? MODULE_SCOPES[match] : "";
}

const ModuleScopeContext = createContext("");

/**
 * Publica a classe de escopo em contexto. Aplicada no topo do layout, onde a
 * classe também entra no DOM: o conteúdo que sai por portal (modais,
 * dropdowns) fica pendurado no `<body>`, fora do alcance das variáveis, e
 * precisa de a reaplicar na raiz do seu próprio portal — ver
 * `useModuleScope`.
 */
export function ModuleScopeProvider({
  scope,
  children,
}: {
  scope: string;
  children: React.ReactNode;
}) {
  return <ModuleScopeContext.Provider value={scope}>{children}</ModuleScopeContext.Provider>;
}

/**
 * Classe de escopo do módulo envolvente, para aplicar na raiz de um portal.
 * O contexto atravessa portais (só o DOM é que muda de sítio), por isso isto
 * funciona a partir de dentro de um `createPortal`.
 */
export function useModuleScope(): string {
  return useContext(ModuleScopeContext);
}
