"use client";

import { useState } from "react";
import { QrScannerScreen, type QrScanFeedback } from "@/components/ui/QrScannerScreen";
import { decodeStudentQr } from "@/lib/users/client";
import type { DecodedStudentQr } from "@/lib/users/types";
import { ApiError } from "@/lib/http/errors";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import Link from "next/link";

/**
 * Teste do leitor: o texto lido é enviado ao backend (POST /users/qr/decode),
 * que o decifra e valida. O browser não tem a chave dos QR Codes, por isso
 * esta página nunca decifra nada sozinha — mostra o que o servidor devolveu e
 * o texto lido, tal como veio da câmara.
 */
interface ScanEntry {
  timestamp: Date;
  raw: string;
  student: DecodedStudentQr | null;
  error: string | null;
}

export default function QrScannerTestPage() {
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<QrScanFeedback | null>(null);
  const [lastScan, setLastScan] = useState<ScanEntry | null>(null);
  const [scanHistory, setScanHistory] = useState<ScanEntry[]>([]);

  const handleScan = async (rawValue: string) => {
    const raw = rawValue.trim();
    let entry: ScanEntry;

    try {
      const student = await decodeStudentQr(raw);
      entry = { timestamp: new Date(), raw, student, error: null };
      setScanFeedback({
        tone: "success",
        title: "QR Code válido",
        message: `Utilizador: ${student.displayName} (@${student.login})`,
      });
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : "Sem ligação ao servidor. Verifique a internet e volte a ler o QR Code.";
      entry = { timestamp: new Date(), raw, student: null, error: message };
      setScanFeedback({
        tone: "error",
        title: error instanceof ApiError && error.status === 400 ? "QR Code inválido" : "Não foi possível validar",
        message,
      });
    }

    setLastScan(entry);
    setScanHistory((prev) => [entry, ...prev.slice(0, 9)]); // Manter apenas os últimos 10
  };

  const handleCloseScannerModal = () => {
    setIsScannerOpen(false);
    setScanFeedback(null);
  };

  return (
    <div className="animate-fade-in relative z-10 space-y-8">
      <Link
        href="/backoffice"
        className="text-text-secondary hover:text-text-primary inline-flex items-center gap-2 text-xs font-black tracking-wider uppercase"
      >
        <Icon name="ArrowLeft" size="xs" />
        Voltar ao painel
      </Link>

      {/* Hero Banner */}
      <div
        className="relative overflow-hidden border border-[#3E1C7E] bg-[#1B0B3F] p-5 text-white shadow-2xl sm:p-6 md:p-8"
        style={{ clipPath: "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)" }}
      >
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <div className="absolute top-0 bottom-0 left-0 w-2 bg-[#14E8C4]" />
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "linear-gradient(115deg, transparent 40%, #5B21C4 40%, #5B21C4 60%, transparent 60%)",
          }}
        />
        <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <Badge variant="brand" icon="Scan">
              Teste de Scanner
            </Badge>
            <h1 className="mt-2 text-xl font-black tracking-tight text-white uppercase sm:text-2xl">
              Scanner de QR Code
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#E2D9F3] sm:mt-2 sm:text-sm">
              Teste a leitura da credencial CheckCadete de um estudante. A validação é feita pelo
              servidor; nada é registado.
            </p>
          </div>
          <Button
            variant="brand"
            size="lg"
            iconLeft="Camera"
            onClick={() => {
              setScanFeedback(null);
              setLastScan(null);
              setIsScannerOpen(true);
            }}
            className="shrink-0"
          >
            Abrir Scanner
          </Button>
        </div>
      </div>

      {/* Resultado da Última Leitura */}
      {lastScan && (
        <Card elevation="md" radius="lg" cutCorner>
          <CardHeader>
            <CardTitle>ÚLTIMO QR CODE LIDO</CardTitle>
            <CardDescription>Resposta do servidor e texto lido pela câmara.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <Badge variant={lastScan.student ? "success" : "error"} size="sm">
                  {lastScan.student ? "Estudante" : "Inválido"}
                </Badge>
                <span className="text-text-muted text-sm">
                  Lido às {lastScan.timestamp.toLocaleTimeString("pt-PT")}
                </span>
              </div>

              {lastScan.student ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {[
                    ["Nome", lastScan.student.displayName],
                    ["Login", `@${lastScan.student.login}`],
                    ["ID Intra", String(lastScan.student.intraId)],
                    ["Cursus ID", String(lastScan.student.cursusId)],
                    ["Campus ID", String(lastScan.student.campusId)],
                  ].map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <p className="text-text-muted text-xs font-black tracking-wider uppercase">
                        {label}
                      </p>
                      <p className="text-text-primary font-bold break-all">{value}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm font-bold text-red-400">{lastScan.error}</p>
              )}

              <div className="min-w-0">
                <p className="text-text-muted text-xs font-black tracking-wider uppercase">
                  Texto lido ({lastScan.raw.length} caracteres)
                </p>
                <p className="text-text-secondary font-mono text-xs break-all">{lastScan.raw || "—"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Histórico de Leituras */}
      {scanHistory.length > 0 && (
        <Card elevation="md" radius="lg" cutCorner>
          <CardHeader>
            <CardTitle>HISTÓRICO DE LEITURAS</CardTitle>
            <CardDescription>Últimas {scanHistory.length} leituras realizadas.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {scanHistory.map((entry, index) => (
                <div
                  key={index}
                  className="border-border flex items-center justify-between gap-3 border-b p-3 last:border-b-0"
                >
                  <div className="flex shrink-0 items-center gap-3">
                    <Badge variant={entry.student ? "success" : "error"} size="sm">
                      {entry.student ? `@${entry.student.login}` : "Inválido"}
                    </Badge>
                    <span className="text-text-secondary text-sm">
                      {entry.timestamp.toLocaleTimeString("pt-PT")}
                    </span>
                  </div>
                  <span className="text-text-muted max-w-[200px] min-w-0 truncate font-mono text-xs">
                    {entry.raw.substring(0, 30)}...
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Instruções */}
      <Card elevation="sm" radius="lg">
        <CardHeader>
          <CardTitle>INSTRUÇÕES</CardTitle>
          <CardDescription>Como usar o scanner de teste.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Icon name="Camera" size="sm" className="mt-0.5 text-[#14E8C4]" />
              <p className="text-text-secondary">
                Clique em &quot;Abrir Scanner&quot; para iniciar a câmara. Autorize o acesso quando
                solicitado pelo navegador.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <Icon name="Scan" size="sm" className="mt-0.5 text-[#14E8C4]" />
              <p className="text-text-secondary">
                Aponte a câmara para o QR Code de credencial de um estudante (app CheckCadete ou
                PDF da turma).
              </p>
            </div>
            <div className="flex items-start gap-3">
              <Icon name="CheckCircle2" size="sm" className="mt-0.5 text-[#14E8C4]" />
              <p className="text-text-secondary">
                O texto lido é validado pelo servidor e o resultado aparece acima. O histórico
                mantém as últimas 10 leituras.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <QrScannerScreen
        isOpen={isScannerOpen}
        onClose={handleCloseScannerModal}
        title="Scanner de QR Code"
        subtitle="Teste de leitura (não regista nada)"
        onScan={handleScan}
        feedback={scanFeedback}
      />
    </div>
  );
}
