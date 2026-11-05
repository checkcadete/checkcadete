"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { createCluster, updateCluster } from "@/lib/workstations/client";
import type { CreateClusterInput, UpdateClusterInput, WsCluster } from "@/lib/workstations/types";
import { errorMessage, useCanManageWorkstations } from "./WorkstationsShared";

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
// Mesma regra da API para o slug
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

interface NewClusterForm {
  name: string;
  slug: string;
  hostPrefix: string;
  location: string;
  sortOrder: string;
}

const EMPTY_NEW_CLUSTER: NewClusterForm = {
  name: "",
  slug: "",
  hostPrefix: "",
  location: "",
  sortOrder: "",
};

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
  const canManage = useCanManageWorkstations();
  const [newCluster, setNewCluster] = useState<NewClusterForm>(EMPTY_NEW_CLUSTER);
  const [isCreating, setIsCreating] = useState(false);
  const [createMessage, setCreateMessage] = useState<{
    text: string;
    variant: "success" | "error";
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setForms(Object.fromEntries(clusters.map((c) => [c.id, toForm(c)])));
      setMessages({});
      setNewCluster(EMPTY_NEW_CLUSTER);
      setCreateMessage(null);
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

  // Um cluster acabado de criar ainda não está no formulário (chega com o próximo onSaved)
  useEffect(() => {
    setForms((prev) => {
      const missing = clusters.filter((c) => !prev[c.id]);
      if (missing.length === 0) return prev;
      return { ...prev, ...Object.fromEntries(missing.map((c) => [c.id, toForm(c)])) };
    });
  }, [clusters]);

  const handleCreate = async () => {
    const name = newCluster.name.trim();
    const slug = newCluster.slug.trim() || slugify(name);
    const hostPrefix = newCluster.hostPrefix.trim().toLowerCase();
    const sortOrder = newCluster.sortOrder.trim();

    let error: string | null = null;
    if (!name) error = "O nome é obrigatório.";
    else if (!SLUG.test(slug)) error = "Slug inválido (só letras minúsculas, números e hífenes).";
    else if (hostPrefix && !HOST_PREFIX.test(hostPrefix)) error = "Prefixo inválido (ex.: c2).";
    else if (sortOrder && !Number.isInteger(Number(sortOrder))) error = "A ordem tem de ser um número inteiro.";
    if (error) {
      setCreateMessage({ text: error, variant: "error" });
      return;
    }

    const input: CreateClusterInput = { name, slug };
    if (hostPrefix) input.hostPrefix = hostPrefix;
    if (newCluster.location.trim()) input.location = newCluster.location.trim();
    if (sortOrder) input.sortOrder = Number(sortOrder);

    setIsCreating(true);
    try {
      const res = await createCluster(input);
      setCreateMessage({ text: res.message || "Cluster criado.", variant: "success" });
      setNewCluster(EMPTY_NEW_CLUSTER);
      onSaved();
    } catch (err) {
      setCreateMessage({ text: errorMessage(err, "Falha ao criar o cluster."), variant: "error" });
    } finally {
      setIsCreating(false);
    }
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
      const res = await updateCluster(cluster.id, changes);
      setForms((prev) => ({ ...prev, [cluster.id]: toForm({ ...cluster, ...res.data }) }));
      setMessages((prev) => ({
        ...prev,
        [cluster.id]: { text: res.message || "Cluster actualizado.", variant: "success" },
      }));
      onSaved();
    } catch (err) {
      setMessages((prev) => ({
        ...prev,
        [cluster.id]: { text: errorMessage(err, "Falha ao guardar o cluster."), variant: "error" },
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

        {!canManage && (
          <div className="rounded-sm border border-amber-500/30 bg-amber-500/10 p-3 text-xs font-bold text-amber-500">
            Só tem permissão de consulta na área Postos: não pode alterar os clusters.
          </div>
        )}

        {canManage && (
          <div className="bg-module-card border-border space-y-3 rounded-sm border border-dashed p-3">
            <h4 className="text-text-primary text-xs font-black uppercase">Novo Cluster</h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
              <Input
                id="new-cluster-name"
                label="Nome"
                placeholder="Angola Norte"
                value={newCluster.name}
                onChange={(e) => setNewCluster((prev) => ({ ...prev, name: e.target.value }))}
              />
              <Input
                id="new-cluster-slug"
                label="Slug"
                placeholder={slugify(newCluster.name) || "angola-norte"}
                className="font-mono"
                value={newCluster.slug}
                onChange={(e) => setNewCluster((prev) => ({ ...prev, slug: e.target.value }))}
              />
              <Input
                id="new-cluster-prefix"
                label="Prefixo"
                placeholder="c1"
                className="font-mono"
                value={newCluster.hostPrefix}
                onChange={(e) => setNewCluster((prev) => ({ ...prev, hostPrefix: e.target.value }))}
              />
              <Input
                id="new-cluster-location"
                label="Zona"
                placeholder="Zona 9"
                value={newCluster.location}
                onChange={(e) => setNewCluster((prev) => ({ ...prev, location: e.target.value }))}
              />
              <Input
                id="new-cluster-order"
                label="Ordem"
                type="number"
                value={newCluster.sortOrder}
                onChange={(e) => setNewCluster((prev) => ({ ...prev, sortOrder: e.target.value }))}
              />
            </div>
            <div className="flex items-center justify-end gap-3">
              {createMessage && (
                <span
                  className={`text-xs font-bold ${
                    createMessage.variant === "error" ? "text-red-400" : "text-module-accent"
                  }`}
                >
                  {createMessage.text}
                </span>
              )}
              <Button size="sm" iconLeft="Plus" isLoading={isCreating} onClick={handleCreate}>
                Criar Cluster
              </Button>
            </div>
          </div>
        )}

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
                        disabled={
                          !canManage ||
                          (savingClusterId !== null && savingClusterId !== cluster.id)
                        }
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
