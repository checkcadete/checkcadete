import type { Metadata } from "next";
import Container from "@/components/layout/Cadet/Container";
import { AuthGuard } from "@/components/auth/AuthGuard";

// Área autenticada: não deve aparecer nos motores de busca.
export const metadata: Metadata = {
    robots: { index: false, follow: false },
};

export default function CadetLayout({ children }: { children: React.ReactNode }) {
    return (
        <AuthGuard>
            <Container>
                {children}
            </Container>
        </AuthGuard>
    );
}