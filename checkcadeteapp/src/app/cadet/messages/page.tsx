"use client";

import React from "react";
import { Icon } from "@/components/common/Icon";
import { useI18n } from "@/shared/i18n/I18nProvider";

export default function CadetMessagesPage() {
  const { t } = useI18n();
  const messages: Array<{ id: number; title: string; content: string; author: string; date: string; category: string; read: boolean }> = [];

  if (messages.length === 0) {
    return (
      <div className="animate-fade-in flex min-h-[50vh] items-center justify-center">
        <div className="max-w-xl rounded-sm border border-lavender/30 bg-surface p-6 sm:p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-lavender/10 text-purple">
            <Icon name="Bell" size="lg" />
          </div>
          <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-ink">
            {t("Mensagens do campus")}
          </h1>
          <p className="mt-3 text-sm text-gray">
            {t("Ainda não há mensagens do campus. Quando a equipa publicar avisos, vais encontrá-los aqui.")}
          </p>
        </div>
      </div>
    );
  }

  return null;
}
