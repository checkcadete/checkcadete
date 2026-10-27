"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/common/Icon";
import { useI18n } from "@/shared/i18n/I18nProvider";

interface TabItem {
  id: string;
  label: string;
  icon: string;
  href: string;
}

const TAB_ITEMS: TabItem[] = [
  { id: "painel", label: "Painel", icon: "Home", href: "/cadet" },
  { id: "cursus", label: "Cursus", icon: "GraduationCap", href: "/cadet/cursus" },
  { id: "qrcode", label: "QR", icon: "QrCode", href: "/cadet/qrcode" },
  { id: "refeicoes", label: "Refeições", icon: "UtensilsCrossed", href: "/cadet/meals" },
  { id: "mapa", label: "Mapa", icon: "MapPin", href: "/cadet/location" },
];

export default function MobileTabBar() {
  const pathname = usePathname();
  const { t } = useI18n();

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 lg:hidden pb-safe">
      <div className="mx-4 mb-4 flex items-center justify-between rounded-sm bg-surface/90 backdrop-blur-md p-2 shadow-[0_8px_32px_rgba(91,33,196,0.15)] border border-lavender/40">
        {TAB_ITEMS.map((item, index) => {
          const isActive =
            pathname === item.href ||
            (pathname.startsWith(item.href) && item.href !== "/cadet");

          // Destacar o botão do meio (QR Code)
          const isCenter = index === 2;

          if (isCenter) {
            return (
              <Link key={item.id} href={item.href} className="relative -top-5">
                <div className={`flex h-14 w-14 items-center justify-center rounded-full shadow-lg transition-transform active:scale-95 ${isActive ? "bg-[#14E8C4] shadow-[#14E8C4]/40" : "bg-purple shadow-purple/40"}`}>
                  <Icon
                    name={item.icon}
                    size="lg"
                    className={isActive ? "text-purple-deep" : "text-white"}
                  />
                </div>
              </Link>
            );
          }

          return (
            <Link
              key={item.id}
              href={item.href}
              className="flex flex-1 flex-col items-center justify-center gap-1 transition-colors"
            >
              <div className={`flex items-center justify-center rounded-xl p-2 transition-all duration-300 ${isActive ? "bg-purple/10" : "bg-transparent"}`}>
                <Icon
                  name={item.icon}
                  size="md"
                  className={isActive ? "text-purple" : "text-gray"}
                />
              </div>
              <span className={`text-[9px] font-black tracking-wider uppercase transition-colors ${isActive ? "text-purple" : "text-gray"}`}>
                {t(item.label)}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
