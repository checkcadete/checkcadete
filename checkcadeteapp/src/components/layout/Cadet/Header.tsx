"use client";

import { useState } from "react";
import Image from "next/image";
import { Icon } from "@/components/common/Icon";
import { useAuth } from "@/shared/hooks/useAuth";
import { PreferenceToggles } from "@/components/common/PreferenceToggles";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { resolveAvatarUrl } from "@/shared/utils/avatar.utils";

interface HeaderProps {
  onToggleMobileSidebar?: () => void;
}

export default function Header({ onToggleMobileSidebar }: HeaderProps) {
  const { user } = useAuth();
  const { t } = useI18n();

  const profile = {
    avatar: resolveAvatarUrl(user?.imageUrl),
    login: user?.login || "cadet",
    displayName: user?.displayName || user?.firstName || "Cadet",
    role: user?.role || "STUDENT",
    campus: "42 Luanda",
  };

  // O CDN da Intra pode recusar o pedido (403); nesse caso mostramos a inicial.
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  const showAvatar = !!profile.avatar && profile.avatar !== failedAvatar;

  return (
    <header className="border-b border-lavender/30 bg-surface sticky top-0 z-30 flex flex-col shadow-sm">
      {/* Faixa tracejada diagonal no topo */}
      <div className="bg-42-stripe h-1 w-full" />

      <div className="flex h-14 items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left: Mobile menu + title */}
        <div className="flex items-center gap-3">
          {onToggleMobileSidebar && (
            <button
              onClick={onToggleMobileSidebar}
              className="p-2 text-ink hover:text-[#14E8C4] lg:hidden transition-colors"
              aria-label={t("Abrir menu lateral")}
            >
              <Icon name="Menu" size="md" />
            </button>
          )}

          {/* Logo on mobile (hidden on desktop since sidebar shows it) */}
          <div className="flex items-center gap-2 lg:hidden">
            <Image
              src="/CheckCadete-logotipo-short.png"
              alt="42 Luanda"
              width={248}
              height={248}
              className="w-20 h-7 object-contain"
            />
          </div>

          {/* Simple Logo Area */}
          <div className="hidden lg:flex lg:h-16 lg:items-center ">
            <Image src="/CheckCadete-logotipo.png" alt="42 Luanda" width={150} height={150} className="w-50 h-30 object-contain" />
          </div>
        </div>

        {/* Right: status, tema, idioma, perfil */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden md:flex items-center gap-2 border border-lavender/30 bg-lavender/5 px-3 py-1.5">
            <Icon name="Award" size="sm" className="text-[#14E8C4]" />
            <span className="text-xs font-black text-ink uppercase">{profile.campus}</span>
            <span className="text-gray/40 text-xs">|</span>
            <span className="font-mono text-xs font-bold text-[#14E8C4] uppercase">
              {profile.role}
            </span>
          </div>

          <PreferenceToggles />

          {/* Notifications */}
          <NotificationBell />

          <div className="mx-1 h-6 w-px bg-lavender/30" />

          {/* User Profile */}
          <div className="flex cursor-pointer items-center gap-2">
            {showAvatar ? (
              <img
                src={profile.avatar!}
                alt={profile.displayName}
                onError={() => setFailedAvatar(profile.avatar)}
                className="w-8 h-8 rounded-full object-cover border-2 border-[#5B21C4] shadow-sm"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#5B21C4] bg-[#14E8C4]/10 text-[10px] font-black text-ink">
                {profile.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="hidden sm:flex flex-col">
              <span className="text-xs font-black tracking-wider text-ink uppercase flex items-center gap-0.5">
                <span className="text-[#14E8C4]">_</span>{profile.login}
              </span>
              <span className="text-[10px] font-bold tracking-widest text-gray uppercase">
                {profile.campus}
              </span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}