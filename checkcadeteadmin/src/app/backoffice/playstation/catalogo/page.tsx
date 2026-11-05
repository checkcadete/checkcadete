"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/ui/Toast";
import {
  PlaystationHeader,
  usePsCanManage,
  usePsTimeZone,
} from "@/components/playstation/PlaystationShared";
import {
  createBlackout,
  createConsole,
  createGame,
  deleteBlackout,
  fetchBlackouts,
  fetchConsoles,
  fetchGames,
  updateConsole,
  updateGame,
} from "@/lib/playstation/client";
import {
  errorMessage,
  formatLuanda,
  formatLuandaDate,
  formatLuandaTime,
  toApiDateTime,
  todayLuanda,
} from "@/lib/playstation/format";
import type { PsBlackout, PsConsole, PsGame } from "@/lib/playstation/types";

type CatalogTab = "consoles" | "games" | "blackouts";

export default function CatalogoPage() {
  const canManage = usePsCanManage();
  const timeZone = usePsTimeZone();
  const [activeTab, setActiveTab] = useState<CatalogTab>("consoles");
  const [consoles, setConsoles] = useState<PsConsole[]>([]);
  const [games, setGames] = useState<PsGame[]>([]);
  const [blackouts, setBlackouts] = useState<PsBlackout[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modais de Consola
  const [consoleModalOpen, setConsoleModalOpen] = useState(false);
  const [editingConsole, setEditingConsole] = useState<PsConsole | null>(null);
  const [consoleName, setConsoleName] = useState("");
  const [consoleNotes, setConsoleNotes] = useState("");
  const [consoleError, setConsoleError] = useState<string | null>(null);
  const [isSubmittingConsole, setIsSubmittingConsole] = useState(false);

  // Modal de Jogo
  const [gameModalOpen, setGameModalOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<PsGame | null>(null);
  const [gameTitle, setGameTitle] = useState("");
  const [gameCategory, setGameCategory] = useState("");
  const [gamePegi, setGamePegi] = useState("");
  const [gameMaxPlayers, setGameMaxPlayers] = useState("2");
  const [gameDesc, setGameDesc] = useState("");
  const [gameError, setGameError] = useState<string | null>(null);
  const [isSubmittingGame, setIsSubmittingGame] = useState(false);

  // Modal de Período Bloqueado
  const [blackoutModalOpen, setBlackoutModalOpen] = useState(false);
  const [blackoutStartDate, setBlackoutStartDate] = useState(todayLuanda());
  const [blackoutStartTime, setBlackoutStartTime] = useState("08:00");
  const [blackoutEndDate, setBlackoutEndDate] = useState(todayLuanda());
  const [blackoutEndTime, setBlackoutEndTime] = useState("17:00");
  const [blackoutReason, setBlackoutReason] = useState("");
  const [blackoutError, setBlackoutError] = useState<string | null>(null);
  const [isSubmittingBlackout, setIsSubmittingBlackout] = useState(false);

  const [toastMessage, setToastMessage] = useState<{
    title: string;
    variant: "success" | "error" | "warning";
  } | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [consData, gamesData, blackData] = await Promise.all([
        fetchConsoles(),
        fetchGames(),
        fetchBlackouts(),
      ]);
      setConsoles(consData);
      setGames(gamesData);
      setBlackouts(blackData);
    } catch (err) {
      setError(errorMessage(err, "Falha ao carregar catálogo."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadData();
    });
    return () => {
      cancelled = true;
    };
  }, [loadData]);

  /* ==================== Ações de Consola ==================== */
  const handleSaveConsole = async () => {
    if (!consoleName.trim()) {
      setConsoleError("O nome da consola é obrigatório.");
      return;
    }
    setIsSubmittingConsole(true);
    setConsoleError(null);
    try {
      if (editingConsole) {
        // Na edição envia-se sempre as notas: vazio = null, para as limpar
        await updateConsole(editingConsole.id, {
          name: consoleName.trim(),
          notes: consoleNotes.trim() || null,
        });
        setToastMessage({ title: "Consola actualizada com sucesso.", variant: "success" });
      } else {
        await createConsole({
          name: consoleName.trim(),
          notes: consoleNotes.trim() || undefined,
        });
        setToastMessage({ title: "Consola adicionada com sucesso.", variant: "success" });
      }
      setConsoleModalOpen(false);
      void loadData();
    } catch (err) {
      setConsoleError(errorMessage(err, "Falha ao gravar consola."));
    } finally {
      setIsSubmittingConsole(false);
    }
  };

  const handleToggleConsoleActive = async (c: PsConsole) => {
    const nextState = !c.active;
    if (
      !nextState &&
      !confirm(
        `Desactivar a consola "${c.name}"? As reservas futuras desta consola serão canceladas automaticamente.`,
      )
    ) {
      return;
    }
    try {
      const res = await updateConsole(c.id, { active: nextState });
      const cancelMsg =
        res.cancelledReservations > 0
          ? ` ${res.cancelledReservations} reserva(s) cancelada(s).`
          : "";
      setToastMessage({
        title: `Consola ${nextState ? "activada" : "desactivada"} com sucesso.${cancelMsg}`,
        variant: "success",
      });
      void loadData();
    } catch (err) {
      setToastMessage({
        title: errorMessage(err, "Falha ao alterar estado da consola."),
        variant: "error",
      });
    }
  };

  /* ==================== Ações de Jogo ==================== */
  const handleSaveGame = async () => {
    if (!gameTitle.trim()) {
      setGameError("O título do jogo é obrigatório.");
      return;
    }
    setIsSubmittingGame(true);
    setGameError(null);
    try {
      const payload = {
        title: gameTitle.trim(),
        category: gameCategory.trim() || undefined,
        pegiRating: gamePegi ? Number(gamePegi) : undefined,
        maxPlayers: gameMaxPlayers ? Number(gameMaxPlayers) : undefined,
        description: gameDesc.trim() || undefined,
      };

      if (editingGame) {
        // Na edição os campos opcionais vazios são enviados como null, para limpar o valor
        await updateGame(editingGame.id, {
          ...payload,
          category: gameCategory.trim() || null,
          pegiRating: gamePegi ? Number(gamePegi) : null,
          description: gameDesc.trim() || null,
        });
        setToastMessage({ title: "Jogo actualizado com sucesso.", variant: "success" });
      } else {
        await createGame(payload);
        setToastMessage({ title: "Jogo aprovado e adicionado ao catálogo.", variant: "success" });
      }
      setGameModalOpen(false);
      void loadData();
    } catch (err) {
      setGameError(errorMessage(err, "Falha ao gravar jogo."));
    } finally {
      setIsSubmittingGame(false);
    }
  };

  const handleToggleGameActive = async (g: PsGame) => {
    const nextState = !g.active;
    try {
      await updateGame(g.id, { active: nextState });
      setToastMessage({
        title: `Jogo ${nextState ? "activado" : "retirado do catálogo"}.`,
        variant: "success",
      });
      void loadData();
    } catch (err) {
      setToastMessage({
        title: errorMessage(err, "Falha ao alterar estado do jogo."),
        variant: "error",
      });
    }
  };

  /* ==================== Ações de Período Bloqueado ==================== */
  const handleCreateBlackout = async () => {
    if (!blackoutStartDate || !blackoutEndDate || !blackoutReason.trim()) {
      setBlackoutError("Todos os campos do período bloqueado são obrigatórios.");
      return;
    }

    const startsAt = toApiDateTime(blackoutStartDate, blackoutStartTime || "08:00", timeZone);
    const endsAt = toApiDateTime(blackoutEndDate, blackoutEndTime || "17:00", timeZone);

    if (new Date(startsAt) >= new Date(endsAt)) {
      setBlackoutError("A data e hora de início deve ser anterior ao fim.");
      return;
    }

    setIsSubmittingBlackout(true);
    setBlackoutError(null);
    try {
      const res = await createBlackout({
        startsAt,
        endsAt,
        reason: blackoutReason.trim(),
      });
      const cancelMsg =
        res.cancelledReservations > 0
          ? ` ${res.cancelledReservations} reserva(s) que coincidiam com o período foram canceladas.`
          : "";
      setToastMessage({
        title: `Período bloqueado com sucesso.${cancelMsg}`,
        variant: "success",
      });
      setBlackoutModalOpen(false);
      void loadData();
    } catch (err) {
      setBlackoutError(errorMessage(err, "Falha ao bloquear período."));
    } finally {
      setIsSubmittingBlackout(false);
    }
  };

  const handleDeleteBlackout = async (id: string) => {
    if (
      !confirm(
        "Remover este período bloqueado? Nota: as reservas canceladas anteriormente não serão repostas.",
      )
    ) {
      return;
    }
    try {
      await deleteBlackout(id);
      setToastMessage({ title: "Período de bloqueio removido.", variant: "success" });
      void loadData();
    } catch (err) {
      setToastMessage({
        title: errorMessage(err, "Falha ao remover período bloqueado."),
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PlaystationHeader
        title="Catálogo & Bloqueios"
        description="Gestão de consolas PlayStation, catálogo de jogos aprovados (Art. 6.º) e períodos bloqueados para exames e eventos (Art. 4.º-e)."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadData()}
            isLoading={isLoading}
            iconLeft="RefreshCw"
          >
            Actualizar
          </Button>
        }
      />

      {/* Navegação entre Separadores do Catálogo */}
      <div className="border-border flex gap-2 overflow-x-auto border-b text-xs font-black uppercase">
        <button
          type="button"
          onClick={() => setActiveTab("consoles")}
          className={`flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-4 py-2.5 whitespace-nowrap transition-colors ${
            activeTab === "consoles"
              ? "text-text-primary border-[#2E75FF]"
              : "text-text-secondary hover:text-text-primary border-transparent"
          }`}
        >
          <Icon name="Gamepad2" size="xs" />
          Consolas ({consoles.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("games")}
          className={`flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-4 py-2.5 whitespace-nowrap transition-colors ${
            activeTab === "games"
              ? "text-text-primary border-[#2E75FF]"
              : "text-text-secondary hover:text-text-primary border-transparent"
          }`}
        >
          <Icon name="Disc" size="xs" />
          Jogos Aprovados ({games.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("blackouts")}
          className={`flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-4 py-2.5 whitespace-nowrap transition-colors ${
            activeTab === "blackouts"
              ? "text-text-primary border-[#2E75FF]"
              : "text-text-secondary hover:text-text-primary border-transparent"
          }`}
        >
          <Icon name="ShieldBan" size="xs" />
          Períodos Bloqueados ({blackouts.length})
        </button>
      </div>

      {/* Erro */}
      {error && (
        <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-4 text-xs font-semibold text-red-500">
          <Icon name="AlertCircle" size="sm" />
          <span>{error}</span>
        </div>
      )}

      {/* ========================================================= */}
      {/* SEPARADOR 1: CONSOLAS */}
      {/* ========================================================= */}
      {activeTab === "consoles" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-text-muted text-xs">
              As reservas são sempre feitas por consola. Pelo menos uma consola deve estar activa.
            </span>
            {canManage && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setEditingConsole(null);
                  setConsoleName("");
                  setConsoleNotes("");
                  setConsoleError(null);
                  setConsoleModalOpen(true);
                }}
                iconLeft="Plus"
              >
                Adicionar Consola
              </Button>
            )}
          </div>

          <div className="border-border bg-surface overflow-x-auto border">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-border border-b-2 bg-[#0F274A] text-white">
                  <th className="px-4 py-3 font-black tracking-wider uppercase">Nome da Consola</th>
                  <th className="px-4 py-3 font-black tracking-wider uppercase">
                    Notas & Localização
                  </th>
                  <th className="px-4 py-3 font-black tracking-wider uppercase">Estado</th>
                  <th className="px-4 py-3 text-right font-black tracking-wider uppercase">
                    Acções
                  </th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {consoles.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-text-muted py-8 text-center">
                      Nenhuma consola registada.
                    </td>
                  </tr>
                ) : (
                  consoles.map((c) => (
                    <tr key={c.id} className="hover:bg-secondary/30">
                      <td className="text-text-primary flex items-center gap-2 px-4 py-3 font-black uppercase">
                        <Icon name="Gamepad2" size="sm" className="text-[#2E75FF]" />
                        <span>{c.name}</span>
                      </td>
                      <td className="text-text-secondary px-4 py-3">{c.notes || "—"}</td>
                      <td className="px-4 py-3">
                        <Badge variant={c.active ? "success" : "error"} size="sm">
                          {c.active ? "Activa" : "Desactivada"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canManage && (
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingConsole(c);
                                setConsoleName(c.name);
                                setConsoleNotes(c.notes || "");
                                setConsoleError(null);
                                setConsoleModalOpen(true);
                              }}
                              iconLeft="Edit"
                            >
                              Editar
                            </Button>
                            <Button
                              variant={c.active ? "destructive" : "secondary"}
                              size="sm"
                              onClick={() => handleToggleConsoleActive(c)}
                            >
                              {c.active ? "Desactivar" : "Activar"}
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* SEPARADOR 2: JOGOS */}
      {/* ========================================================= */}
      {activeTab === "games" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-text-muted text-xs">
              Catálogo de jogos aprovados (Art. 6.º). Jogos inactivos deixam de estar disponíveis
              para reserva.
            </span>
            {canManage && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setEditingGame(null);
                  setGameTitle("");
                  setGameCategory("");
                  setGamePegi("3");
                  setGameMaxPlayers("2");
                  setGameDesc("");
                  setGameError(null);
                  setGameModalOpen(true);
                }}
                iconLeft="Plus"
              >
                Aprovar Novo Jogo
              </Button>
            )}
          </div>

          <div className="border-border bg-surface overflow-x-auto border">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-border border-b-2 bg-[#0F274A] text-white">
                  <th className="px-4 py-3 font-black tracking-wider uppercase">Título</th>
                  <th className="px-4 py-3 font-black tracking-wider uppercase">Categoria</th>
                  <th className="px-4 py-3 font-black tracking-wider uppercase">PEGI</th>
                  <th className="px-4 py-3 font-black tracking-wider uppercase">Jogadores</th>
                  <th className="px-4 py-3 font-black tracking-wider uppercase">Estado</th>
                  <th className="px-4 py-3 text-right font-black tracking-wider uppercase">
                    Acções
                  </th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {games.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-text-muted py-8 text-center">
                      Nenhum jogo no catálogo.
                    </td>
                  </tr>
                ) : (
                  games.map((g) => (
                    <tr key={g.id} className="hover:bg-secondary/30">
                      <td className="text-text-primary px-4 py-3 font-bold">{g.title}</td>
                      <td className="text-text-secondary px-4 py-3">{g.category || "Geral"}</td>
                      <td className="px-4 py-3 font-mono font-bold">
                        {g.pegiRating ? `PEGI ${g.pegiRating}` : "—"}
                      </td>
                      <td className="px-4 py-3 font-mono">
                        {g.maxPlayers ? `Até ${g.maxPlayers}` : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={g.active ? "success" : "outline"} size="sm">
                          {g.active ? "No Catálogo" : "Retirado"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canManage && (
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingGame(g);
                                setGameTitle(g.title);
                                setGameCategory(g.category || "");
                                setGamePegi(g.pegiRating ? String(g.pegiRating) : "");
                                setGameMaxPlayers(g.maxPlayers ? String(g.maxPlayers) : "2");
                                setGameDesc(g.description || "");
                                setGameError(null);
                                setGameModalOpen(true);
                              }}
                              iconLeft="Edit"
                            >
                              Editar
                            </Button>
                            <Button
                              variant={g.active ? "destructive" : "secondary"}
                              size="sm"
                              onClick={() => handleToggleGameActive(g)}
                            >
                              {g.active ? "Retirar" : "Activar"}
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* SEPARADOR 3: PERÍODOS BLOQUEADOS */}
      {/* ========================================================= */}
      {activeTab === "blackouts" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-text-muted text-xs">
              Bloqueios para exames e eventos obrigatórios (Art. 4.º-e). Cancela reservas que
              coincidam com o período.
            </span>
            {canManage && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  setBlackoutStartDate(todayLuanda());
                  setBlackoutStartTime("08:00");
                  setBlackoutEndDate(todayLuanda());
                  setBlackoutEndTime("17:00");
                  setBlackoutReason("");
                  setBlackoutError(null);
                  setBlackoutModalOpen(true);
                }}
                iconLeft="ShieldBan"
              >
                Bloquear Período
              </Button>
            )}
          </div>

          <div className="border-border bg-surface overflow-x-auto border">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-border border-b-2 bg-[#0F274A] text-white">
                  <th className="px-4 py-3 font-black tracking-wider uppercase">
                    Período de Bloqueio
                  </th>
                  <th className="px-4 py-3 font-black tracking-wider uppercase">
                    Motivo (Visível ao cadete)
                  </th>
                  <th className="px-4 py-3 font-black tracking-wider uppercase">Criado em</th>
                  <th className="px-4 py-3 text-right font-black tracking-wider uppercase">
                    Acção
                  </th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {blackouts.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-text-muted py-8 text-center">
                      Nenhum período bloqueado registado.
                    </td>
                  </tr>
                ) : (
                  blackouts.map((b) => (
                    <tr key={b.id} className="hover:bg-secondary/30">
                      <td className="text-text-primary px-4 py-3 font-mono font-bold whitespace-nowrap">
                        {formatLuanda(b.startsAt)} –{" "}
                        {formatLuandaDate(b.startsAt) === formatLuandaDate(b.endsAt)
                          ? formatLuandaTime(b.endsAt)
                          : formatLuanda(b.endsAt)}
                      </td>
                      <td className="text-text-primary px-4 py-3 font-medium">{b.reason}</td>
                      <td className="text-text-muted px-4 py-3 font-mono whitespace-nowrap">
                        {formatLuandaDate(b.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canManage && (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => handleDeleteBlackout(b.id)}
                            iconLeft="Trash2"
                          >
                            Remover
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Consola */}
      <Modal
        isOpen={consoleModalOpen}
        onClose={() => setConsoleModalOpen(false)}
        title={editingConsole ? "Editar Consola" : "Adicionar Consola"}
        description="Identificação da consola para fins de agendamento"
      >
        <div className="space-y-4 p-4 text-xs sm:p-6">
          {consoleError && (
            <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-3 font-semibold text-red-500">
              <Icon name="AlertCircle" size="sm" />
              <span>{consoleError}</span>
            </div>
          )}

          <div>
            <Input
              label="Nome da Consola *"
              value={consoleName}
              onChange={(e) => setConsoleName(e.target.value)}
              placeholder="Ex.: PlayStation 5 #1"
            />
          </div>

          <div>
            <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
              Notas & Localização
            </label>
            <textarea
              value={consoleNotes}
              onChange={(e) => setConsoleNotes(e.target.value)}
              placeholder="Ex.: Localizada na sala de convívio..."
              rows={3}
              className="border-input bg-surface text-text-primary w-full border-2 p-2.5 text-xs focus:border-[#2E75FF]"
            />
          </div>

          <div className="border-border flex flex-wrap justify-end gap-2 border-t pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConsoleModalOpen(false)}
              disabled={isSubmittingConsole}
            >
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleSaveConsole}
              isLoading={isSubmittingConsole}
              iconLeft="Save"
            >
              Gravar Consola
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Jogo */}
      <Modal
        isOpen={gameModalOpen}
        onClose={() => setGameModalOpen(false)}
        title={editingGame ? "Editar Jogo" : "Aprovar Novo Jogo"}
        description="Catálogo de jogos aprovados da 42 Luanda"
      >
        <div className="space-y-4 p-4 text-xs sm:p-6">
          {gameError && (
            <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-3 font-semibold text-red-500">
              <Icon name="AlertCircle" size="sm" />
              <span>{gameError}</span>
            </div>
          )}

          <div>
            <Input
              label="Título do Jogo *"
              value={gameTitle}
              onChange={(e) => setGameTitle(e.target.value)}
              placeholder="Ex.: EA Sports FC 25"
            />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div>
              <Input
                label="Categoria"
                value={gameCategory}
                onChange={(e) => setGameCategory(e.target.value)}
                placeholder="Ex.: Desporto"
              />
            </div>
            <div>
              <Input
                label="PEGI (3 a 18)"
                type="number"
                value={gamePegi}
                onChange={(e) => setGamePegi(e.target.value)}
                placeholder="Ex.: 3"
              />
            </div>
            <div>
              <Input
                label="Max Jogadores"
                type="number"
                value={gameMaxPlayers}
                onChange={(e) => setGameMaxPlayers(e.target.value)}
                placeholder="Ex.: 2"
              />
            </div>
          </div>

          <div>
            <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
              Descrição
            </label>
            <textarea
              value={gameDesc}
              onChange={(e) => setGameDesc(e.target.value)}
              placeholder="Breve descrição do jogo..."
              rows={2}
              className="border-input bg-surface text-text-primary w-full border-2 p-2.5 text-xs focus:border-[#2E75FF]"
            />
          </div>

          <div className="border-border flex flex-wrap justify-end gap-2 border-t pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setGameModalOpen(false)}
              disabled={isSubmittingGame}
            >
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleSaveGame}
              isLoading={isSubmittingGame}
              iconLeft="Save"
            >
              Gravar Jogo
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Período Bloqueado */}
      <Modal
        isOpen={blackoutModalOpen}
        onClose={() => setBlackoutModalOpen(false)}
        title="Bloquear Período de Horário"
        description="Impedimento de reservas para exames, piscinas ou eventos obrigatórios (Art. 4.º-e)"
      >
        <div className="space-y-4 p-4 text-xs sm:p-6">
          {blackoutError && (
            <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-3 font-semibold text-red-500">
              <Icon name="AlertCircle" size="sm" />
              <span>{blackoutError}</span>
            </div>
          )}

          <div className="border border-red-500/30 bg-red-500/10 p-3 text-red-600 dark:text-red-400">
            <span className="mb-1 block font-bold">Atenção ao Cancelamento:</span>
            <span>
              As reservas que coincidam com este período serão automaticamente canceladas, e os
              cadetes verão o motivo abaixo indicado.
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
                Data de Início *
              </label>
              <input
                type="date"
                value={blackoutStartDate}
                onChange={(e) => setBlackoutStartDate(e.target.value)}
                className="border-input bg-surface text-text-primary h-10 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
              />
            </div>
            <div>
              <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
                Hora de Início *
              </label>
              <input
                type="time"
                value={blackoutStartTime}
                onChange={(e) => setBlackoutStartTime(e.target.value)}
                className="border-input bg-surface text-text-primary h-10 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
                Data de Fim *
              </label>
              <input
                type="date"
                value={blackoutEndDate}
                onChange={(e) => setBlackoutEndDate(e.target.value)}
                className="border-input bg-surface text-text-primary h-10 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
              />
            </div>
            <div>
              <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
                Hora de Fim *
              </label>
              <input
                type="time"
                value={blackoutEndTime}
                onChange={(e) => setBlackoutEndTime(e.target.value)}
                className="border-input bg-surface text-text-primary h-10 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
              />
            </div>
          </div>

          <div>
            <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
              Motivo do Bloqueio (Visível na App) *
            </label>
            <textarea
              value={blackoutReason}
              onChange={(e) => setBlackoutReason(e.target.value)}
              placeholder="Ex.: Exame do Cursus / Workshop Obrigatório na Sala..."
              rows={3}
              className="border-input bg-surface text-text-primary w-full border-2 p-2.5 text-xs focus:border-[#2E75FF]"
            />
          </div>

          <div className="border-border flex flex-wrap justify-end gap-2 border-t pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setBlackoutModalOpen(false)}
              disabled={isSubmittingBlackout}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleCreateBlackout}
              isLoading={isSubmittingBlackout}
              iconLeft="ShieldBan"
            >
              Confirmar Bloqueio
            </Button>
          </div>
        </div>
      </Modal>

      {toastMessage && (
        <Toast
          title={toastMessage.title}
          variant={toastMessage.variant}
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
}
