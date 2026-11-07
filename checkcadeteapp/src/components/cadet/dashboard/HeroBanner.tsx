"use client";

import React from "react";
import Link from "next/link";
import { Icon } from "@/components/common/Icon";
import { useAuth } from "@/shared/hooks/useAuth";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { resolveAvatarUrl } from "@/shared/utils/avatar.utils";

export const HeroBanner: React.FC = () => {
  const { user, loading } = useAuth();
  const { t } = useI18n();

  const profile = {
    avatar: resolveAvatarUrl(user?.imageUrl),
    displayname: user?.displayName || user?.firstName || (loading ? t("A carregar...") : "Cadet"),
    login: user?.login || "cadet",
    role: user?.role || "STUDENT",
    campus_name: "42 Luanda",
  };

  // O CDN da Intra pode recusar o pedido (403); nesse caso mostramos a inicial.
  const [failedAvatar, setFailedAvatar] = React.useState<string | null>(null);
  const showAvatar = !!profile.avatar && profile.avatar !== failedAvatar;

  return (
    <div className="relative overflow-hidden bg-purple p-6 sm:p-10 text-white shadow-xl lg:rounded-sm clip-42-corner-lg lg:clip-none">
      <div className="chevron-track" aria-hidden="true" style={{ opacity: 0.5, fontSize: "4rem", top: "30%" }}>
        <span>›</span><span>›</span><span>›</span><span>›</span><span>›</span><span>›</span>
      </div>
      <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
      <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-turquoise" />
      <div
        className="pointer-events-none absolute inset-0 opacity-50"
        style={{
          background:
            "linear-gradient(115deg, transparent 40%, var(--color-purple-dark) 40%, var(--color-purple-dark) 60%, transparent 60%)",
        }}
      />

      <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4 sm:gap-5">
          <div className="relative shrink-0">
            {showAvatar ? (
              <img
                src={profile.avatar!}
                alt={profile.displayname}
                onError={() => setFailedAvatar(profile.avatar)}
                className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 object-cover border-2 border-turquoise shadow-lg rounded-sm"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-sm border-2 border-turquoise bg-white/10 text-lg font-black text-white sm:h-20 sm:w-20 md:h-24 md:w-24">
                {profile.displayname.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="absolute -bottom-2 -right-2 bg-turquoise text-purple-deep font-black text-[10px] sm:text-xs px-2 py-1 uppercase rounded">
              {profile.role === "STUDENT" ? "Cadet" : profile.role}
            </span>
          </div>
          <div className="flex min-w-0 flex-col justify-center">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] sm:text-xs font-extrabold tracking-[0.2em] text-turquoise uppercase">
                42 Luanda Campus
              </span>
            </div>
            <h1 className="break-words text-xl sm:text-3xl md:text-4xl font-heading font-black tracking-tight text-white uppercase mt-1">
              <span className="text-turquoise">_</span>
              {profile.displayname}
            </h1>
            <p className="break-all font-mono text-[10px] sm:text-xs md:text-sm text-lavender mt-1 sm:mt-2">
              @{profile.login} <span className="hidden sm:inline">• {profile.campus_name}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full lg:w-auto">
          <Link
            href="/cadet/qrcode"
            className="flex-1 sm:flex-initial bg-turquoise text-purple-deep hover:bg-teal transition-colors font-black text-xs flex justify-center items-center gap-2 shadow-lg px-4 py-3 rounded-sm uppercase tracking-wide"
          >
            <Icon name="QrCode" size="sm" />
            <span>{t("QR CODE")}</span>
          </Link>
          <Link
            href="/cadet/como-usar"
            className="flex-1 sm:flex-initial bg-white/10 hover:bg-white/20 text-white transition-colors font-black text-xs flex justify-center items-center gap-2 border border-white/20 px-4 py-3 rounded-sm uppercase tracking-wide"
          >
            <Icon name="BookOpen" size="sm" className="text-turquoise" />
            <span>{t("COMO USAR")}</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
