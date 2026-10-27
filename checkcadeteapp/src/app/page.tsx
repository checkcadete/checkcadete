import { SignInBanner } from "@/components/layout/SingIn/SignInBanner";
import { SignInForm } from "@/components/layout/SingIn/SignInForm";

/**
 * Ecrã de login — 42 Luanda / CheckCadete
 *
 * Fluxo único: autenticação via Intra 42 (OAuth). Sem email/password —
 * o "formulário" é um único gesto, por isso o layout troca o card
 * genérico por duas zonas: manifesto de marca + ação.
 */
export default function SignIn() {
  return (
    <div className="h-[100dvh] w-full flex flex-col lg:flex-row bg-lavender/20 overflow-y-auto lg:overflow-hidden">
      {/* Zona 1 — Manifesto de marca */}
      <SignInBanner />

      {/* Zona 2 — Ação */}
      <SignInForm />
    </div>
  );
}