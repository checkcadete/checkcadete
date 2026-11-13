"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Sidebar, NavItem } from "./Sidebar";
import { Header } from "./Header";
import { TopProgressBar } from "./TopProgressBar";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { NavigationProvider, useNavigation } from "@/lib/navigation-context";
import { ModuleScopeProvider, moduleScopeForPath } from "@/components/ui/ModuleScope";
import { NotificationUrlListener } from "@/components/notifications/NotificationUrlListener";
import { can, hasAnyPermission } from "@/lib/auth/permissions";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";

export interface DashboardLayoutProps {
  children: React.ReactNode;
}

/**
 * Cada entrada do menu tem a sua cor, tirada da parede de pixéis do átrio.
 *
 * Duas regras a respeitar ao mexer nisto:
 *   1. A gestão de eventos e o 42ping usam o acento da sua palete de módulo
 *      (ver `.module-eventos` e `.module-42ping` em colors.css), para que o
 *      item do menu e o cabeçalho da página falem a mesma cor.
 *   2. Todas as cores têm de se ler sobre o #1B0B3F da barra. O mínimo AA de
 *      4.5:1 corresponde aqui a uma luminância de 0.213 — cores mais escuras
 *      do que isso desaparecem. As abaixo vão de 5.8:1 (vermelho) a 13.5:1
 *      (lima). Cores vizinhas na lista ficam em famílias diferentes, senão o
 *      menu lê-se como um degradê em vez de blocos.
 */
const NAV_ITEMS: NavItem[] = [
  { id: "painel", label: "Painel", icon: "Home", href: "/backoffice", color: "#14E8C4" },
  {
    id: "eventos",
    label: "Eventos",
    icon: "Calendar",
    href: "/backoffice/eventos",
    color: "#1BA0DC",
    area: "EVENTS",
  },
  {
    id: "refeicoes",
    label: "Refeições",
    icon: "Coffee",
    href: "/backoffice/refeicoes",
    color: "#F4763C",
    area: "MEALS",
  },
  {
    id: "cursos",
    label: "Cursos",
    icon: "BookOpen",
    href: "/backoffice/cursos",
    color: "#FFC91C",
    area: "STUDENTS",
  },
  {
    id: "gestao-eventos",
    label: "Gestão de Eventos",
    icon: "ClipboardList",
    href: "/backoffice/gestao-eventos",
    color: "#14E8C4",
    area: "MANAGED_EVENTS",
  },
  {
    id: "42ping",
    label: "42ping",
    icon: "Globe",
    href: "/backoffice/42ping",
    color: "#14E8C4",
    area: "VISIT_FEEDBACK",
  },
  {
    id: "relatorios",
    label: "Relatórios",
    icon: "FileText",
    href: "/backoffice/relatorios",
    color: "#EDE438",
    area: "REPORTS",
  },
  // {
  //   id: "analises",
  //   label: "Análises",
  //   icon: "BarChart3",
  //   href: "/backoffice/analises",
  //   color: "#FF6FB5",
  //   area: "REPORTS",
  // },
  {
    id: "bloqueados",
    label: "Bloqueados",
    icon: "ShieldAlert",
    href: "/backoffice/bloqueados",
    color: "#FF5A4D",
    area: "STUDENTS",
  },
  {
    id: "pace",
    label: "Pace",
    icon: "Gauge",
    href: "/backoffice/pace",
    color: "#8BE04E",
    area: "PACE",
  },
  {
    id: "playstation",
    label: "PlayStation",
    icon: "Gamepad2",
    href: "/backoffice/playstation",
    color: "#2E75FF",
    area: "PLAYSTATION",
  },
  {
    id: "postos",
    label: "Postos & Helpdesk",
    icon: "Monitor",
    href: "/backoffice/postos",
    color: "#00E5FF",
    area: "WORKSTATIONS",
  },
  {
    id: "acesso",
    label: "Acesso",
    icon: "Shield",
    href: "/backoffice/acesso",
    color: "#E040FB",
    superAdminOnly: true,
  },
  {
    id: "como-usar",
    label: "Como Usar",
    icon: "HelpCircle",
    href: "/backoffice/como-usar",
    color: "#14E8C4",
  },
  {
    id: "desenvolvedores",
    label: "Desenvolvedores",
    icon: "CodeXml",
    href: "/backoffice/desenvolvedores",
    color: "#FF6FB5",
  },
];

const STORAGE_KEY = "checkcadete-theme";

/**
 * Master 42 Luanda Adaptive Admin Layout
 */
export function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <NavigationProvider>
      <DashboardLayoutInner>{children}</DashboardLayoutInner>
    </NavigationProvider>
  );
}

function DashboardLayoutInner({ children }: DashboardLayoutProps) {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  // Start as false to match server render; the inline script in layout.tsx
  // already applies the correct class to <html>, so the visual theme is correct
  // from the first paint. We sync state in useEffect below.
  const [isDarkMode, setIsDarkMode] = useState(false);

  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const { isLoading, startNavigation } = useNavigation();

  const handleLogout = () => {
    void logout().finally(() => router.push("/"));
  };

  // Sincroniza o estado com a classe que o script inline de layout.tsx já
  // aplicou ao <html>. O estado serve apenas para o ícone do cabeçalho.
  useEffect(() => {
    const hasDark = document.documentElement.classList.contains("dark");
    const frame = requestAnimationFrame(() => setIsDarkMode(hasDark));
    return () => cancelAnimationFrame(frame);
  }, []);

  // NÃO existe aqui um efeito a espelhar `isDarkMode` na classe do <html>.
  // Havia, e provocava um flash do tema claro em cada carregamento: corria na
  // montagem com o estado ainda em `false` e removia a classe `dark` que o
  // script inline tinha acabado de aplicar, só a repondo depois do rAF.
  // Quem manda na classe são duas coisas: o script inline no arranque e o
  // `toggleDarkMode` no clique.

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
      localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
      return next;
    });
  };

  // Módulos com palete própria pintam a partir daqui: a classe entra na raiz,
  // por isso o fundo, o cabeçalho e os cartões acompanham. A barra lateral usa
  // cores fixas e fica de fora — é navegação global.
  const moduleScope = moduleScopeForPath(pathname);

  const visibleNavItems = useMemo(() => {
    return NAV_ITEMS.filter((item) => {
      if (item.superAdminOnly) {
        return Boolean(user?.isSuperAdmin);
      }
      if (item.area) {
        return can(user, item.area, "VIEW");
      }
      return true;
    });
  }, [user]);

  const activeItem = NAV_ITEMS.find(
    (item) =>
      item.href === pathname || (pathname.startsWith(item.href) && item.href !== "/backoffice"),
  );

  const renderContent = () => {
    // O AuthHydrator só preenche a store depois da primeira renderização. Sem isto,
    // as verificações abaixo corriam com user=null e mostravam "Acesso Restrito" por instantes.
    if (!user) {
      return (
        <div className="flex min-h-[60vh] items-center justify-center">
          <Icon name="Loader2" size="lg" className="text-brand-turquoise animate-spin" />
        </div>
      );
    }

    if (
      !user.isSuperAdmin &&
      user.role === "STAFF" &&
      !hasAnyPermission(user) &&
      pathname !== "/backoffice/como-usar"
    ) {
      return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-500/20 bg-amber-500/10 text-amber-400 shadow-lg">
            <Icon name="ShieldAlert" size="xl" />
          </div>
          <h2 className="text-text-primary text-xl font-black tracking-wider uppercase">
            <span className="text-brand-turquoise">_</span>Sem Acesso Atribuído
          </h2>
          <p className="text-text-muted mt-2 text-sm">
            Ainda não tens acessos. Pede ao super admin.
          </p>
          <div className="mt-6 flex items-center gap-3">
            <Button
              variant="secondary"
              onClick={() => window.location.reload()}
              iconLeft="RefreshCw"
            >
              Actualizar Página
            </Button>
          </div>
        </div>
      );
    }

    if (activeItem?.superAdminOnly && !user?.isSuperAdmin) {
      return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-purple-500/20 bg-purple-500/10 text-[#E040FB] shadow-lg">
            <Icon name="Shield" size="xl" />
          </div>
          <h2 className="text-text-primary text-xl font-black tracking-wider uppercase">
            <span className="text-[#E040FB]">_</span>Acesso Exclusivo Super Admin
          </h2>
          <p className="text-text-muted mt-2 max-w-md text-sm">
            Esta funcionalidade é exclusiva para super administradores do sistema.
          </p>
        </div>
      );
    }

    if (activeItem?.area && !can(user, activeItem.area, "VIEW")) {
      return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-red-500/20 bg-red-500/10 text-red-400 shadow-lg">
            <Icon name="ShieldBan" size="xl" />
          </div>
          <h2 className="text-text-primary text-xl font-black tracking-wider uppercase">
            <span className="text-[#FF5A4D]">_</span>Acesso Restrito
          </h2>
          <p className="text-text-muted mt-2 max-w-md text-sm">
            Não tens permissão para aceder a esta área. Pede acesso ao super admin.
          </p>
        </div>
      );
    }

    return children;
  };

  return (
    <ModuleScopeProvider scope={moduleScope}>
      <div
        className={`${moduleScope} pattern-dashboard bg-background text-text-primary relative min-h-screen overflow-x-clip`}
      >
        <TopProgressBar isLoading={isLoading} />
        <NotificationUrlListener />

        {/* Subtil radial dot grid overlay for 42 tech aesthetic */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />

        <Sidebar
          navItems={visibleNavItems}
          onSelect={() => startNavigation()}
          activeId={activeItem?.id || "painel"}
          isOpenMobile={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        <div className="pattern-dashboard-main relative z-10">
          <Header
            onToggleMobileSidebar={() => setIsMobileSidebarOpen(true)}
            isDarkMode={isDarkMode}
            onToggleDarkMode={toggleDarkMode}
            activeTitle={activeItem?.label || "Painel"}
            user={user}
            onLogout={handleLogout}
          />

          <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">{renderContent()}</main>
        </div>
      </div>
    </ModuleScopeProvider>
  );
}
