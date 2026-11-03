"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { setPaceExemption } from "@/lib/pace/client";
import type { PaceExemptionResponse } from "@/lib/pace/types";
import { ErrorBox, FieldLabel, TEXTAREA_CLASS, errorMessage } from "./PaceShared";

export interface ExemptionTarget {
  statusId: string;
  label: string;
  /** true = isentar; false = retirar a isenção. */
  exempt: boolean;
}

interface ExemptionModalProps {
  target: ExemptionTarget | null;
  onClose: () => void;
  onDone: (result: PaceExemptionResponse) => void;
}

export function ExemptionModal({ target, onClose, onDone }: ExemptionModalProps) {
  return (
    <Modal
      isOpen={target !== null}
      onClose={onClose}
      title={target?.exempt === false ? "Retirar isenção" : "Isentar estudante"}
      description={
        target
          ? target.exempt
            ? `${target.label} deixa de ser avaliado pelo pace e nunca é suspenso enquanto estiver isento.`
            : `${target.label} volta a ser avaliado pelas regras de pace.`
          : undefined
      }
    >
      {target && (
        <ExemptionForm
          key={`${target.statusId}-${target.exempt}`}
          target={target}
          onClose={onClose}
          onDone={onDone}
        />
      )}
    </Modal>
  );
}

function ExemptionForm({
  target,
  onClose,
  onDone,
}: {
  target: ExemptionTarget;
  onClose: () => void;
  onDone: (result: PaceExemptionResponse) => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const submit = async () => {
    if (target.exempt && !reason.trim()) {
      setError("Indique o motivo da isenção.");
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      onDone(await setPaceExemption(target.statusId, target.exempt, reason));
    } catch (err) {
      setError(errorMessage(err, "Não foi possível actualizar a isenção."));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {!target.exempt && (
        <div className="flex items-start gap-3 border border-amber-500/50 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-400">
          <Icon name="AlertTriangle" size="md" className="mt-0.5 shrink-0" />
          <p>
            Se o estudante continuar acima do pace e o prazo já tiver passado, volta a ser suspenso
            imediatamente.
          </p>
        </div>
      )}

      <div className="grid gap-2">
        <FieldLabel htmlFor="pace-exemption-reason">
          Motivo {target.exempt ? "(obrigatório)" : "(opcional)"}
        </FieldLabel>
        <textarea
          id="pace-exemption-reason"
          value={reason}
          maxLength={500}
          onChange={(e) => {
            setReason(e.target.value);
            setError(null);
          }}
          placeholder={target.exempt ? "Situação de saúde acompanhada pela pedagogia." : ""}
          className={TEXTAREA_CLASS}
        />
        <span className="text-text-muted text-right text-xs">{reason.length}/500</span>
      </div>

      {error && <ErrorBox>{error}</ErrorBox>}

      <div className="border-border flex flex-wrap justify-end gap-3 border-t pt-4">
        <Button variant="ghost" size="sm" onClick={onClose} disabled={isSaving}>
          Cancelar
        </Button>
        <Button
          variant={target.exempt ? "brand" : "destructive"}
          size="sm"
          onClick={submit}
          isLoading={isSaving}
          disabled={target.exempt && !reason.trim()}
        >
          {target.exempt ? "Isentar" : "Retirar isenção"}
        </Button>
      </div>
    </div>
  );
}

/** Mensagem de sucesso, com o efeito imediato quando houve reposição. */
export function describeExemptionResult(result: PaceExemptionResponse): string {
  const restored = result.enforcement?.restored ?? 0;
  const suspended = result.enforcement?.suspended ?? 0;
  if (restored > 0) return `${result.message} Benefícios repostos.`;
  if (suspended > 0) return `${result.message} O estudante voltou a ser suspenso.`;
  return result.message;
}
