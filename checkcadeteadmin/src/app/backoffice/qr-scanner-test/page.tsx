"use client";

import { useState } from "react";
import { QrScannerScreen, type QrScanFeedback } from "@/components/ui/QrScannerScreen";
import { decodeLegacyQr, type LegacyQrPayload } from "@/lib/legacy-qr";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import Link from "next/link";

export default function QrScannerTestPage() {
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<QrScanFeedback | null>(null);
  const [scannedPayload, setScannedPayload] = useState<LegacyQrPayload | null>(null);
  const [scanHistory, setScanHistory] = useState<
    Array<{
      timestamp: Date;
      payload: LegacyQrPayload | null;
      raw: string;
    }>
  >([]);

  const handleScan = (rawValue: string) => {
    const payload = decodeLegacyQr(rawValue);

    setScannedPayload(payload);

    setScanHistory((prev) => [
      { timestamp: new Date(), payload, raw: rawValue },
      ...prev.slice(0, 9), // Manter apenas os últimos 10
    ]);

    if (!payload) {
      setScanFeedback({
        tone: "error",
        title: "QR Code inválido",
        message: "Código não reconhecido pelo CheckCadete.",
      });
      return;
    }

    let message = "";
    switch (payload.type) {
      case "user":
        message = `Utilizador: ${payload.displayName} (@${payload.login})`;
        break;
      case "event":
        message = `Evento ID: ${payload.eventId}, Staff ID: ${payload.staffId}`;
        break;
      case "meal":
        message = `Refeição ID: ${payload.mealId}, Staff ID: ${payload.staffId}`;
        break;
    }

    setScanFeedback({
      tone: "success",
      title: "QR Code lido",
      message,
    });
  };

  const handleCloseScannerModal = () => {
    setIsScannerOpen(false);
    setScanFeedback(null);
  };

  const getPayloadTypeLabel = (type: LegacyQrPayload["type"]) => {
    switch (type) {
      case "user":
        return "Utilizador";
      case "event":
        return "Evento";
      case "meal":
        return "Refeição";
    }
  };

  const getPayloadTypeColor = (type: LegacyQrPayload["type"]) => {
    switch (type) {
      case "user":
        return "success";
      case "event":
        return "info";
      case "meal":
        return "warning";
    }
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
              Teste a leitura de QR codes gerados pela app CheckCadete antiga (utilizador, evento e
              refeição).
            </p>
          </div>
          <Button
            variant="brand"
            size="lg"
            iconLeft="Camera"
            onClick={() => {
              setScanFeedback(null);
              setScannedPayload(null);
              setIsScannerOpen(true);
            }}
            className="shrink-0"
          >
            Abrir Scanner
          </Button>
        </div>
      </div>

      {/* Resultado da Última Leitura */}
      {scannedPayload && (
        <Card elevation="md" radius="lg" cutCorner>
          <CardHeader>
            <CardTitle>ÚLTIMO QR CODE LIDO</CardTitle>
            <CardDescription>Detalhes do payload decodificado.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <Badge variant={getPayloadTypeColor(scannedPayload.type)} size="sm">
                  {getPayloadTypeLabel(scannedPayload.type)}
                </Badge>
                <span className="text-text-muted text-sm">
                  Lido às {new Date().toLocaleTimeString("pt-BR")}
                </span>
              </div>

              {scannedPayload.type === "user" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-text-muted text-xs font-black tracking-wider uppercase">
                      Nome
                    </p>
                    <p className="text-text-primary font-bold">{scannedPayload.displayName}</p>
                  </div>
                  <div>
                    <p className="text-text-muted text-xs font-black tracking-wider uppercase">
                      Login
                    </p>
                    <p className="text-text-primary font-bold break-all">@{scannedPayload.login}</p>
                  </div>
                  <div>
                    <p className="text-text-muted text-xs font-black tracking-wider uppercase">
                      ID Intra
                    </p>
                    <p className="text-text-primary font-bold">{scannedPayload.intraId}</p>
                  </div>
                  <div>
                    <p className="text-text-muted text-xs font-black tracking-wider uppercase">
                      Cursus ID
                    </p>
                    <p className="text-text-primary font-bold">{scannedPayload.cursusId}</p>
                  </div>
                  <div>
                    <p className="text-text-muted text-xs font-black tracking-wider uppercase">
                      Campus ID
                    </p>
                    <p className="text-text-primary font-bold">{scannedPayload.campusId}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-text-muted text-xs font-black tracking-wider uppercase">
                      URL da Imagem
                    </p>
                    <p className="text-text-primary truncate font-bold">
                      {scannedPayload.imageUrl || "—"}
                    </p>
                  </div>
                </div>
              )}

              {scannedPayload.type === "event" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-text-muted text-xs font-black tracking-wider uppercase">
                      Event ID
                    </p>
                    <p className="text-text-primary font-bold">{scannedPayload.eventId}</p>
                  </div>
                  <div>
                    <p className="text-text-muted text-xs font-black tracking-wider uppercase">
                      Staff ID
                    </p>
                    <p className="text-text-primary font-bold">{scannedPayload.staffId}</p>
                  </div>
                </div>
              )}

              {scannedPayload.type === "meal" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-text-muted text-xs font-black tracking-wider uppercase">
                      Meal ID
                    </p>
                    <p className="text-text-primary font-bold">{scannedPayload.mealId}</p>
                  </div>
                  <div>
                    <p className="text-text-muted text-xs font-black tracking-wider uppercase">
                      Staff ID
                    </p>
                    <p className="text-text-primary font-bold">{scannedPayload.staffId}</p>
                  </div>
                </div>
              )}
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
                    <Badge
                      variant={entry.payload ? getPayloadTypeColor(entry.payload.type) : "error"}
                      size="sm"
                    >
                      {entry.payload ? getPayloadTypeLabel(entry.payload.type) : "Inválido"}
                    </Badge>
                    <span className="text-text-secondary text-sm">
                      {entry.timestamp.toLocaleTimeString("pt-BR")}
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
                Aponte a câmara para um QR code gerado pela app CheckCadete. O scanner aceita QR
                codes de utilizador, evento e refeição.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <Icon name="CheckCircle2" size="sm" className="mt-0.5 text-[#14E8C4]" />
              <p className="text-text-secondary">
                O payload será decodificado automaticamente e os detalhes serão exibidos acima. O
                histórico mantém as últimas 10 leituras.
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
