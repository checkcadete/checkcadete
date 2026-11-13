"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/common/Icon";
import Image from "next/image";
import { useI18n } from "@/shared/i18n/I18nProvider";

interface NavItem {
  id: string;
  label: string;
  icon: string;
  href: string;
}

const NAV_ITEMS: NavItem[] = [ 
  { id: "painel", label: "Painel", icon: "Home", href: "/cadet" },
  { id: "cursus", label: "Cursus", icon: "GraduationCap", href: "/cadet/cursus" },
  { id: "refeicoes", label: "Refeições", icon: "UtensilsCrossed", href: "/cadet/meals" },
  { id: "playstation", label: "PlayStation", icon: "Gamepad2", href: "/cadet/playstation" },
  { id: "mapa", label: "Cluster Map", icon: "MapPin", href: "/cadet/location" },
  { id: "helpdesk", label: "Helpdesk", icon: "LifeBuoy", href: "/cadet/helpdesk" },
  // { id: "mensagens", label: "Mensagens", icon: "MessageSquare", href: "/cadet/messages" },
  { id: "eventos", label: "Eventos", icon: "Calendar", href: "/cadet/events" },
  { id: "colegas", label: "Colegas", icon: "Users", href: "/cadet/peers" },
  { id: "qrcode", label: "Cartão QR", icon: "QrCode", href: "/cadet/qrcode" },
  { id: "comousar", label: "Como Usar", icon: "BookOpen", href: "/cadet/como-usar" },
  { id: "desenvolvedores", label: "Desenvolvedores", icon: "CodeXml", href: "/cadet/desenvolvedores" },
];

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export default function Sidebar({ mobileOpen = false, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const { t } = useI18n();

  const content = (
    <aside className="fixed top-0 bottom-0 left-0 z-50 flex w-64 flex-col border-r border-lavender/30 bg-surface shadow-[4px_0_24px_rgba(185,174,240,0.15)] lg:static lg:z-auto lg:h-full">
      
      {/* 42 Luanda stripe */}
      <div className="bg-42-stripe h-1.5 w-full lg:hidden" />
      
      {/* Logo on mobile sidebar */}
      <div className="flex h-16 items-center px-6 mt-2 mb-4 lg:hidden">
        <Image src="/CheckCadete-logotipo-short.png" alt="42 Luanda" width={150} height={150} className="w-40 h-auto object-contain" />
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1.5 overflow-y-auto px-4 py-2">
        <div className="flex items-center px-2 py-2 mb-2 text-[10px] font-black tracking-[0.2em] text-gray uppercase">
          {t("Menu Cadete")}
        </div>
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href ||
            (pathname.startsWith(item.href) && item.href !== "/cadet");
          return (
            <Link
              key={item.id}
              href={item.href}
              onClick={onCloseMobile}
              className={`group flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-xs font-black tracking-wider uppercase transition-all duration-300 clip-42-corner-sm ${
                isActive
                  ? "bg-purple text-white shadow-md"
                  : "text-gray hover:bg-lavender hover:text-purple-deep"
              }`}
            >
              <Icon
                name={item.icon}
                size="md"
                className={`transition-colors ${isActive ? "text-turquoise" : "text-gray group-hover:text-purple"}`}
              />
              <span>{t(item.label)}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-lavender/30">
        <Link
          href="/"
          onClick={onCloseMobile}
          className="group flex w-full items-center justify-center gap-2 text-xs font-black text-gray uppercase hover:bg-lavender/50 hover:text-purple transition-all px-4 py-3 clip-42-corner-sm"
        >
          <Icon name="LogOut" size="sm" className="text-gray group-hover:text-purple" />
          <span>{t("Sair da Conta")}</span>
        </Link>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop */}
      <div className="hidden lg:block h-full shrink-0">{content}</div>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-purple-deep/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative z-50 flex-1 max-w-[16rem] transition-transform duration-300">
            {content}
          </div>
        </div>
      )}
    </>
  );
}