"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/common/Icon";
import { useI18n } from "@/shared/i18n/I18nProvider";

interface WorkstationQrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess?: (token: string) => void;
}

/**
 * Extracts the workstation QR token from a raw decoded string,
 * which may be a full URL (e.g. https://domain/postos/<token>),
 * a path (/postos/<token>), or a raw token string.
 */
export function extractWorkstationToken(raw: string): string {
  const trimmed = raw.trim();
  const postosMatch = trimmed.match(/\/postos\/([a-zA-Z0-9_\-]+)/i);
  if (postosMatch && postosMatch[1]) {
    return postosMatch[1];
  }
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    try {
      const url = new URL(trimmed);
      const segments = url.pathname.split("/").filter(Boolean);
      const last = segments[segments.length - 1];
      if (last) return last;
    } catch {
      // fallback
    }
  }
  return trimmed;
}

export function WorkstationQrScannerModal({
  isOpen,
  onClose,
  onScanSuccess,
}: WorkstationQrScannerModalProps) {
  const router = useRouter();
  const { t } = useI18n();

  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<any>(null);

  const [hasCamera, setHasCamera] = useState<boolean | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [hasFlash, setHasFlash] = useState(false);
  const [isFlashOn, setIsFlashOn] = useState(false);
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [manualCode, setManualCode] = useState("");
  const [showManualInput, setShowManualInput] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scannedResult, setScannedResult] = useState<string | null>(null);

  const handleDetectedToken = useCallback(
    (rawToken: string) => {
      const token = extractWorkstationToken(rawToken);
      if (!token) return;

      setScannedResult(token);

      // Haptic feedback if supported
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        try {
          navigator.vibrate([80, 40, 80]);
        } catch {
          // ignore
        }
      }

      // Stop scanner immediately
      if (scannerRef.current) {
        try {
          scannerRef.current.stop();
        } catch {
          // ignore
        }
      }

      setTimeout(() => {
        onClose();
        if (onScanSuccess) {
          onScanSuccess(token);
        } else {
          router.push(`/cadet/postos/${token}`);
        }
      }, 500);
    },
    [onClose, onScanSuccess, router]
  );

  useEffect(() => {
    if (!isOpen) {
      if (scannerRef.current) {
        try {
          scannerRef.current.destroy();
        } catch {
          // ignore
        }
        scannerRef.current = null;
      }
      setScannedResult(null);
      setCameraError(null);
      setIsScanning(false);
      return;
    }

    let isMounted = true;

    async function initScanner() {
      try {
        setCameraError(null);
        setIsScanning(false);

        // Dynamically import qr-scanner to ensure strictly browser-side execution
        const QrScannerModule = await import("qr-scanner");
        const QrScanner = QrScannerModule.default;

        const cameraAvailable = await QrScanner.hasCamera();
        if (!isMounted) return;
        setHasCamera(cameraAvailable);

        if (!cameraAvailable) {
          setCameraError(t("Nenhuma câmara detetada neste dispositivo."));
          setShowManualInput(true);
          return;
        }

        const cameras = await QrScanner.listCameras(false).catch(() => []);
        if (isMounted) {
          setHasMultipleCameras(cameras.length > 1);
        }

        if (!videoRef.current) return;

        const scanner = new QrScanner(
          videoRef.current,
          (result: { data: string }) => {
            if (result?.data) {
              handleDetectedToken(result.data);
            }
          },
          {
            preferredCamera: facingMode,
            highlightScanRegion: false,
            highlightCodeOutline: true,
            maxScansPerSecond: 6,
          }
        );

        scannerRef.current = scanner;

        await scanner.start();

        if (isMounted) {
          setIsScanning(true);
          const flashAvailable = await scanner.hasFlash().catch(() => false);
          setHasFlash(flashAvailable);
        }
      } catch (err: any) {
        if (!isMounted) return;
        console.error("Camera scanner initialization error:", err);
        const name = err?.name || "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setCameraError(
            t("Permissão de câmara negada. Por favor, autoriza o acesso à câmara nas definições do navegador.")
          );
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setCameraError(t("Nenhuma câmara encontrada."));
        } else if (window.isSecureContext === false) {
          setCameraError(
            t("O acesso à câmara requer ligação segura HTTPS ou localhost.")
          );
        } else {
          setCameraError(
            err?.message || t("Não foi possível iniciar a câmara. Podes inserir o código manualmente abaixo.")
          );
        }
        setShowManualInput(true);
      }
    }

    initScanner();

    return () => {
      isMounted = false;
      if (scannerRef.current) {
        try {
          scannerRef.current.destroy();
        } catch {
          // ignore
        }
        scannerRef.current = null;
      }
    };
  }, [isOpen, facingMode, handleDetectedToken, t]);

  const handleToggleFlash = async () => {
    if (!scannerRef.current || !hasFlash) return;
    try {
      await scannerRef.current.toggleFlash();
      setIsFlashOn(scannerRef.current.isFlashOn());
    } catch (err) {
      console.error("Failed to toggle flash:", err);
    }
  };

  const handleToggleFacingMode = async () => {
    const nextMode = facingMode === "environment" ? "user" : "environment";
    setFacingMode(nextMode);
    if (scannerRef.current) {
      try {
        await scannerRef.current.setCamera(nextMode);
      } catch (err) {
        console.error("Failed to switch camera:", err);
      }
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleDetectedToken(manualCode.trim());
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-md bg-surface border border-lavender/40 rounded-sm shadow-2xl overflow-y-auto flex flex-col text-ink max-h-[95dvh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-lavender/30 px-4 sm:px-5 py-4 bg-purple text-white">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="w-8 h-8 shrink-0 rounded-full bg-white/10 flex items-center justify-center text-turquoise">
              <Icon name="Camera" size="sm" />
            </div>
            <div>
              <h3 className="font-heading font-black text-sm uppercase tracking-wide">
                {t("Escanear Posto")}
              </h3>
              <p className="text-[11px] text-lavender font-mono">
                {t("QR Code colado no monitor")}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="shrink-0 p-1.5 text-lavender hover:text-white rounded-xs hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Fechar"
          >
            <Icon name="X" size="sm" />
          </button>
        </div>

        {/* Camera Scanner Viewport */}
        <div className="relative shrink-0 bg-black aspect-square w-full overflow-hidden flex items-center justify-center">
          <video
            ref={videoRef}
            className={`w-full h-full object-cover transition-opacity duration-300 ${
              isScanning ? "opacity-100" : "opacity-0"
            }`}
            playsInline
            muted
          />

          {/* Scanner Loading State */}
          {!isScanning && !cameraError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white/80 p-6 text-center space-y-3">
              <Icon name="Loader2" size="xl" className="animate-spin text-turquoise" />
              <p className="text-xs font-mono uppercase tracking-widest text-lavender">
                {t("A iniciar câmara...")}
              </p>
            </div>
          )}

          {/* Camera Error / Fallback State */}
          {cameraError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-6 text-center bg-zinc-950/90 space-y-3">
              <div className="w-12 h-12 rounded-full bg-red-500/20 text-red-400 flex items-center justify-center">
                <Icon name="AlertCircle" size="lg" />
              </div>
              <h4 className="text-xs font-bold text-red-300 uppercase tracking-wide">
                {t("Câmara Indisponível")}
              </h4>
              <p className="text-xs text-zinc-400 max-w-xs">{cameraError}</p>
            </div>
          )}

          {/* Target Reticle Overlay & Laser Animation */}
          {isScanning && !scannedResult && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              {/* Dimmed backdrop borders */}
              <div className="relative w-56 h-56 sm:w-64 sm:h-64 border-2 border-turquoise/80 rounded-lg shadow-[0_0_20px_rgba(45,212,191,0.3)]">
                {/* 4 Corner Markers */}
                <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-turquoise" />
                <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-turquoise" />
                <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-turquoise" />
                <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-turquoise" />

                {/* Animated Laser Scanning Line */}
                <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-turquoise to-transparent shadow-[0_0_12px_#2dd4bf] animate-[bounce_2s_infinite]" />
              </div>
            </div>
          )}

          {/* Success Flash Overlay */}
          {scannedResult && (
            <div className="absolute inset-0 bg-emerald-500/30 backdrop-blur-xs flex flex-col items-center justify-center text-white space-y-2 animate-fade-in">
              <div className="w-14 h-14 rounded-full bg-emerald-500 flex items-center justify-center text-white shadow-lg animate-bounce">
                <Icon name="Check" size="lg" />
              </div>
              <div className="text-sm font-bold uppercase tracking-wider font-mono">
                {t("Posto Detetado!")}
              </div>
              <div className="text-xs text-emerald-200 font-mono">
                {scannedResult}
              </div>
            </div>
          )}

          {/* Camera Controls Bar (Overlaid on bottom of video) */}
          {isScanning && (
            <div className="absolute bottom-3 left-0 right-0 flex items-center justify-center gap-3 pointer-events-auto">
              {hasFlash && (
                <button
                  type="button"
                  onClick={handleToggleFlash}
                  className={`p-2.5 rounded-full border transition-all cursor-pointer ${
                    isFlashOn
                      ? "bg-amber-400 text-zinc-950 border-amber-300 shadow-md"
                      : "bg-black/60 text-white border-white/30 hover:bg-black/80"
                  }`}
                  aria-label={isFlashOn ? t("Desligar lanterna") : t("Ligar lanterna")}
                  title={isFlashOn ? t("Desligar lanterna") : t("Ligar lanterna")}
                >
                  <Icon name="Zap" size="sm" />
                </button>
              )}

              {hasMultipleCameras && (
                <button
                  type="button"
                  onClick={handleToggleFacingMode}
                  className="p-2.5 rounded-full bg-black/60 text-white border border-white/30 hover:bg-black/80 transition-all cursor-pointer"
                  aria-label={t("Mudar câmara")}
                  title={t("Mudar câmara")}
                >
                  <Icon name="RefreshCw" size="sm" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Footer / Instructions / Manual Input */}
        <div className="p-4 bg-surface space-y-3">
          <p className="text-xs text-gray text-center leading-relaxed">
            {t("Aponte a câmara para a etiqueta com QR Code colada no monitor do posto.")}
          </p>

          <div className="border-t border-lavender/30 pt-3">
            {!showManualInput ? (
              <button
                type="button"
                onClick={() => setShowManualInput(true)}
                className="w-full py-2 px-3 text-xs font-bold text-purple-deep hover:text-purple flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Icon name="Keyboard" size="xs" />
                <span>{t("Não consegues escanear? Inserir código")}</span>
              </button>
            ) : (
              <form onSubmit={handleManualSubmit} className="space-y-2">
                <label className="text-[11px] font-bold text-gray uppercase tracking-wider block">
                  {t("Token ou URL do Posto:")}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    placeholder="Ex: c1r1p1 ou cole o link do posto"
                    className="min-w-0 flex-1 px-3 py-2 text-xs bg-background border border-lavender/40 rounded-sm font-mono text-ink focus:outline-none focus:border-purple"
                    autoFocus
                  />
                  <button
                    type="submit"
                    disabled={!manualCode.trim()}
                    className="px-4 py-2 bg-purple hover:bg-purple-deep text-white font-black text-xs uppercase tracking-wider rounded-sm transition-all disabled:opacity-50 flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <span>{t("Abrir")}</span>
                    <Icon name="ArrowRight" size="xs" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
