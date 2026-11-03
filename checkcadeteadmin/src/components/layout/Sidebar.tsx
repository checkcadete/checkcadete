"use client";

import React from "react";
import { Icon } from "../ui/Icon";
import { Badge } from "../ui/Badge";

import type { PermissionArea } from "@/lib/auth/types";

export interface NavItem {
  id: string;
  label: string;
  icon: string;
  badge?: string;
  active?: boolean;
  href: string;
  /** Cor própria do item, da palete arcade do átrio (ver NAV_ITEMS). */
  color: string;
  area?: PermissionArea;
  superAdminOnly?: boolean;
}

export interface SidebarProps {
  navItems: NavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * 42 Luanda Adaptive Sidebar Component
 * - Signature diagonal stripe accent banner on top
 * - Deep purple `#1B0B3F` container, cada item com a sua cor da parede arcade
 * - `_label` uppercase navigation titles
 *
 * As cores vêm de `NAV_ITEMS` e não de classes Tailwind porque são um valor
 * por item, decidido nos dados — o Tailwind só gera as classes que consegue
 * ver escritas no código, por isso aqui vão em `style`.
 */
export function Sidebar({ navItems, onSelect, isOpenMobile, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          className="animate-fade-in fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex w-64 flex-col border-r border-[#3E1C7E] bg-brand-purple text-white shadow-2xl transition-transform duration-300 ease-in-out lg:sticky lg:z-auto lg:h-screen lg:shrink-0 lg:translate-x-0 ${
          isOpenMobile ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Faixa tracejada diagonal no topo — assinatura 42 Luanda */}
        <div className="bg-42-stripe h-1.5 w-full" />

        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-[#3E1C7E]/80 bg-[#13072E] px-3">
          <div className="flex min-w-0 items-center gap-2">
            <div
              className="flex h-7 w-7 shrink-0 items-center justify-center p-1 shadow-md"
              style={{ background: "linear-gradient(135deg, #5B21C4 0%, #14E8C4 100%)" }}
            >
              <Icon name="ShieldCheck" size="xs" className="text-white" ariaLabel="Logo" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-[12px] leading-tight font-black tracking-tight text-white uppercase">
                <span className="text-brand-turquoise">_</span>CHECKCADETE
              </div>
              <div className="truncate text-[9px] leading-tight font-bold tracking-wide text-brand-turquoise uppercase">
                42 Luanda Admin
              </div>
            </div>
          </div>
          <button
            onClick={onCloseMobile}
            className="shrink-0 cursor-pointer p-1 text-white/70 hover:text-white lg:hidden"
          >
            <Icon name="X" size="sm" />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto p-4">
          <div className="flex items-center px-3 py-2 text-[11px] font-extrabold tracking-[0.2em] text-[#9186B3] uppercase">
            <span className="mr-1 text-brand-turquoise">_</span>MENU PRINCIPAL
          </div>
          {navItems.map((item) => {
            const isActive =
              pathname === item.href ||
              (pathname.startsWith(item.href) && item.href !== "/backoffice");
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => {
                  if (onSelect && !isActive) onSelect(item.id);
                  onCloseMobile();
                }}
                className={`relative flex w-full cursor-pointer items-center justify-between border-l-4 px-4 py-3 text-xs font-black tracking-wider uppercase transition-all duration-200 ${
                  isActive ? "shadow-md" : "text-white/80 hover:text-white"
                }`}
                style={{
                  // Activo: a cor toma conta da linha. Inactivo: a barra fica
                  // transparente para o texto não dançar ao mudar de item, e a
                  // cor vive no ícone e no "_" — é o que faz o menu parecer a
                  // parede de pixéis mesmo sem nada seleccionado.
                  borderLeftColor: isActive ? item.color : "transparent",
                  backgroundColor: isActive
                    ? `color-mix(in srgb, ${item.color} 22%, transparent)`
                    : undefined,
                  color: isActive ? item.color : undefined,
                }}
                onMouseEnter={(e) => {
                  if (isActive) return;
                  e.currentTarget.style.borderLeftColor = `color-mix(in srgb, ${item.color} 55%, transparent)`;
                  e.currentTarget.style.backgroundColor = `color-mix(in srgb, ${item.color} 12%, transparent)`;
                }}
                onMouseLeave={(e) => {
                  if (isActive) return;
                  e.currentTarget.style.borderLeftColor = "transparent";
                  e.currentTarget.style.backgroundColor = "";
                }}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    name={item.icon}
                    size="md"
                    style={{ color: item.color }}
                    className={isActive ? undefined : "opacity-80"}
                  />
                  <span>
                    <span className="opacity-80" style={{ color: item.color }}>
                      _
                    </span>
                    {item.label}
                  </span>
                </div>
                {item.badge && (
                  <Badge variant={isActive ? "primary" : "secondary"} size="sm" showPrefix={false}>
                    {item.badge}
                  </Badge>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Footer info */}
        <div className="border-t border-[#3E1C7E] bg-[#13072E] p-3">
          <div className="flex items-center gap-2">
            <div
              className="flex h-7 w-7 shrink-0 items-center justify-center text-[10px] font-black text-white uppercase shadow"
              style={{
                background: "linear-gradient(135deg, #5B21C4 0%, #3B1590 100%)",
                clipPath: "polygon(0 0, calc(100% - 6px) 0, 100% 6px, 100% 100%, 0 100%)",
              }}
            >
              AD
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-[12px] leading-tight font-black text-white uppercase">
                <span className="shrink-0 text-brand-turquoise">_</span>
                <span className="truncate">Administrador</span>
              </div>
              <div className="truncate text-[9px] leading-tight tracking-wide text-[#9186B3] uppercase">
                42 Network • Luanda
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
