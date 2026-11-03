"use client";

import { useEffect, useRef, useState } from "react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { Icon } from "./Icon";

export interface CameraCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  onCapture: (photo: Blob) => void;
}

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
 * Modal de captura de fotografia via câmara (sem leitura de QR Code), usado
 * para fotografar a refeição no momento em que é registada no sistema.
 */
export function CameraCaptureModal({
  isOpen,
  onClose,
  title,
  description,
  onCapture,
}: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasCamera, setHasCamera] = useState<boolean | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewBlobRef = useRef<Blob | null>(null);

  useEffect(() => {
    if (!isOpen || !videoRef.current) return;
    const videoElement = videoRef.current;

    setError(null);
    setPreviewUrl(null);
    previewBlobRef.current = null;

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
        if (!cancelled) setHasCamera(true);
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
      stream?.getTracks().forEach((track) => track.stop());
      videoElement.srcObject = null;
    };
  }, [isOpen]);

  const handleCapture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        previewBlobRef.current = blob;
        setPreviewUrl(URL.createObjectURL(blob));
      },
      "image/jpeg",
      0.9,
    );
  };

  const handleRetake = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    previewBlobRef.current = null;
  };

  const handleConfirm = () => {
    if (!previewBlobRef.current) return;
    onCapture(previewBlobRef.current);
    handleRetake();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} description={description}>
      <div className="space-y-3">
        <div className="border-module-deep-border relative aspect-square w-full overflow-hidden border bg-black">
          <video
            ref={videoRef}
            className={`h-full w-full object-cover ${previewUrl ? "hidden" : ""}`}
            autoPlay
            muted
            playsInline
          />
          {previewUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt="Pré-visualização da refeição"
              className="h-full w-full object-cover"
            />
          )}
        </div>
        <canvas ref={canvasRef} className="hidden" />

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
            {previewUrl
              ? "Confirme a foto ou tire novamente."
              : "Aponte a câmara para a refeição e capture a foto."}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          {previewUrl ? (
            <>
              <Button type="button" variant="ghost" iconLeft="RotateCcw" onClick={handleRetake}>
                Tirar novamente
              </Button>
              <Button type="button" variant="brand" iconLeft="Check" onClick={handleConfirm}>
                Usar esta foto
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="brand"
              iconLeft="Camera"
              onClick={handleCapture}
              disabled={!hasCamera}
            >
              Capturar foto
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
