"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import QrScanner from "qr-scanner";
import { playErrorBeep, playScanBeep, primeScanBeep } from "@/lib/sound";
import { resolveAvatarUrl } from "./Avatar";
import { Icon } from "./Icon";
import { useModuleScope } from "./ModuleScope";

/**
 * Resultado de uma leitura.
 * - success: registo feito; o cartão fecha sozinho e a leitura continua.
 * - warning: o servidor recusou por já estar registado (repetição).
 * - error: recusado (QR inválido, bloqueio, sem conta, sem ligação).
 * - pace / freeze: suspensões automáticas, com cor própria para o balcão
 *   não as confundir com um bloqueio manual.
 */
export type QrScanTone = "success" | "warning" | "error" | "pace" | "freeze";

export interface QrScanPerson {
  name: string;
  /** Linha por baixo do nome: login, categoria… */
  subtitle?: string;
  imageUrl?: string | null;
}

export interface QrScanDetail {
  label: string;
  value: string;
}

export interface QrScanFeedback {
  tone: QrScanTone;
  title: string;
  message?: string;
  /** Nota em letra pequena para quem está a ler o QR. */
  note?: string;
  person?: QrScanPerson;
  details?: QrScanDetail[];
}

export interface QrScanModeOption {
  value: string;
  label: string;
  icon: string;
}

export interface QrScannerScreenProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** Contador em destaque no topo (ex.: "34 / 120 levantaram"). */
  status?: string;
  /** Texto por baixo da moldura enquanto espera por um código. */
  hint?: string;
  /** Selector no fundo do ecrã (ex.: Entrada / Saída). */
  modes?: QrScanModeOption[];
  mode?: string;
  onModeChange?: (mode: string) => void;
  onScan: (rawValue: string) => void | Promise<void>;
  /** Cada objecto novo abre o cartão de resultado e pausa a leitura. */
  feedback?: QrScanFeedback | null;
}

const TONE_STYLE: Record<
  QrScanTone,
  { kicker: string; icon: string; band: string; ring: string; button: string }
> = {
  success: {
    kicker: "Confirmado",
    icon: "CheckCircle2",
    band: "bg-emerald-600",
    ring: "border-emerald-500",
    button: "bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800",
  },
  warning: {
    kicker: "Atenção",
    icon: "AlertTriangle",
    band: "bg-amber-600",
    ring: "border-amber-500",
    button: "bg-amber-600 hover:bg-amber-700 active:bg-amber-800",
  },
  error: {
    kicker: "Não autorizado",
    icon: "XCircle",
    band: "bg-red-600",
    ring: "border-red-500",
    button: "bg-red-600 hover:bg-red-700 active:bg-red-800",
  },
  pace: {
    kicker: "Benefícios suspensos",
    icon: "Gauge",
    band: "bg-orange-600",
    ring: "border-orange-500",
    button: "bg-orange-600 hover:bg-orange-700 active:bg-orange-800",
  },
  freeze: {
    kicker: "Em freeze",
    icon: "Clock",
    band: "bg-sky-700",
    ring: "border-sky-500",
    button: "bg-sky-700 hover:bg-sky-800 active:bg-sky-900",
  },
};

// O mesmo código não volta a ser enviado durante este tempo, contado desde a
// última leitura ou desde que o cartão fechou. Sem isto, o cadete que ainda
// tem o QR à frente da câmara era lido outra vez e aparecia "já registado".
// Não trava a fila: um código diferente é lido de imediato.
const SAME_CODE_COOLDOWN_MS = 6000;

// Pausa entre tentativas de leitura. Com o motor reutilizado cada tentativa
// custa ~70ms, por isso um intervalo curto dá ~8 leituras por segundo sem
// saturar o CPU.
const SCAN_INTERVAL_MS = 60;

// Só o sucesso fecha sozinho: uma recusa tem de ser vista e confirmada.
const AUTO_CONTINUE_MS = 2500;

const FRAME_SIZE = "min(72vw, 50dvh, 340px)";

const getCameraErrorMessage = (error: unknown) => {
  if (!window.isSecureContext) {
    return "A câmara só funciona em HTTPS ou em localhost. Abra a aplicação numa ligação segura.";
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return "Este navegador não disponibiliza acesso à câmara.";
  }
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
      return "O acesso à câmara foi bloqueado. Autorize a câmara nas permissões do navegador e tente novamente.";
    }
    if (error.name === "NotFoundError" || error.name === "OverconstrainedError") {
      return "Não foi encontrada uma câmara compatível neste dispositivo.";
    }
    if (error.name === "NotReadableError") {
      return "A câmara está a ser usada por outra aplicação. Feche-a e tente novamente.";
    }
  }
  return "Não foi possível iniciar a câmara. Verifique as permissões e tente novamente.";
};

function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Vibração é acessória (e não existe no iOS).
  }
}

/**
 * Leitor de QR Code em ecrã inteiro, como numa aplicação nativa: a câmara
 * ocupa o ecrã todo, a moldura fica ao centro e o resultado de cada leitura
 * aparece num cartão por cima. Usado nas refeições e nas presenças dos eventos.
 */
export function QrScannerScreen({
  isOpen,
  onClose,
  title,
  subtitle,
  status,
  hint = "Centre o QR Code do cadete na moldura",
  modes,
  mode,
  onModeChange,
  onScan,
  feedback,
}: QrScannerScreenProps) {
  const moduleScope = useModuleScope();
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const lastScanRef = useRef<{ text: string; ts: number } | null>(null);
  const isDecodingRef = useRef(false);
  const isProcessingRef = useRef(false);
  const isPausedRef = useRef(false);
  // O ciclo de leitura vive enquanto o ecrã está aberto; lê sempre o handler
  // mais recente (com o modo e a lista actuais), não o da altura da abertura.
  const onScanRef = useRef(onScan);
  // Motor de descodificação (Web Worker). Criado uma vez por abertura do
  // scanner: `QrScanner.scanImage` sem `qrEngine` arranca um worker novo em
  // CADA leitura, o que custa ~320ms por tentativa em vez de ~70ms.
  const qrEngineRef = useRef<Worker | Awaited<ReturnType<typeof QrScanner.createQrEngine>> | null>(
    null,
  );

  const [cameraState, setCameraState] = useState<"starting" | "ready" | "error">("starting");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraAttempt, setCameraAttempt] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [torch, setTorch] = useState({ supported: false, on: false });

  // O cartão fica até o staff o fechar (ou, no sucesso, até fechar sozinho).
  // Guarda-se o feedback dispensado (por identidade) em vez de o apagar, para
  // o ecrã pai não ter de saber disto.
  const [dismissedFeedback, setDismissedFeedback] = useState<QrScanFeedback | null>(null);
  const card = feedback && feedback !== dismissedFeedback ? feedback : null;

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    isPausedRef.current = card !== null;
  }, [card]);

  const processCode = useCallback(async (text: string) => {
    const now = Date.now();
    const last = lastScanRef.current;
    if (last && last.text === text && now - last.ts < SAME_CODE_COOLDOWN_MS) return;

    lastScanRef.current = { text, ts: now };
    playScanBeep();
    vibrate(40);

    isProcessingRef.current = true;
    setIsProcessing(true);
    try {
      await onScanRef.current(text);
    } finally {
      isProcessingRef.current = false;
      setIsProcessing(false);
      lastScanRef.current = { text, ts: Date.now() };
    }
  }, []);

  const continueScanning = useCallback(() => {
    setDismissedFeedback(feedback ?? null);
    // O mesmo QR ainda pode estar à frente da câmara: conta o intervalo a
    // partir de agora.
    if (lastScanRef.current) lastScanRef.current.ts = Date.now();
  }, [feedback]);

  // Som e vibração de recusa. O bip de leitura já tocou ao ler o código.
  const announcedRef = useRef<QrScanFeedback | null>(null);
  useEffect(() => {
    if (!isOpen || !feedback || feedback === announcedRef.current) return;
    announcedRef.current = feedback;
    if (feedback.tone !== "success") {
      playErrorBeep();
      vibrate([120, 80, 120]);
    }
  }, [isOpen, feedback]);

  useEffect(() => {
    if (card?.tone !== "success") return;
    const timeout = setTimeout(continueScanning, AUTO_CONTINUE_MS);
    return () => clearTimeout(timeout);
  }, [card, continueScanning]);

  // Bloqueia o scroll da página por baixo e trata o Esc (no computador).
  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (card) continueScanning();
      else onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, card, continueScanning, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    primeScanBeep();
    (window as unknown as { __simulateQrScan?: (val: string) => void }).__simulateQrScan = (
      val: string,
    ) => {
      void processCode(val);
    };
    return () => {
      (window as unknown as { __simulateQrScan?: unknown }).__simulateQrScan = undefined;
    };
  }, [isOpen, processCode]);

  useEffect(() => {
    if (!isOpen || !videoRef.current) return;
    const videoElement = videoRef.current;

    setCameraState("starting");
    setCameraError(null);
    setTorch({ supported: false, on: false });
    lastScanRef.current = null;
    isProcessingRef.current = false;

    let cancelled = false;

    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      void Promise.resolve().then(() => {
        if (cancelled) return;
        setCameraError(getCameraErrorMessage(null));
        setCameraState("error");
      });
      return () => {
        cancelled = true;
      };
    }

    let stream: MediaStream | null = null;
    let scanTimer: number | null = null;

    // Arranca o worker em paralelo com o pedido de câmara: ambos demoram
    // algumas centenas de ms e não dependem um do outro.
    const enginePromise = QrScanner.createQrEngine().then((engine) => {
      if (cancelled) {
        if (engine instanceof Worker) engine.terminate();
        return null;
      }
      qrEngineRef.current = engine;
      return engine;
    });

    const startCamera = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        videoElement.srcObject = stream;
        await videoElement.play();
        if (cancelled) return;
        setCameraState("ready");

        // Lanterna: só aparece onde o browser a expõe (Chrome no Android).
        const track = stream.getVideoTracks()[0] ?? null;
        trackRef.current = track;
        const capabilities = track?.getCapabilities?.() as
          | (MediaTrackCapabilities & { torch?: boolean })
          | undefined;
        if (capabilities?.torch) setTorch({ supported: true, on: false });

        const scanFrame = async () => {
          if (cancelled) return;
          if (
            !isDecodingRef.current &&
            !isProcessingRef.current &&
            !isPausedRef.current &&
            videoElement.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
          ) {
            isDecodingRef.current = true;
            try {
              const result = await QrScanner.scanImage(videoElement, {
                qrEngine: qrEngineRef.current ?? (await enginePromise),
                returnDetailedScanResult: true,
                alsoTryWithoutScanRegion: true,
              });
              if (!cancelled && !isPausedRef.current) await processCode(result.data);
            } catch {
              // A ausência de QR Code num frame é normal; a próxima leitura
              // é tentada em seguida.
            } finally {
              isDecodingRef.current = false;
            }
          }
          if (!cancelled) scanTimer = window.setTimeout(scanFrame, SCAN_INTERVAL_MS);
        };
        void scanFrame();
      } catch (error) {
        if (!cancelled) {
          setCameraError(getCameraErrorMessage(error));
          setCameraState("error");
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      if (scanTimer !== null) window.clearTimeout(scanTimer);
      stream?.getTracks().forEach((track) => track.stop());
      trackRef.current = null;
      videoElement.srcObject = null;
      // Sem isto ficava um Web Worker vivo por cada abertura do scanner.
      void enginePromise.then((engine) => {
        if (engine instanceof Worker) engine.terminate();
      });
      qrEngineRef.current = null;
    };
  }, [isOpen, cameraAttempt, processCode]);

  const toggleTorch = async () => {
    const track = trackRef.current;
    if (!track) return;
    const next = !torch.on;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as unknown as MediaTrackConstraintSet],
      });
      setTorch({ supported: true, on: next });
    } catch {
      setTorch({ supported: false, on: false });
    }
  };

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      // Cada toque desbloqueia o áudio no iOS, que só o permite num gesto.
      onPointerDown={primeScanBeep}
      className={`${moduleScope} animate-fade-in fixed inset-0 z-(--z-modal) flex h-dvh flex-col overflow-hidden bg-black text-white select-none`}
    >
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-cover"
        autoPlay
        muted
        playsInline
      />

      {/* Moldura de leitura: escurece tudo à volta e marca os cantos. */}
      {cameraState === "ready" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            className="relative"
            style={{
              width: FRAME_SIZE,
              height: FRAME_SIZE,
              boxShadow: "0 0 0 100vmax rgba(0, 0, 0, 0.55)",
            }}
          >
            <span className="absolute top-0 left-0 h-10 w-10 border-t-4 border-l-4 border-brand-turquoise" />
            <span className="absolute top-0 right-0 h-10 w-10 border-t-4 border-r-4 border-brand-turquoise" />
            <span className="absolute bottom-0 left-0 h-10 w-10 border-b-4 border-l-4 border-brand-turquoise" />
            <span className="absolute right-0 bottom-0 h-10 w-10 border-r-4 border-b-4 border-brand-turquoise" />
            {isProcessing ? (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                <Icon name="Loader2" size={44} className="animate-spin text-brand-turquoise" />
              </div>
            ) : (
              !card && (
                <span className="animate-scanner-line absolute inset-x-4 h-0.5 bg-brand-turquoise shadow-[0_0_14px_3px_rgba(20,232,196,0.65)]" />
              )
            )}
          </div>
        </div>
      )}

      <header
        className="relative z-10 flex items-start gap-3 bg-linear-to-b from-black/85 via-black/50 to-transparent px-4 pb-12"
        style={{ paddingTop: "max(env(safe-area-inset-top), 16px)" }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar scanner"
          className="flex h-11 w-11 shrink-0 items-center justify-center border border-white/25 bg-black/40 backdrop-blur-sm transition-transform active:scale-95"
        >
          <Icon name="X" size="md" />
        </button>
        <div className="min-w-0 flex-1 pt-0.5">
          <h2 className="truncate text-base leading-tight font-black tracking-tight uppercase">
            <span className="text-brand-turquoise">_</span>
            {title}
          </h2>
          {subtitle && <p className="truncate text-xs font-bold text-white/70">{subtitle}</p>}
          {status && (
            <p className="mt-1 truncate text-xs font-black tracking-wider text-brand-turquoise uppercase">
              {status}
            </p>
          )}
        </div>
        {torch.supported && (
          <button
            type="button"
            onClick={() => void toggleTorch()}
            aria-label={torch.on ? "Desligar lanterna" : "Ligar lanterna"}
            aria-pressed={torch.on}
            className={`flex h-11 w-11 shrink-0 items-center justify-center border backdrop-blur-sm transition-transform active:scale-95 ${
              torch.on
                ? "border-brand-turquoise bg-brand-turquoise text-black"
                : "border-white/25 bg-black/40"
            }`}
          >
            <Icon name={torch.on ? "FlashlightOff" : "Flashlight"} size="md" />
          </button>
        )}
      </header>

      <div className="flex-1" />

      <footer
        className="relative z-10 flex flex-col items-center gap-4 bg-linear-to-t from-black/90 via-black/60 to-transparent px-4 pt-14"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom), 20px)" }}
      >
        <p className="flex min-h-5 items-center gap-2 text-center text-sm font-bold text-white/90">
          {isProcessing ? (
            <>
              <Icon name="Loader2" size="sm" className="animate-spin" /> A validar…
            </>
          ) : cameraState === "starting" ? (
            "A iniciar a câmara…"
          ) : (
            hint
          )}
        </p>
        {modes && modes.length > 1 && (
          <div
            role="radiogroup"
            aria-label="Tipo de registo"
            className="grid w-full max-w-[24rem] border border-white/20 bg-black/55 p-1 backdrop-blur-sm"
            style={{ gridTemplateColumns: `repeat(${modes.length}, minmax(0, 1fr))` }}
          >
            {modes.map((option) => {
              const isActive = option.value === mode;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  onClick={() => onModeChange?.(option.value)}
                  className={`flex h-12 items-center justify-center gap-2 text-sm font-black tracking-wider uppercase transition-colors ${
                    isActive ? "bg-brand-turquoise text-black" : "text-white/75 active:bg-white/10"
                  }`}
                >
                  <Icon name={option.icon} size="sm" />
                  {option.label}
                </button>
              );
            })}
          </div>
        )}
      </footer>

      {cameraState === "error" && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-6 bg-black px-8 text-center">
          <div className="flex h-20 w-20 items-center justify-center border-2 border-red-500/60 bg-red-500/10">
            <Icon name="CameraOff" size={36} className="text-red-400" />
          </div>
          <div>
            <p className="text-lg font-black uppercase">Câmara indisponível</p>
            <p className="mt-2 text-sm leading-relaxed text-white/70">{cameraError}</p>
          </div>
          <div className="flex w-full max-w-[20rem] flex-col gap-2">
            <button
              type="button"
              onClick={() => setCameraAttempt((attempt) => attempt + 1)}
              className="h-12 bg-brand-turquoise text-sm font-black tracking-wider text-black uppercase"
            >
              Tentar novamente
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-12 border border-white/25 text-sm font-black tracking-wider uppercase"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {card && (
        <ScanResultSheet
          feedback={card}
          autoContinueMs={card.tone === "success" ? AUTO_CONTINUE_MS : undefined}
          onContinue={continueScanning}
        />
      )}
    </div>,
    document.body,
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function ScanResultSheet({
  feedback,
  autoContinueMs,
  onContinue,
}: {
  feedback: QrScanFeedback;
  autoContinueMs?: number;
  onContinue: () => void;
}) {
  const style = TONE_STYLE[feedback.tone];
  const { person, details } = feedback;

  return (
    <div className="animate-fade-in absolute inset-0 z-30 flex flex-col justify-end bg-black/55 sm:items-center sm:justify-center sm:p-6">
      <section
        aria-live="assertive"
        className="animate-slide-up bg-surface text-text-primary flex max-h-[92dvh] w-full flex-col overflow-hidden shadow-2xl sm:max-w-[28rem]"
      >
        <div className={`${style.band} relative px-5 py-4 text-white`}>
          <div className="flex items-center gap-3">
            <Icon name={style.icon} size={32} className="shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-black tracking-[0.2em] uppercase opacity-85">
                {style.kicker}
              </p>
              <h3 className="text-xl leading-tight font-black break-words uppercase">
                {feedback.title}
              </h3>
            </div>
          </div>
          {autoContinueMs && (
            <div className="absolute inset-x-0 bottom-0 h-1 bg-black/20">
              <div
                className="animate-scanner-countdown h-full bg-white/90"
                style={{ animationDuration: `${autoContinueMs}ms` }}
              />
            </div>
          )}
        </div>

        <div className="flex flex-col items-center gap-4 overflow-y-auto px-5 py-6 text-center">
          {person && (
            <>
              <div
                className={`bg-module-deep flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden border-4 shadow-lg ${style.ring}`}
              >
                {person.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={resolveAvatarUrl(person.imageUrl)}
                    alt={person.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-3xl font-black text-white">{initials(person.name)}</span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xl leading-tight font-black break-words">{person.name}</p>
                {person.subtitle && (
                  <p className="text-text-secondary mt-1 text-sm font-bold">{person.subtitle}</p>
                )}
              </div>
            </>
          )}

          {feedback.message && (
            <p className="text-text-secondary text-sm leading-relaxed">{feedback.message}</p>
          )}

          {details && details.length > 0 && (
            <dl className="grid w-full grid-cols-2 gap-2 text-left">
              {details.map((detail) => (
                <div
                  key={detail.label}
                  className="border-border bg-secondary/30 border px-3 py-2 odd:last:col-span-2"
                >
                  <dt className="text-text-muted text-[10px] font-black tracking-wider uppercase">
                    {detail.label}
                  </dt>
                  <dd className="text-text-primary mt-0.5 text-sm font-black break-words">
                    {detail.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {feedback.note && (
            <p className="text-text-muted text-xs leading-relaxed">{feedback.note}</p>
          )}
        </div>

        <button
          type="button"
          // Enter/Espaço continuam logo, sem tirar as mãos do balcão.
          autoFocus
          onClick={onContinue}
          className={`${style.button} flex w-full shrink-0 items-center justify-center gap-2 pt-5 text-sm font-black tracking-wider text-white uppercase transition-colors`}
          style={{ paddingBottom: "max(env(safe-area-inset-bottom), 20px)" }}
        >
          <Icon name="ScanLine" size="sm" />
          {autoContinueMs ? "Próximo" : "OK, continuar"}
        </button>
      </section>
    </div>
  );
}
