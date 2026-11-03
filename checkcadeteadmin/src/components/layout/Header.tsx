"use client";

import React from "react";
import { Icon } from "../ui/Icon";
import { Button } from "../ui/Button";
import { Tooltip } from "../ui/Tooltip";
import { Avatar } from "../ui/Avatar";
import type { User } from "@/lib/auth/types";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import Link from "next/link";

export interface HeaderProps {
  onToggleMobileSidebar: () => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  activeTitle?: string;
  user: User | null;
  onLogout: () => void;
}

function initialsOf(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("");
}

/**
 * 42 Luanda Adaptive Header Component
 */
export function Header({
  onToggleMobileSidebar,
  isDarkMode,
  onToggleDarkMode,
  activeTitle = "Dashboard",
  user,
  onLogout,
}: HeaderProps) {
  const [isProfileMenuOpen, setIsProfileMenuOpen] = React.useState(false);
  const profileMenuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const closeProfileMenu = (event: MouseEvent) => {
      if (!profileMenuRef.current?.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsProfileMenuOpen(false);
    };

    document.addEventListener("mousedown", closeProfileMenu);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeProfileMenu);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <header className="border-border bg-surface sticky top-0 z-[var(--z-sticky)] flex flex-col border-b shadow-sm">
      {/* Faixa tracejada diagonal no topo */}
      <div className="bg-42-stripe h-1 w-full" />

      <div className="flex h-16 items-center justify-between px-4 sm:px-8">
        {/* Left section */}
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggleMobileSidebar}
            className="text-text-primary !p-2 lg:hidden"
            aria-label="Abrir menu lateral"
          >
            <Icon name="Menu" size="md" />
          </Button>
          <h2 className="text-text-primary flex min-w-0 items-center text-sm font-black tracking-tight uppercase sm:text-base md:text-lg">
            <span className="mr-1 shrink-0 text-[#14E8C4]">_</span>
            <span className="truncate">{activeTitle}</span>
          </h2>
        </div>

        {/* Right section */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-4">
          {/* Theme Toggle Button */}
          <Tooltip content={isDarkMode ? "Modo Claro" : "Modo Escuro"}>
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleDarkMode}
              className="text-text-secondary !p-2 hover:text-[#14E8C4]"
              aria-label="Alternar tema"
            >
              <Icon name={isDarkMode ? "Sun" : "Moon"} size="md" />
            </Button>
          </Tooltip>

          {/* Notification Center */}
          <NotificationBell />

          <div className="bg-border mx-1 h-6 w-[1px]" />

          {/* User Profile */}
          <div className="relative" ref={profileMenuRef}>
            <button
              type="button"
              onClick={() => setIsProfileMenuOpen((isOpen) => !isOpen)}
              className="focus-ring relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full shadow-md transition-transform hover:scale-105"
              aria-label="Abrir menu de perfil"
              aria-expanded={isProfileMenuOpen}
              aria-haspopup="menu"
            >
              <Avatar
                src={user?.imageUrl ?? undefined}
                alt={user?.displayName ?? "Utilizador"}
                fallback={user ? initialsOf(user.displayName) : "U"}
                size="md"
              />
              <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-white bg-[#4ADE80]" />
            </button>

            {isProfileMenuOpen && (
              <div
                className="animate-slide-down border-border bg-surface absolute top-[calc(100%+14px)] right-0 z-[var(--z-dropdown)] w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border shadow-xl"
                role="menu"
                aria-label="Menu de perfil"
              >
                <div className="bg-[#F4FBF7] px-5 py-4 dark:bg-[#15392E]">
                  <div className="flex items-center gap-3">
                    <div className="relative shrink-0">
                      <Avatar
                        src={user?.imageUrl ?? undefined}
                        alt={user?.displayName ?? "Utilizador"}
                        fallback={user ? initialsOf(user.displayName) : "U"}
                        size="lg"
                      />
                      <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-[#F4FBF7] bg-[#4ADE80] dark:border-[#15392E]" />
                    </div>
                    <div className="min-w-0">
                      <div
                        className="text-text-primary truncate text-sm font-bold"
                        title={user?.displayName ?? "Utilizador"}
                      >
                        {user?.displayName ?? "Utilizador"}
                      </div>
                      <div
                        className="text-text-secondary truncate text-xs"
                        title={user?.email ?? ""}
                      >
                        {user?.email ?? ""}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-border space-y-1 border-t p-2">
                  <Link
                    href="/backoffice/conta/notificacoes"
                    onClick={() => setIsProfileMenuOpen(false)}
                    className="text-text-primary hover:bg-surface-muted flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs font-bold transition-colors"
                  >
                    <span className="bg-surface-muted text-text-secondary flex h-7 w-7 items-center justify-center rounded-lg">
                      <Icon name="SlidersHorizontal" size="xs" />
                    </span>
                    Definições de Notificações
                  </Link>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs font-bold text-[#EF4444] transition-colors hover:bg-[#FEF2F2] dark:hover:bg-red-950/20"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FEE2E2] dark:bg-red-950/40">
                      <Icon name="LogOut" size="xs" />
                    </span>
                    Sair da Conta
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
