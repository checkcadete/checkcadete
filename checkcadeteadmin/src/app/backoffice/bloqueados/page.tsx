"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Table } from "@/components/ui/Table";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/ui/Toast";
import { resolveAvatarUrl } from "@/components/ui/Avatar";
import { fetchCourses } from "@/lib/courses/client";
import type { Course } from "@/lib/courses/types";
import {
  blockPayloadFromStudent,
  blockStudent,
  fetchAllCourseStudents,
  studentRouteId,
  unblockStudent,
} from "@/lib/users/client";
import type { Student } from "@/lib/users/types";
import {
  todayInputValue,
  toBlockedUntilIso,
  toDateInputValue,
  validateBlockInput,
  type BlockKind,
} from "@/lib/users/block";

/** Estudante bloqueado + o curso onde foi encontrado (a API é por curso). */
interface BlockedRow {
  student: Student;
  course: Course;
}

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

export default function BloqueadosPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [rows, setRows] = useState<BlockedRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [rowToEdit, setRowToEdit] = useState<BlockedRow | null>(null);
  const [editKind, setEditKind] = useState<BlockKind>("temporary");
  const [editReason, setEditReason] = useState("");
  const [editUntil, setEditUntil] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const [rowToUnblock, setRowToUnblock] = useState<BlockedRow | null>(null);
  const [isUnblocking, setIsUnblocking] = useState(false);

  const [toastMessage, setToastMessage] = useState<{
    title: string;
    variant: "success" | "error";
  } | null>(null);

  /**
   * O backend só expõe estudantes por curso (GET /users/courses/:cursusId/students).
   * A lista global de bloqueados é a união dos cursos devolvidos por GET /courses,
   * cada um filtrado com status="blocked".
   */
  const loadBlockedStudents = useCallback(async (isCancelled: () => boolean) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const courses = await fetchCourses();
      if (isCancelled()) return;

      const perCourse = await Promise.all(
        courses.map(async (course) => {
          const students = await fetchAllCourseStudents(course.id, { status: "blocked" });
          return students.map((student) => ({ student, course }));
        }),
      );
      if (isCancelled()) return;

      // Um estudante pode aparecer em mais de um cursus — mantém o primeiro.
      const seen = new Set<number>();
      const merged: BlockedRow[] = [];
      for (const row of perCourse.flat()) {
        if (seen.has(row.student.intraId)) continue;
        seen.add(row.student.intraId);
        merged.push(row);
      }

      setRows(merged);
    } catch (err) {
      if (!isCancelled()) {
        setRows([]);
        setLoadError(errorMessage(err, "Não foi possível carregar os estudantes bloqueados."));
      }
    } finally {
      if (!isCancelled()) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Adiado para um microtask: o carregamento arranca fora do corpo do efeito
    // para não disparar setState de forma síncrona (react-hooks/set-state-in-effect).
    void Promise.resolve().then(() => {
      if (!cancelled) void loadBlockedStudents(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [loadBlockedStudents]);

  const filteredRows = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter(
      ({ student }) =>
        student.displayName.toLowerCase().includes(term) ||
        student.login.toLowerCase().includes(term) ||
        (student.blockedReason ?? "").toLowerCase().includes(term),
    );
  }, [rows, searchQuery]);

  const openEditModal = (row: BlockedRow) => {
    setRowToEdit(row);
    // Sem blockedUntil, o bloqueio actual é permanente.
    setEditKind(row.student.blockedUntil ? "temporary" : "permanent");
    setEditReason(row.student.blockedReason ?? "");
    setEditUntil(toDateInputValue(row.student.blockedUntil));
    setEditError(null);
  };

  const closeEditModal = () => {
    setRowToEdit(null);
    setEditKind("temporary");
    setEditReason("");
    setEditUntil("");
    setEditError(null);
  };

  /** Reaplica o bloqueio com o novo motivo/prazo (PATCH /users/:userId/block). */
  const saveEdit = async () => {
    if (!rowToEdit) return;

    const validationError = validateBlockInput(editKind, editReason, editUntil);
    if (validationError) {
      setEditError(validationError);
      return;
    }

    setEditError(null);
    setIsSavingEdit(true);
    try {
      const until = editKind === "permanent" ? undefined : toBlockedUntilIso(editUntil);
      const result = await blockStudent(
        studentRouteId(rowToEdit.student),
        blockPayloadFromStudent(rowToEdit.student, editReason, until),
      );
      closeEditModal();
      await loadBlockedStudents(() => false);
      setToastMessage({ title: result.message, variant: "success" });
    } catch (error) {
      setToastMessage({
        title: errorMessage(error, "Não foi possível atualizar a restrição."),
        variant: "error",
      });
    } finally {
      setIsSavingEdit(false);
    }
  };

  const confirmUnblock = async () => {
    if (!rowToUnblock) return;
    setIsUnblocking(true);
    try {
      const result = await unblockStudent(studentRouteId(rowToUnblock.student));
      setRowToUnblock(null);
      await loadBlockedStudents(() => false);
      setToastMessage({ title: result.message, variant: "success" });
    } catch (error) {
      setToastMessage({
        title: errorMessage(error, "Não foi possível desbloquear o cadete."),
        variant: "error",
      });
    } finally {
      setIsUnblocking(false);
    }
  };

  return (
    <div className="animate-fade-in relative z-10 space-y-8">
      {/* 42 Luanda Watermark */}
      <svg
        className="pointer-events-none fixed -right-24 -bottom-32 z-0 h-[32rem] w-[32rem] opacity-[0.08] sm:-right-16"
        viewBox="0 0 400 400"
        fill="none"
      >
        <path d="M40 40 L200 200 L40 360" stroke="#14E8C4" strokeWidth="26" />
        <path d="M160 40 L320 200 L160 360" stroke="#5B21C4" strokeWidth="26" />
      </svg>

      {/* Hero Banner */}
      <div
        className="relative overflow-hidden border border-red-500/30 bg-[#1B0B3F] p-5 text-white shadow-[0_0_20px_rgba(239,68,68,0.15)] sm:p-6 md:p-8"
        style={{ clipPath: "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)" }}
      >
        <div className="absolute top-0 right-0 left-0 h-1.5 bg-gradient-to-r from-red-500 via-orange-500 to-red-500" />
        <div className="absolute top-0 bottom-0 left-0 w-2 bg-red-500" />
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            background:
              "linear-gradient(115deg, transparent 40%, #ef4444 40%, #ef4444 60%, transparent 60%)",
          }}
        />

        <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <Badge
                variant="destructive"
                icon="ShieldAlert"
                className="border-red-500/50 bg-red-500/20 text-red-400"
              >
                Restrições
              </Badge>
              <span className="text-xs font-extrabold tracking-widest text-red-400 uppercase">
                42 Network Luanda
              </span>
            </div>
            <h1 className="text-xl font-black tracking-tight text-white uppercase sm:text-2xl">
              <span className="text-red-500">_</span>CADETES BLOQUEADOS
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#E2D9F3] sm:mt-2 sm:text-sm">
              Gestão de restrições de acesso. Estes utilizadores estão temporária ou permanentemente
              impedidos de se inscrever em eventos e refeições.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <Button
              variant="ghost"
              iconLeft="RefreshCw"
              size="sm"
              className="border-white/20 text-white hover:bg-white/10"
              onClick={() => void loadBlockedStudents(() => false)}
              isLoading={isLoading}
            >
              Atualizar
            </Button>
            {/* "ghost" e não "outline": aquela variante tem fundo turquesa sólido
                e o vermelho por cima dava 1.84:1. O "!" é necessário porque a
                cor de texto da variante ganha a um `text-` do className — a
                ordem que decide é a do CSS gerado, não a do atributo. Este
                banner é sempre escuro, logo o vermelho claro dá 6.23:1 nos
                dois temas. */}
            <Button
              variant="ghost"
              iconLeft="Search"
              size="sm"
              className="border border-red-500/50 !text-red-400 hover:bg-red-500/10"
              onClick={() => setIsRulesModalOpen(true)}
            >
              Consultar Regras
            </Button>
          </div>
        </div>
      </div>

      {loadError && (
        <div className="border border-red-500/40 bg-red-500/10 p-4 text-sm font-bold text-red-400">
          {loadError}
        </div>
      )}

      <Card elevation="md" radius="lg" cutCorner>
        <CardHeader className="border-border/50 flex flex-col justify-between gap-4 border-b sm:flex-row sm:items-center">
          <div>
            <CardTitle className="flex items-center gap-2 text-red-400">
              <Icon name="ShieldAlert" size="md" />
              LISTA DE BLOQUEADOS
            </CardTitle>
            <CardDescription>
              {isLoading
                ? "A carregar restrições..."
                : `${rows.length} cadete(s) com restrição ativa no campus.`}
            </CardDescription>
          </div>
          <div className="relative w-full sm:w-72">
            <div className="text-text-muted absolute top-1/2 left-3 -translate-y-1/2">
              <Icon name="Search" size="sm" />
            </div>
            <Input
              type="text"
              placeholder="Pesquisar cadetes restritos..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="border-border/50 w-full pl-9 focus:border-red-500/50"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="text-text-secondary py-16 text-center text-sm font-bold uppercase">
              A carregar cadetes bloqueados...
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="py-16 text-center">
              <Icon
                name="ShieldCheck"
                size="xl"
                className="mx-auto mb-4 text-[#14E8C4] opacity-50"
              />
              <p className="text-text-primary text-lg font-black uppercase">
                NENHUM CADETE BLOQUEADO
              </p>
              <p className="text-text-secondary text-sm">
                O sistema não encontrou correspondências para a sua pesquisa.
              </p>
            </div>
          ) : (
            <Table
              data={filteredRows}
              keyExtractor={(row) => String(row.student.intraId)}
              columns={[
                {
                  key: "user",
                  header: "Utilizador",
                  render: ({ student }) => (
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-red-500/30 bg-red-500/10">
                        {student.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resolveAvatarUrl(student.imageUrl)}
                            alt={student.login}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="text-xs font-bold text-red-400 uppercase">
                            {student.login.substring(0, 2)}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-text-primary font-black">
                          {student.displayName || "Desconhecido"}
                        </div>
                        <div className="text-text-secondary text-xs font-bold break-all">
                          {student.login || "N/A"}
                        </div>
                      </div>
                    </div>
                  ),
                },
                {
                  key: "course",
                  header: "Curso",
                  render: ({ course }) => (
                    <Badge variant="outline" size="sm">
                      {course.name}
                    </Badge>
                  ),
                },
                {
                  key: "reason",
                  header: "Motivo da Restrição",
                  render: ({ student }) => (
                    <div
                      className="text-text-muted max-w-[10rem] truncate text-sm font-medium md:max-w-[20rem]"
                      title={student.blockedReason ?? ""}
                    >
                      {student.blockedReason || "—"}
                    </div>
                  ),
                },
                {
                  key: "unblockAt",
                  header: "Status / Expira em",
                  render: ({ student }) => {
                    if (!student.blockedUntil) {
                      return (
                        <Badge variant="outline" className="border-red-500 text-red-500">
                          Permanente
                        </Badge>
                      );
                    }
                    const unblockAt = new Date(student.blockedUntil).getTime();
                    const isExpired = unblockAt < Date.now();
                    return (
                      <Badge
                        variant={isExpired ? "destructive" : "outline"}
                        className={
                          isExpired
                            ? "border-red-500/50 bg-red-500/20 text-red-400"
                            : "border-yellow-500/50 text-yellow-500"
                        }
                      >
                        {isExpired ? "Expirado" : new Date(unblockAt).toLocaleDateString("pt-BR")}
                      </Badge>
                    );
                  },
                },
                {
                  key: "actions",
                  header: "Ações",
                  render: (row) => (
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        iconLeft="Edit"
                        className="h-8 w-8 p-0"
                        onClick={() => openEditModal(row)}
                        title="Editar Bloqueio"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        iconLeft="Unlock"
                        className="h-8 w-8 border-[#14E8C4]/50 p-0 text-[#14E8C4] hover:bg-[#14E8C4]/10"
                        onClick={() => setRowToUnblock(row)}
                        title="Desbloquear"
                      />
                    </div>
                  ),
                },
              ]}
            />
          )}
        </CardContent>
      </Card>

      {/* Editar Restrição */}
      <Modal
        isOpen={rowToEdit !== null}
        onClose={closeEditModal}
        title="Editar Restrição"
        description={
          rowToEdit ? `Modifique o bloqueio do cadete ${rowToEdit.student.login}` : undefined
        }
        className="sm:max-w-[36rem]"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={closeEditModal} disabled={isSavingEdit}>
              Cancelar
            </Button>
            <Button
              variant="brand"
              size="sm"
              className="border-none bg-red-500 text-white hover:bg-red-600"
              onClick={saveEdit}
              isLoading={isSavingEdit}
            >
              Salvar Alterações
            </Button>
          </>
        }
      >
        {rowToEdit && (
          <div className="space-y-5">
            <div>
              <span className="text-text-primary block text-xs font-black uppercase">
                Tipo de bloqueio
              </span>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditKind("temporary");
                    setEditError(null);
                  }}
                  className={`flex flex-col items-start gap-1 border p-3 text-left transition-colors ${
                    editKind === "temporary"
                      ? "border-[#14E8C4] bg-[#14E8C4]/10"
                      : "border-border/50 hover:border-[#5B21C4]/60"
                  }`}
                >
                  <span className="text-text-primary flex items-center gap-2 text-sm font-black uppercase">
                    <Icon name="CalendarClock" size="sm" className="text-[#14E8C4]" />
                    Temporário
                  </span>
                  <span className="text-text-secondary text-xs">
                    Desbloqueia sozinho na data escolhida.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditKind("permanent");
                    setEditError(null);
                  }}
                  className={`flex flex-col items-start gap-1 border p-3 text-left transition-colors ${
                    editKind === "permanent"
                      ? "border-red-500 bg-red-500/10"
                      : "border-border/50 hover:border-[#5B21C4]/60"
                  }`}
                >
                  <span className="text-text-primary flex items-center gap-2 text-sm font-black uppercase">
                    <Icon name="ShieldBan" size="sm" className="text-red-400" />
                    Permanente
                  </span>
                  <span className="text-text-secondary text-xs">
                    Só sai com desbloqueio manual.
                  </span>
                </button>
              </div>
            </div>

            {editKind === "temporary" && (
              <div className="grid gap-2">
                <label
                  htmlFor="edit-block-until"
                  className="text-text-primary text-xs font-black uppercase"
                >
                  Bloqueado até
                </label>
                <Input
                  id="edit-block-until"
                  type="date"
                  value={editUntil}
                  min={todayInputValue()}
                  onChange={(event) => {
                    setEditUntil(event.target.value);
                    setEditError(null);
                  }}
                  className="w-full"
                />
                <p className="text-text-muted text-xs">
                  Não é possível escolher uma data passada — o bloqueio expiraria de imediato.
                </p>
              </div>
            )}

            <div className="grid gap-2">
              <label
                htmlFor="edit-block-reason"
                className="text-text-primary text-xs font-black uppercase"
              >
                Motivo da Restrição
              </label>
              <textarea
                id="edit-block-reason"
                value={editReason}
                onChange={(event) => {
                  setEditReason(event.target.value);
                  setEditError(null);
                }}
                className="bg-secondary/30 border-border/50 text-text-primary min-h-[130px] w-full resize-y rounded-md border p-4 text-sm focus:border-red-500/50 focus:outline-none"
              />
            </div>

            {editError && (
              <p className="border border-red-500/40 bg-red-500/10 p-3 text-sm font-bold text-red-400">
                {editError}
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* Regras de Conduta */}
      <Modal
        isOpen={isRulesModalOpen}
        onClose={() => setIsRulesModalOpen(false)}
        title="Regras de Conduta e Restrições"
        description="Critérios oficiais para bloqueio e desbloqueio de cadetes."
        className="sm:max-w-[34rem]"
        footer={
          <Button variant="ghost" size="sm" onClick={() => setIsRulesModalOpen(false)}>
            Fechar
          </Button>
        }
      >
        <div className="space-y-6 text-sm leading-relaxed text-[#E2D9F3]">
          <section>
            <h3 className="mb-2 font-bold text-[#14E8C4] uppercase">1. Faltas a Eventos</h3>
            <p>
              Cadetes que acumularem 3 ausências não justificadas em eventos obrigatórios recebem
              bloqueio automático de 15 dias para novas inscrições.
            </p>
          </section>
          <section>
            <h3 className="mb-2 font-bold text-[#14E8C4] uppercase">2. Desperdício de Refeições</h3>
            <p>
              Inscrições em refeições nas quais o cadete não comparece resultam em punição
              progressiva. Primeira infração: aviso. Segunda infração: bloqueio de 7 dias.
            </p>
          </section>
          <section>
            <h3 className="mb-2 font-bold text-[#14E8C4] uppercase">3. Bloqueio Permanente</h3>
            <p>
              Comportamentos gravíssimos ou violações reiteradas das TIGs (Trabalhos de Interesse
              Geral) e regras do campus Luanda levam ao bloqueio permanente.
            </p>
          </section>
        </div>
      </Modal>

      {/* Confirmar Desbloqueio */}
      <Modal
        isOpen={rowToUnblock !== null}
        onClose={() => setRowToUnblock(null)}
        title="Desbloquear utilizador"
        description={
          rowToUnblock
            ? `Tem a certeza que deseja desbloquear ${rowToUnblock.student.displayName} (${rowToUnblock.student.login})? O cadete volta a ter acesso a eventos e refeições.`
            : undefined
        }
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setRowToUnblock(null)}
              disabled={isUnblocking}
            >
              Cancelar
            </Button>
            <Button variant="success" size="sm" onClick={confirmUnblock} isLoading={isUnblocking}>
              Confirmar Desbloqueio
            </Button>
          </>
        }
      >
        {rowToUnblock && (
          <div className="flex items-center gap-3 rounded-md border border-[#14E8C4]/30 bg-[#14E8C4]/5 p-4">
            <Icon name="Unlock" size="md" className="shrink-0 text-[#14E8C4]" />
            <p className="text-text-secondary text-sm">
              Esta ação remove a restrição de acesso imediatamente. Esta ação pode ser revertida
              bloqueando o cadete novamente.
            </p>
          </div>
        )}
      </Modal>

      {toastMessage && (
        <Toast
          variant={toastMessage.variant}
          title={toastMessage.title}
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
}
