"use client";

import React, { useEffect, useState } from "react";
import { Icon } from "@/components/common/Icon";
import { api } from "@/shared/utils/apiClient.util";
import { useI18n } from "@/shared/i18n/I18nProvider";

interface ReportTicketModalProps {
  workstation?: {
    id: string;
    host: string;
    cluster?: { name?: string };
  } | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const CATEGORIES = [
  { value: "PERIPHERALS", label: "Periféricos (Rato, Teclado, Auscultadores)", icon: "MousePointer" },
  { value: "DISPLAY", label: "Ecrã / Monitor / Cabos de Vídeo", icon: "Monitor" },
  { value: "NETWORK", label: "Rede / Internet / Cabo Ethernet", icon: "Globe" },
  { value: "LOGIN_SESSION", label: "Sessão / Conta / Login", icon: "UserCheck" },
  { value: "SYSTEM_SOFTWARE", label: "Software / Sistema Operativo / Apps", icon: "FileCode" },
  { value: "HARDWARE", label: "Hardware / Torre / Componentes", icon: "Cpu" },
  { value: "FURNITURE_POWER", label: "Mobiliário / Tomadas / Energia", icon: "Zap" },
  { value: "OTHER", label: "Outro Problema", icon: "HelpCircle" },
];

const SUBCATEGORIES: Record<string, Array<{ value: string; label: string }>> = {
  PERIPHERALS: [
    { value: "MOUSE", label: "Rato não responde / falha o clique" },
    { value: "KEYBOARD", label: "Teclado / teclas presas ou em falta" },
    { value: "HEADPHONES", label: "Auscultadores / som ou microfone avariado" },
    { value: "USB_PORT", label: "Porta USB não detecta periféricos" },
    { value: "WEBCAM", label: "Câmara / Webcam não funciona" },
  ],
  DISPLAY: [
    { value: "NO_SIGNAL", label: "Sem sinal / ecrã preto" },
    { value: "FLICKERING", label: "Ecrã a piscar / linhas no ecrã" },
    { value: "DEAD_PIXELS", label: "Manchas ou píxeis mortos" },
    { value: "BROKEN_SCREEN", label: "Ecrã danificado ou partido" },
    { value: "CABLE", label: "Cabo de vídeo com mau contacto" },
  ],
  NETWORK: [
    { value: "NO_INTERNET", label: "Sem ligação à rede da 42" },
    { value: "SLOW", label: "Ligação extremamente lenta" },
    { value: "CABLE", label: "Cabo de rede cortado ou solto" },
  ],
  LOGIN_SESSION: [
    { value: "LOGIN_LOOP", label: "Loop no login / volta a pedir credenciais" },
    { value: "SESSION_LOCKED", label: "Sessão bloqueada / ecrã travado" },
    { value: "HOME_FULL", label: "Disco cheio (Home directory full)" },
    { value: "CANNOT_LOGOUT", label: "Não consegue terminar a sessão" },
  ],
  SYSTEM_SOFTWARE: [
    { value: "FROZEN", label: "Sistema bloqueado / sem resposta" },
    { value: "SLOW", label: "Sistema extremamente lento" },
    { value: "MISSING_SOFTWARE", label: "Aplicação ou ferramenta em falta" },
    { value: "UPDATE_STUCK", label: "Actualização bloqueada" },
  ],
  HARDWARE: [
    { value: "NO_POWER", label: "Máquina não liga / sem corrente" },
    { value: "NOISE", label: "Ruído anormal de ventoinhas / estalos" },
    { value: "OVERHEATING", label: "Aquecimento excessivo / desliga-se" },
    { value: "RANDOM_REBOOT", label: "Reinicia aleatoriamente" },
  ],
  FURNITURE_POWER: [
    { value: "CHAIR", label: "Cadeira avariada ou danificada" },
    { value: "DESK", label: "Mesa de trabalho danificada" },
    { value: "POWER_SOCKET", label: "Tomada de energia sem corrente" },
  ],
  OTHER: [],
};

export function ReportTicketModal({
  workstation,
  isOpen,
  onClose,
  onSuccess,
}: ReportTicketModalProps) {
  const { t } = useI18n();

  const [activeWs, setActiveWs] = useState<any>(workstation || null);
  const [clusters, setClusters] = useState<any[]>([]);
  const [selectedClusterId, setSelectedClusterId] = useState<string>("");
  const [clusterWorkstations, setClusterWorkstations] = useState<any[]>([]);
  const [isLoadingWs, setIsLoadingWs] = useState(false);
  const [wsSearch, setWsSearch] = useState("");

  const [category, setCategory] = useState("PERIPHERALS");
  const [subcategory, setSubcategory] = useState("MOUSE");
  const [impact, setImpact] = useState<"BLOCKING" | "PARTIAL">("BLOCKING");
  const [description, setDescription] = useState("");
  const [selectedPhotos, setSelectedPhotos] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sync props
  useEffect(() => {
    if (workstation) {
      setActiveWs(workstation);
    } else {
      setActiveWs(null);
    }
  }, [workstation, isOpen]);

  // Load clusters if no workstation passed
  useEffect(() => {
    if (!isOpen || workstation) return;
    api
      .get("/api/v1/workstations/clusters")
      .then((res) => {
        const list = res.data?.data || [];
        setClusters(list);
        if (list.length > 0 && !selectedClusterId) {
          setSelectedClusterId(list[0].id);
        }
      })
      .catch(console.error);
  }, [isOpen, workstation, selectedClusterId]);

  // Load workstations for selected cluster
  useEffect(() => {
    if (!isOpen || workstation || !selectedClusterId) return;
    setIsLoadingWs(true);
    api
      .get(`/api/v1/workstations/clusters/${selectedClusterId}/map`)
      .then((res) => {
        const wsList = res.data?.data?.workstations || [];
        setClusterWorkstations(wsList);
      })
      .catch(console.error)
      .finally(() => setIsLoadingWs(false));
  }, [isOpen, workstation, selectedClusterId]);

  if (!isOpen) return null;

  const handleCategoryChange = (cat: string) => {
    setCategory(cat);
    const subList = SUBCATEGORIES[cat];
    if (subList && subList.length > 0) {
      setSubcategory(subList[0].value);
    } else {
      setSubcategory("");
    }
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files).slice(0, 3);
      setSelectedPhotos(files);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWs?.id) {
      setErrorMessage(t("Por favor selecciona o posto com problema."));
      return;
    }

    if (category === "OTHER" && !description.trim()) {
      setErrorMessage(t("Por favor descreve o problema quando a categoria é 'Outro'."));
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("category", category);
      if (subcategory && subcategory.trim() && category !== "OTHER") {
        formData.append("subcategory", subcategory);
      }
      formData.append("impact", impact);
      if (description.trim()) {
        formData.append("description", description.trim());
      }
      selectedPhotos.forEach((file) => {
        formData.append("photos", file);
      });

      await api.post(`/api/v1/workstations/${activeWs.id}/tickets`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        "Não foi possível registar o problema. Verifica se o posto já tem este problema aberto.";
      setErrorMessage(Array.isArray(msg) ? msg.join(", ") : typeof msg === "string" ? msg : JSON.stringify(msg));
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredWorkstations = clusterWorkstations.filter((w) =>
    w.host.toLowerCase().includes(wsSearch.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fade-in">
      <div className="relative w-full max-w-lg bg-surface border border-purple-dark rounded-sm shadow-2xl p-4 sm:p-6 text-ink overflow-y-auto max-h-[90dvh]">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b border-lavender/30 pb-3 mb-4">
          <div className="min-w-0">
            <h3 className="font-heading font-black text-lg uppercase tracking-tight text-purple-deep flex items-center gap-2">
              <Icon name="AlertTriangle" size="sm" className="text-turquoise" />
              <span>{t("Reportar Problema")}</span>
            </h3>
            {activeWs ? (
              <p className="text-xs text-gray mt-0.5 font-mono break-words">
                Posto: <strong className="text-purple-deep">{activeWs.host}</strong>
                {activeWs.cluster?.name && ` • ${activeWs.cluster.name}`}
                {!workstation && (
                  <button
                    type="button"
                    onClick={() => setActiveWs(null)}
                    className="ml-2 text-purple hover:underline text-[11px]"
                  >
                    ({t("Mudar")})
                  </button>
                )}
              </p>
            ) : (
              <p className="text-xs text-gray mt-0.5">
                {t("Selecciona o posto onde encontraste anomalia")}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="shrink-0 p-1 text-gray hover:text-purple-deep rounded-sm transition-colors"
          >
            <Icon name="X" size="sm" />
          </button>
        </div>

        {errorMessage && (
          <div className="mb-4 p-3 rounded-sm bg-red-500/10 border border-red-500/30 text-xs text-red-600 font-bold">
            {errorMessage}
          </div>
        )}

        {/* Workstation Picker if not selected */}
        {!activeWs ? (
          <div className="space-y-4 text-xs">
            <div>
              <label className="block text-[11px] font-black uppercase text-gray mb-1.5">
                {t("1. Escolhe o Cluster")}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {clusters.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedClusterId(c.id);
                      setWsSearch("");
                    }}
                    className={`p-2.5 rounded-sm border text-left transition-all ${
                      selectedClusterId === c.id
                        ? "bg-purple/10 border-purple text-purple-deep font-black shadow-xs"
                        : "bg-surface border-lavender/30 text-gray hover:border-gray-400 font-medium"
                    }`}
                  >
                    <div className="font-bold text-xs uppercase">{c.name}</div>
                    <div className="text-[10px] text-gray mt-0.5">{c.totalWorkstations || 0} postos</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[11px] font-black uppercase text-gray">
                  {t("2. Escolhe o Posto / Computador")}
                </label>
                <span className="text-[10px] text-gray font-mono">
                  {filteredWorkstations.length} postos
                </span>
              </div>
              <input
                type="text"
                placeholder={t("Filtrar por host (ex: c1r2s3)...")}
                value={wsSearch}
                onChange={(e) => setWsSearch(e.target.value)}
                className="w-full bg-surface border border-lavender/40 px-3 py-2 rounded-sm text-xs text-ink placeholder:text-gray/50 focus:border-purple outline-hidden mb-2"
              />

              {isLoadingWs ? (
                <div className="flex justify-center p-6">
                  <Icon name="Loader2" size="sm" className="animate-spin text-purple" />
                </div>
              ) : (
                <div className="max-h-48 overflow-y-auto border border-lavender/30 rounded-sm p-1.5 grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                  {filteredWorkstations.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        const cluster = clusters.find((c) => c.id === selectedClusterId);
                        setActiveWs({
                          id: w.id,
                          host: w.host,
                          cluster: cluster ? { name: cluster.name } : undefined,
                        });
                      }}
                      className="p-1.5 rounded-xs border border-lavender/20 text-center font-mono text-xs font-bold bg-lavender/10 hover:bg-purple hover:text-white hover:border-purple transition-colors"
                    >
                      {w.host}
                    </button>
                  ))}
                  {filteredWorkstations.length === 0 && (
                    <div className="col-span-full py-4 text-center text-gray text-xs">
                      {t("Nenhum posto encontrado.")}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {/* Impact Selector */}
            <div>
              <label className="block text-[11px] font-black uppercase text-gray mb-1.5">
                {t("Consegues usar a máquina para estudar?")}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setImpact("BLOCKING")}
                  className={`p-3 rounded-sm border text-left transition-all ${
                    impact === "BLOCKING"
                      ? "bg-red-500/10 border-red-500 text-red-600 font-bold shadow-xs"
                      : "bg-surface border-lavender/30 text-gray hover:border-gray-400"
                  }`}
                >
                  <div className="font-black text-xs uppercase flex items-center gap-1.5">
                    <span className="w-2 h-2 shrink-0 rounded-full bg-red-500" />
                    {t("Não (Bloqueante)")}
                  </div>
                  <p className="text-[10px] text-gray mt-1 font-normal">
                    {t("A máquina fica indisponível para outros colegas no mapa.")}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setImpact("PARTIAL")}
                  className={`p-3 rounded-sm border text-left transition-all ${
                    impact === "PARTIAL"
                      ? "bg-amber-500/10 border-amber-500 text-amber-700 font-bold shadow-xs"
                      : "bg-surface border-lavender/30 text-gray hover:border-gray-400"
                  }`}
                >
                  <div className="font-black text-xs uppercase flex items-center gap-1.5">
                    <span className="w-2 h-2 shrink-0 rounded-full bg-amber-500" />
                    {t("Sim, com limitação")}
                  </div>
                  <p className="text-[10px] text-gray mt-1 font-normal">
                    {t("Dá para usar, mas tem um defeito que o staff deve reparar.")}
                  </p>
                </button>
              </div>
            </div>

            {/* Category */}
            <div>
              <label className="block text-[11px] font-black uppercase text-gray mb-1.5">
                {t("Categoria")}
              </label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full bg-surface border border-lavender/40 px-3 py-2 rounded-sm text-xs text-ink focus:border-purple outline-hidden font-bold"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Subcategory */}
            {SUBCATEGORIES[category] && SUBCATEGORIES[category].length > 0 && (
              <div>
                <label className="block text-[11px] font-black uppercase text-gray mb-1.5">
                  {t("Subcategoria específica")}
                </label>
                <select
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  className="w-full bg-surface border border-lavender/40 px-3 py-2 rounded-sm text-xs text-ink focus:border-purple outline-hidden"
                >
                  {SUBCATEGORIES[category].map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Description */}
            <div>
              <label className="block text-[11px] font-black uppercase text-gray mb-1.5">
                {category === "OTHER"
                  ? t("Descrição do problema (obrigatória)")
                  : t("Descrição adicional (opcional)")}
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  category === "OTHER"
                    ? t("Descreve detalhadamente o problema encontrado...")
                    : t("Descreve o que acontece para ajudar o staff a resolver mais rápido...")
                }
                className="w-full bg-surface border border-lavender/40 p-2.5 rounded-sm text-xs text-ink placeholder:text-gray/50 focus:border-purple outline-hidden"
              />
            </div>

            {/* Photo attachment */}
            <div>
              <label className="block text-[11px] font-black uppercase text-gray mb-1.5">
                {t("Anexar foto da avaria (máx. 3 fotos)")}
              </label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                multiple
                onChange={handlePhotoSelect}
                className="w-full text-xs text-gray file:mr-3 file:py-1.5 file:px-3 file:rounded-sm file:border-0 file:text-xs file:font-black file:bg-lavender file:text-purple hover:file:bg-purple hover:file:text-white transition-all cursor-pointer"
              />
              {selectedPhotos.length > 0 && (
                <p className="mt-1 text-[11px] text-purple font-mono">
                  {selectedPhotos.length} {t("foto(s) seleccionada(s)")}
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-lavender/30">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-lavender/40 text-gray hover:text-purple-deep rounded-sm font-black text-xs uppercase transition-colors"
              >
                {t("Cancelar")}
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 bg-purple text-white hover:bg-purple-deep rounded-sm font-black text-xs uppercase tracking-wider transition-all disabled:opacity-50 flex items-center gap-2"
              >
                {isSubmitting && <Icon name="Loader2" size="xs" className="animate-spin text-turquoise" />}
                <span>{t("Enviar Reporte")}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
