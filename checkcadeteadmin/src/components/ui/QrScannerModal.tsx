"use client";

import { useEffect, useRef, useState } from "react";
import QrScanner from "qr-scanner";
import { Modal } from "./Modal";
import { Icon } from "./Icon";
import { resolveAvatarUrl } from "./Avatar";

export interface QrScanFeedback {
  /** "pace": suspensão automática por pace — cor e ícone próprios para o
   *  balcão não a confundir com um bloqueio manual. */
  tone: "success" | "error" | "pace" | "freeze";
  message: string;
  /** Título em destaque por cima da mensagem. */
  title?: string;
  /** Nota em letra pequena para quem está a ler o QR. */
  note?: string;
  /**
   * Cartão com quem foi lido. Ocupa o lugar da câmara e pausa a leitura até
   * o staff carregar em "Continuar a escanear".
   */
  student?: QrScanStudent;
}

export interface QrScanStudent {
  displayName: string;
  login: string;
  imageUrl: string | null;
  /** undefined = o ecrã não mostra pace; null = sem dados de pace. */
  pace?: {
    pace: number | null;
    milestone: number | null;
    isFrozen: boolean;
    exempt: boolean;
  } | null;
}

const FEEDBACK_STYLE: Record<QrScanFeedback["tone"], { bg: string; icon: string }> = {
  success: { bg: "bg-emerald-600/90", icon: "CheckCircle2" },
  error: { bg: "bg-red-600/90", icon: "AlertTriangle" },
  pace: { bg: "bg-orange-600/95", icon: "Gauge" },
  freeze: { bg: "bg-sky-700/95", icon: "Clock" },
};

export interface QrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  onScan: (rawValue: string) => void | Promise<void>;
  feedback?: QrScanFeedback | null;
}

// Ignora leituras repetidas do mesmo código dentro desta janela, para não
// disparar o mesmo check-in/check-out várias vezes enquanto o QR Code
// continua visível à câmara. Não trava a fila: é por código, portanto a
// pessoa seguinte é lida de imediato.
const RESCAN_COOLDOWN_MS = 2500;

// Pausa entre tentativas de leitura. Com o motor reutilizado cada tentativa
// custa ~70ms, por isso um intervalo curto dá ~8 leituras por segundo sem
// saturar o CPU.
const SCAN_INTERVAL_MS = 60;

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

/**
 * Modal de leitura de QR Code via câmara (biblioteca `qr-scanner`), usado
 * para o check-in/check-out de credenciais de participantes.
 */
export function QrScannerModal({
  isOpen,
  onClose,
  title,
  description,
  onScan,
  feedback,
}: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastScanRef = useRef<{ text: string; ts: number } | null>(null);
  const isDecodingRef = useRef(false);
  const isProcessingRef = useRef(false);
  // Motor de descodificação (Web Worker). Criado uma vez por abertura do
  // scanner: `QrScanner.scanImage` sem `qrEngine` arranca um worker novo em
  // CADA leitura, o que custa ~320ms por tentativa em vez de ~70ms.
  const qrEngineRef = useRef<Worker | Awaited<ReturnType<typeof QrScanner.createQrEngine>> | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [hasCamera, setHasCamera] = useState<boolean | null>(null);

  // O cartão fica até o staff o fechar. Guarda-se o feedback dispensado (por
  // identidade) em vez de o apagar, para o ecrã pai não ter de saber disto.
  const [dismissedFeedback, setDismissedFeedback] = useState<QrScanFeedback | null>(null);
  const cardFeedback = feedback?.student && feedback !== dismissedFeedback ? feedback : null;
  const isPausedRef = useRef(false);
  useEffect(() => {
    isPausedRef.current = cardFeedback !== null;
  }, [cardFeedback]);

  useEffect(() => {
    if (isOpen) {
      (window as unknown as { __simulateQrScan?: (val: string) => void }).__simulateQrScan = (
        val: string,
      ) => {
        void onScan(val);
      };
    }
    return () => {
      (window as unknown as { __simulateQrScan?: unknown }).__simulateQrScan = undefined;
    };
  }, [isOpen, onScan]);

  const continueScanning = () => {
    setDismissedFeedback(feedback ?? null);
    // O mesmo QR ainda pode estar à frente da câmara: dá-lhe o intervalo
    // normal antes de o voltar a ler.
    if (lastScanRef.current) lastScanRef.current.ts = Date.now();
  };

  useEffect(() => {
    if (!isOpen || !videoRef.current) return;
    const videoElement = videoRef.current;

    setError(null);
    lastScanRef.current = null;
    isProcessingRef.current = false;

    let cancelled = false;

    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      void Promise.resolve().then(() => {
        if (cancelled) return;
        setError(getCameraErrorMessage(null));
        setHasCamera(false);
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
        // O stream é ligado diretamente ao elemento de vídeo. Isto torna o
        // pedido de permissão e o preview fiáveis, independentemente da
        // deteção de câmaras feita pela biblioteca de leitura.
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
        if (!cancelled) setHasCamera(true);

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
              const now = Date.now();
              const last = lastScanRef.current;
              if (!last || last.text !== result.data || now - last.ts >= RESCAN_COOLDOWN_MS) {
                lastScanRef.current = { text: result.data, ts: now };
                isProcessingRef.current = true;
                try {
                  await onScan(result.data);
                } finally {
                  // The attendance request is complete; retain the normal
                  // cooldown so a QR held in view is not registered twice.
                  isProcessingRef.current = false;
                }
              }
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
          setHasCamera(false);
          setError(getCameraErrorMessage(error));
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      if (scanTimer !== null) window.clearTimeout(scanTimer);
      stream?.getTracks().forEach((track) => track.stop());
      videoElement.srcObject = null;
      // Sem isto ficava um Web Worker vivo por cada abertura do scanner.
      void enginePromise.then((engine) => {
        if (engine instanceof Worker) engine.terminate();
      });
      qrEngineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} description={description}>
      <div className="space-y-3">
        <div className="border-module-deep-border relative overflow-hidden border bg-black">
          <video
            ref={videoRef}
            className="aspect-square w-full object-cover"
            autoPlay
            muted
            playsInline
          />
          {/* Com cartão, a faixa de mensagem dá lugar ao cartão. */}
          {feedback && !cardFeedback && (
            <div
              className={`animate-fade-in absolute inset-x-0 bottom-0 flex items-start gap-2 p-3 text-sm font-bold text-white ${
                FEEDBACK_STYLE[feedback.tone].bg
              }`}
            >
              <Icon
                name={FEEDBACK_STYLE[feedback.tone].icon}
                size="sm"
                className="mt-0.5 shrink-0"
              />
              <div>
                {feedback.title && <div className="font-black uppercase">{feedback.title}</div>}
                {feedback.message}
                {feedback.note && (
                  <div className="mt-1 text-xs font-medium opacity-90">{feedback.note}</div>
                )}
              </div>
            </div>
          )}
          {/* O vídeo continua montado por baixo, para a câmara não ter de
              arrancar outra vez ao continuar. */}
          {cardFeedback?.student && (
            <ScannedStudentCard
              student={cardFeedback.student}
              message={cardFeedback.message}
              onContinue={continueScanning}
            />
          )}
        </div>
        {error ? (
          <p className="flex items-center gap-2 text-sm text-red-400">
            <Icon name="AlertTriangle" size="sm" /> {error}
          </p>
        ) : hasCamera === false ? (
          <p className="flex items-center gap-2 text-sm text-red-400">
            <Icon name="AlertTriangle" size="sm" /> Nenhuma câmara encontrada neste dispositivo.
          </p>
        ) : (
          <p className="text-text-muted text-xs">
            {cardFeedback
              ? "Leitura em pausa. Carregue em Continuar (ou Enter) para ler o próximo."
              : "Aponte a câmara para o QR Code da credencial do participante."}
          </p>
        )}
      </div>
    </Modal>
  );
}

function ScannedStudentCard({
  student,
  message,
  onContinue,
}: {
  student: QrScanStudent;
  message: string;
  onContinue: () => void;
}) {
  const pace = student.pace;
  return (
    <div className="animate-fade-in bg-surface absolute inset-0 flex flex-col">
      <div className="flex items-center gap-2 bg-emerald-600 px-4 py-2.5 text-sm font-black text-white uppercase">
        <Icon name="CheckCircle2" size="sm" />
        <span className="truncate">{message}</span>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-5 text-center">
        <div className="bg-module-deep flex h-32 w-32 items-center justify-center overflow-hidden border-4 border-emerald-500 shadow-lg">
          {student.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={resolveAvatarUrl(student.imageUrl)}
              alt={student.login}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="text-2xl font-black text-white uppercase">
              {student.login.slice(0, 2)}
            </span>
          )}
        </div>
        <div className="min-w-0">
          <div className="text-text-primary text-base leading-tight font-black sm:text-lg">
            {student.displayName}
          </div>
          <div className="text-text-secondary text-sm font-bold">@{student.login}</div>
        </div>

        {pace !== undefined && (
          <div className="border-border flex items-center gap-4 border-2 px-5 py-2">
            <div>
              <div className="text-text-muted text-[10px] font-black tracking-wider uppercase">
                Pace
              </div>
              <div className="text-text-primary text-3xl leading-none font-black">
                {pace?.pace ?? "—"}
              </div>
            </div>
            {pace?.milestone !== null && pace?.milestone !== undefined && (
              <div className="border-border border-l pl-4">
                <div className="text-text-muted text-[10px] font-black tracking-wider uppercase">
                  Milestone
                </div>
                <div className="text-text-primary text-3xl leading-none font-black">
                  {pace.milestone}
                </div>
              </div>
            )}
            {(pace === null || pace?.isFrozen || pace?.exempt) && (
              <div className="text-[10px] font-black text-amber-600 uppercase dark:text-amber-400">
                {pace === null ? "Sem dados de pace" : pace.isFrozen ? "Freeze" : "Isento"}
              </div>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        // Enter/Espaço continuam logo, sem tirar as mãos do balcão.
        autoFocus
        onClick={onContinue}
        className="flex w-full cursor-pointer items-center justify-center gap-2 bg-emerald-600 py-4 text-sm font-black tracking-wider text-white uppercase transition-colors hover:bg-emerald-700"
      >
        <Icon name="ScanLine" size="sm" />
        OK, continuar a escanear
      </button>
    </div>
  );
}
