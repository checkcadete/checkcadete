"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

const LOGO_SRC = "/42logo.png";

let logoPromise: Promise<HTMLImageElement> | null = null;

const loadLogo = (): Promise<HTMLImageElement> => {
  if (!logoPromise) {
    logoPromise = new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Não foi possível carregar o logótipo 42 Luanda."));
      image.src = LOGO_SRC;
    });
  }
  return logoPromise;
};

export interface GenerateQrCodeOptions {
  size?: number;
  logoScale?: number;
}

// Cache em memória por payload — evita reprocessar o mesmo QR Code em
// re-renders (ex.: reabrir o mesmo modal) ou em exportações em lote.
const qrCache = new Map<string, Promise<string>>();

const renderQrCodeWithLogo = async (
  data: string,
  size: number,
  logoScale: number,
): Promise<string> => {
  const canvas = document.createElement("canvas");
  await QRCode.toCanvas(canvas, data, {
    width: size,
    margin: 2,
    errorCorrectionLevel: "H",
    color: { dark: "#1B0B3F", light: "#FFFFFF" },
  });

  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas.toDataURL("image/png");

  const logo = await loadLogo();
  const logoSize = size * logoScale;
  const x = (size - logoSize) / 2;
  const y = (size - logoSize) / 2;
  const padding = logoSize * 0.16;

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(x - padding, y - padding, logoSize + padding * 2, logoSize + padding * 2);

  const aspect = logo.naturalWidth / logo.naturalHeight;
  const drawWidth = aspect >= 1 ? logoSize : logoSize * aspect;
  const drawHeight = aspect >= 1 ? logoSize / aspect : logoSize;
  ctx.drawImage(
    logo,
    x + (logoSize - drawWidth) / 2,
    y + (logoSize - drawHeight) / 2,
    drawWidth,
    drawHeight,
  );

  return canvas.toDataURL("image/png");
};

/**
 * Gera um QR Code real (biblioteca `qrcode`, correção de erro alta) com o
 * logótipo da 42 Luanda sobreposto no centro, a partir dos dados dinâmicos
 * fornecidos (ex.: identificador do participante/cadete + token).
 */
export function generateQrCodeDataUrl(
  data: string,
  { size = 320, logoScale = 0.22 }: GenerateQrCodeOptions = {},
): Promise<string> {
  const cacheKey = `${size}:${logoScale}:${data}`;
  let cached = qrCache.get(cacheKey);
  if (!cached) {
    cached = renderQrCodeWithLogo(data, size, logoScale);
    qrCache.set(cacheKey, cached);
  }
  return cached;
}

/**
 * Hook de conveniência para gerar/atualizar a imagem do QR Code sempre que
 * os dados dinâmicos mudarem (ex.: outro participante selecionado, ou
 * token regenerado).
 */
export function useQrCodeImage(data: string | null, options?: GenerateQrCodeOptions) {
  // O resultado guarda a par o `data` que o gerou, para que uma mudança de
  // participante/token invalide a imagem antiga sem precisar de um segundo
  // setState síncrono no efeito.
  const [result, setResult] = useState<{ forData: string | null; dataUrl: string | null }>({
    forData: null,
    dataUrl: null,
  });
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!data) return;
    let cancelled = false;
    const run = async () => {
      setIsLoading(true);
      try {
        const url = await generateQrCodeDataUrl(data, options);
        if (!cancelled) setResult({ forData: data, dataUrl: url });
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  return { dataUrl: result.forData === data ? result.dataUrl : null, isLoading };
}
