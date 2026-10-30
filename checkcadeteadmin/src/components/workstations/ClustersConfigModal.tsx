"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { updateCluster } from "@/lib/workstations/client";
import type { UpdateClusterInput, WsCluster } from "@/lib/workstations/types";

interface ClustersConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  clusters: WsCluster[];
  onSaved: () => void;
}

interface ClusterForm {
  name: string;
  hostPrefix: string;
  location: string;
  sortOrder: string;
  active: boolean;
}

// Mesma regra da API (ex.: c2 → hosts c2r5s7)
const HOST_PREFIX = /^[a-z][a-z0-9]{0,9}$/i;

function toForm(cluster: WsCluster): ClusterForm {
  return {
    name: cluster.name,
    hostPrefix: cluster.hostPrefix ?? "",
    location: cluster.location ?? "",
    sortOrder: String(cluster.sortOrder),
    active: cluster.active,
  };
}

// Só envia os campos alterados
function buildChanges(cluster: WsCluster, form: ClusterForm): UpdateClusterInput {
  const changes: UpdateClusterInput = {};
  const name = form.name.trim();
  const hostPrefix = form.hostPrefix.trim().toLowerCase();
  const location = form.location.trim();
  const sortOrder = Number(form.sortOrder);

  if (name !== cluster.name) changes.name = name;
  if (hostPrefix && hostPrefix !== (cluster.hostPrefix ?? "")) changes.hostPrefix = hostPrefix;
  if (location !== (cluster.location ?? "")) changes.location = location;
  if (sortOrder !== cluster.sortOrder) changes.sortOrder = sortOrder;
  if (form.active !== cluster.active) changes.active = form.active;

  return changes;
}

function validate(form: ClusterForm, cluster: WsCluster): string | null {
  if (!form.name.trim()) return "O nome é obrigatório.";

  const hostPrefix = form.hostPrefix.trim();
  if (!hostPrefix && cluster.hostPrefix) return "O prefixo não pode ficar vazio.";
  if (hostPrefix && !HOST_PREFIX.test(hostPrefix)) return "Prefixo inválido (ex.: c2).";

  const sortOrder = Number(form.sortOrder);
  if (form.sortOrder.trim() === "" || !Number.isInteger(sortOrder) || sortOrder < 0) {
    return "A ordem tem de ser um número inteiro (0 ou mais).";
  }

  return null;
}

export function ClustersConfigModal({
  isOpen,
  onClose,
  clusters,
  onSaved,
}: ClustersConfigModalProps) {
  const [forms, setForms] = useState<Record<string, ClusterForm>>({});
  const [savingClusterId, setSavingClusterId] = useState<string | null>(null);
  const [messages, setMessages] = useState<
    Record<string, { text: string; variant: "success" | "error" }>
  >({});

  useEffect(() => {
    if (isOpen) {
      setForms(Object.fromEntries(clusters.map((c) => [c.id, toForm(c)])));
      setMessages({});
    }
    // Só ao abrir: não apagar o que o staff está a escrever quando chegam eventos do stream
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const setField = <K extends keyof ClusterForm>(
    clusterId: string,
    field: K,
    value: ClusterForm[K],
  ) => {
    setForms((prev) => ({ ...prev, [clusterId]: { ...prev[clusterId], [field]: value } }));
  };

  const handleSave = async (cluster: WsCluster) => {
    const form = forms[cluster.id];
    if (!form) return;

    const error = validate(form, cluster);
    if (error) {
      setMessages((prev) => ({ ...prev, [cluster.id]: { text: error, variant: "error" } }));
      return;
    }

    const changes = buildChanges(cluster, form);
    if (Object.keys(changes).length === 0) {
      setMessages((prev) => ({
        ...prev,
        [cluster.id]: { text: "Sem alterações para guardar.", variant: "success" },
      }));
      return;
    }

    setSavingClusterId(cluster.id);
    try {
      const updated = await updateCluster(cluster.id, changes);
      setForms((prev) => ({ ...prev, [cluster.id]: toForm({ ...cluster, ...updated }) }));
      setMessages((prev) => ({
        ...prev,
        [cluster.id]: { text: "Cluster actualizado.", variant: "success" },
      }));
      onSaved();
    } catch (err: any) {
      setMessages((prev) => ({
        ...prev,
        [cluster.id]: { text: err?.message || "Falha ao guardar o cluster.", variant: "error" },
      }));
    } finally {
      setSavingClusterId(null);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="3xl"
      className="w-full sm:max-w-224"
      title="Configurar Clusters"
    >
      <div className="space-y-4">
        <p className="text-text-secondary text-xs">
          O <strong className="text-module-accent">prefixo</strong> é o início do nome dos hosts na
          Intra (ex.: <span className="font-mono">c2</span> para{" "}
          <span className="font-mono">c2r5s7</span>). É necessário para importar os postos
          descobertos. Um cluster inactivo fica escondido na app dos cadetes.
        </p>

        {clusters.length === 0 ? (
          <div className="text-text-secondary bg-module-card/30 rounded-sm p-8 text-center text-xs">
            Nenhum cluster encontrado.
          </div>
        ) : (
          <div className="max-h-[60vh] space-y-3 overflow-y-auto">
            {clusters.map((cluster) => {
              const form = forms[cluster.id];
              if (!form) return null;
              const message = messages[cluster.id];

              return (
                <div
                  key={cluster.id}
                  className="bg-module-card border-border space-y-3 rounded-sm border p-3"
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <Input
                      id={`cluster-name-${cluster.id}`}
                      label="Nome"
                      value={form.name}
                      onChange={(e) => setField(cluster.id, "name", e.target.value)}
                    />
                    <Input
                      id={`cluster-prefix-${cluster.id}`}
                      label="Prefixo"
                      placeholder="c1"
                      className="font-mono"
                      value={form.hostPrefix}
                      onChange={(e) => setField(cluster.id, "hostPrefix", e.target.value)}
                    />
                    <Input
                      id={`cluster-location-${cluster.id}`}
                      label="Zona"
                      placeholder="Zona 9"
                      value={form.location}
                      onChange={(e) => setField(cluster.id, "location", e.target.value)}
                    />
                    <Input
                      id={`cluster-order-${cluster.id}`}
                      label="Ordem"
                      type="number"
                      min={0}
                      value={form.sortOrder}
                      onChange={(e) => setField(cluster.id, "sortOrder", e.target.value)}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-text-primary flex cursor-pointer items-center gap-2 text-xs font-bold">
                      <input
                        type="checkbox"
                        checked={form.active}
                        onChange={(e) => setField(cluster.id, "active", e.target.checked)}
                        className="accent-module-accent"
                      />
                      Activo (visível na app)
                    </label>

                    <div className="flex items-center gap-3">
                      {message && (
                        <span
                          className={`text-xs font-bold ${
                            message.variant === "error" ? "text-red-400" : "text-module-accent"
                          }`}
                        >
                          {message.text}
                        </span>
                      )}
                      <Button
                        size="sm"
                        iconLeft="Save"
                        isLoading={savingClusterId === cluster.id}
                        disabled={savingClusterId !== null && savingClusterId !== cluster.id}
                        onClick={() => handleSave(cluster)}
                      >
                        Guardar
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
