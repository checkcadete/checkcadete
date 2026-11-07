"use client";

import React, { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Icon } from "@/components/common/Icon";
import { useAuth } from "@/shared/hooks/useAuth";
import { getMyQrCode } from "@/shared/api/generated/utilizadores/utilizadores";
import { generateCadetCardPdf } from "@/lib/cadetPdfGenerator";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { WorkstationQrScannerModal } from "@/components/cadet/workstations/WorkstationQrScannerModal";
import { resolveAvatarUrl } from "@/shared/utils/avatar.utils";

const blobToDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

// A resposta de erro vem como Blob (responseType: "blob"); extrai a mensagem JSON da API
const getQrErrorMessage = async (error: unknown) => {
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  if (data instanceof Blob) {
    try {
      const body = JSON.parse(await data.text());
      if (body?.message) return Array.isArray(body.message) ? body.message.join(" ") : body.message;
    } catch {
      // resposta sem JSON
    }
  }
  return null;
};

export default function CadetQRCodePage() {
  const { user, isAuthenticated } = useAuth();
  const { t } = useI18n();
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [profileImgData, setProfileImgData] = useState<string | null>(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  // O QR Code é gerado e criptografado no backend; aqui apenas se mostra a imagem
  const qrQuery = useQuery({
    queryKey: ["myQrCode"],
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
    queryFn: async ({ signal }) => {
      try {
        const blob = await getMyQrCode(undefined, signal);
        return await blobToDataUrl(blob);
      } catch (error) {
        throw new Error((await getQrErrorMessage(error)) ?? "");
      }
    },
  });

  const qrDataUrl = qrQuery.data ?? null;

  // Pre-load profile image as base64 so jsPDF can embed it reliably
  useEffect(() => {
    const src = resolveAvatarUrl(user?.imageUrl);
    if (!src) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext("2d")?.drawImage(img, 0, 0);
      try {
        setProfileImgData(c.toDataURL("image/jpeg"));
      } catch {
        // taint error — skip image in PDF
      }
    };
    img.src = src;
  }, [user?.imageUrl]);

  // O CDN da Intra pode recusar o pedido (403); nesse caso mostramos a inicial.
  const [failedAvatar, setFailedAvatar] = React.useState<string | null>(null);

  if (!user) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin text-purple">
          <Icon name="Loader2" size="xl" />
        </div>
      </div>
    );
  }

  const handleDownloadPdf = async () => {
    if (!qrDataUrl) return;

    setIsExporting(true);
    setExportError(null);
    try {
      await generateCadetCardPdf({
        displayName: user.displayName || user.login,
        login: user.login,
        role: user.role,
        intraId: user.intraId,
        profileImgData,
        qrDataUrl,
      });
    } catch (err) {
      console.error("Erro ao gerar PDF:", err);
      setExportError(t("Não foi possível gerar o PDF."));
    } finally {
      setIsExporting(false);
    }
  };

  const showAvatar = !!user.imageUrl && user.imageUrl !== failedAvatar;

  return (
    <div className="animate-fade-in space-y-8 max-w-lg mx-auto pb-10">
      {/* Header / card topo estilo minimalista com cor lavanda #b9aef0 */}
      <div className="relative overflow-hidden border border-lavender/40 bg-purple p-4 sm:p-6 text-white shadow-xl rounded-sm">
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5 opacity-90" />
        <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-lavender" />
        <div className="pointer-events-none absolute inset-0 opacity-25 bg-[linear-gradient(115deg,transparent_40%,#b9aef0_40%,#b9aef0_60%,transparent_60%)]" />

        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-heading font-black tracking-tight uppercase flex items-center justify-start gap-2">
              <span className="text-lavender">_</span>
              {t("Cartão Digital")}
            </h1>
            <p className="mt-1 text-sm text-lavender/90 max-w-sm">
              {t("Gere o documento PDF minimalista ou exiba o código no check-in da 42 Luanda.")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsScannerOpen(true)}
              className="flex shrink-0 items-center justify-center gap-2 px-4 py-2.5 bg-turquoise text-purple-deep font-black tracking-wide uppercase text-xs rounded-sm shadow hover:bg-white transition-colors cursor-pointer"
            >
              <Icon name="Camera" size="sm" />
              {t("Escanear Posto")}
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExporting || !qrDataUrl}
              className="flex shrink-0 items-center justify-center gap-2 px-4 py-2.5 bg-lavender text-purple-deep font-black tracking-wide uppercase text-xs rounded-sm shadow hover:bg-white disabled:opacity-70 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {isExporting ? (
                <Icon name="Loader2" size="sm" className="animate-spin" />
              ) : (
                <Icon name="Download" size="sm" />
              )}
              {t("Baixar PDF")}
            </button>
          </div>
        </div>
        {exportError && (
          <p className="relative z-10 mt-3 text-xs font-bold text-rose-200">{exportError}</p>
        )}
      </div>

      {/* Card visual QR */}
      <div className="bg-purple text-white shadow-2xl rounded-sm relative overflow-hidden clip-42-corner-lg lg:clip-none">
        <div className="bg-42-stripe h-1.5 w-full" />
        <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-turquoise" />
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{
            background:
              "linear-gradient(115deg, transparent 40%, var(--color-purple-dark) 40%, var(--color-purple-dark) 60%, transparent 60%)",
          }}
        />

        <div className="relative z-10 p-4 sm:p-8 space-y-8">
          {/* Profile row */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <span className="text-xs font-extrabold tracking-[0.2em] text-turquoise uppercase">
                {t("Escola 42")}
              </span>
              <h2 className="font-heading font-black text-2xl sm:text-3xl text-white uppercase mt-1 break-words">
                {user.displayName || user.login}
              </h2>
              <p className="font-mono text-xs text-lavender">
                @{user.login} • {t("Nível {role}", { role: user.role === "STUDENT" ? t("Cadete") : user.role })}
              </p>
            </div>
            {showAvatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={resolveAvatarUrl(user.imageUrl)!}
                alt={user.login}
                onError={() => setFailedAvatar(user.imageUrl)}
                className="w-16 h-16 object-cover border-2 border-turquoise rounded-sm shadow-lg mx-auto sm:mx-0"
              />
            ) : (
              <div className="w-16 h-16 bg-purple-dark flex items-center justify-center border-2 border-turquoise rounded-sm shadow-lg flex-shrink-0">
                <Icon name="User" size="lg" className="text-lavender" />
              </div>
            )}
          </div>

          {/* QR Code (imagem gerada pelo backend) */}
          <div className="bg-white p-4 sm:p-6 shadow-inner rounded-sm flex flex-col items-center space-y-4">
            <div className="p-2 flex items-center justify-center select-none border-4 border-turquoise rounded-sm bg-white w-full max-w-[232px] aspect-square">
              {qrQuery.isLoading ? (
                <div className="w-full h-full bg-lavender/20 animate-pulse rounded-sm" />
              ) : qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrDataUrl}
                  alt={t("QR Code de {login}", { login: user.login })}
                  width={208}
                  height={208}
                  className="w-full h-full object-contain [image-rendering:pixelated]"
                  draggable={false}
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-3 text-center px-3">
                  <Icon name="QrCode" size="xl" className="text-lavender" />
                  <p className="text-xs text-[#8a8a96]">
                    {qrQuery.error?.message || t("Não foi possível carregar o teu QR Code.")}
                  </p>
                  <button
                    type="button"
                    onClick={() => qrQuery.refetch()}
                    disabled={qrQuery.isFetching}
                    className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase text-[#5b0fe0] disabled:opacity-50"
                  >
                    <Icon
                      name="RefreshCw"
                      size="xs"
                      className={qrQuery.isFetching ? "animate-spin" : ""}
                    />
                    {t("Tentar de novo")}
                  </button>
                </div>
              )}
            </div>
            <p className="font-mono text-[10px] text-[#5b0fe0] font-bold text-center uppercase tracking-widest bg-lavender/20 px-3 py-1 rounded">
              {t("Válido para refeição e eventos")}
            </p>
            <span className="font-mono text-[9px] text-[#8a8a96] block font-bold text-center">
              ID: {user.intraId}
            </span>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-start font-mono text-xs text-lavender pt-2">
            <span className="font-bold">42 LUANDA</span>
          </div>
        </div>
      </div>

      <WorkstationQrScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
      />
    </div>
  );
}
