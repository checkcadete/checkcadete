"use client";

import { HeroBanner } from "@/components/cadet/dashboard/HeroBanner";
import { PaceStatusCard } from "@/components/cadet/dashboard/PaceStatusCard";
import { BlockStatusCard } from "@/components/cadet/dashboard/BlockStatusCard";
import { PlaystationStatusCard } from "@/components/cadet/dashboard/PlaystationStatusCard";
import { EventsSection } from "@/components/cadet/dashboard/EventsSection";
import { TranscendenceCountdown } from "@/components/cadet/dashboard/TranscendenceCountdown";

export default function CadetDashboardPage() {
  return (
    <div className="animate-fade-in relative z-10 space-y-8">
      {/* Marca d'água 42 Luanda */}
      <svg
        className="pointer-events-none fixed -right-24 -bottom-32 z-0 h-[32rem] w-[32rem] opacity-[0.04]"
        viewBox="0 0 400 400"
        fill="none"
      >
        <path d="M40 40 L200 200 L40 360" stroke="var(--color-turquoise)" strokeWidth="26" />
        <path d="M160 40 L320 200 L160 360" stroke="var(--color-purple)" strokeWidth="26" />
      </svg>

      {/* Banner Principal do Cadete */}
      <HeroBanner />

      {/* Bloqueio manual aplicado pelo staff */}
      <BlockStatusCard />

      {/* Situação de pace e benefícios do estudante */}
      <PaceStatusCard />

      {/* Cartão de acesso e reservas da PlayStation */}
      <PlaystationStatusCard />

      {/* Contador de Transcendência */}
      <TranscendenceCountdown />

      {/* Seção de Eventos do Campus */}
      <EventsSection />
    </div>
  );
}