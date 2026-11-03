"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { fetchDiscoveredHosts, importDiscovered, syncLocations } from "@/lib/workstations/client";
import type { WsCluster, WsDiscoveredHost } from "@/lib/workstations/types";
import { formatDateTime } from "./WorkstationsShared";

interface DiscoveredHostsModalProps {
  isOpen: boolean;
  onClose: () => void;
  clusters: WsCluster[];
  onImportSuccess: () => void;
}

export function DiscoveredHostsModal({
  isOpen,
  onClose,
  clusters,
  onImportSuccess,
}: DiscoveredHostsModalProps) {
  const [hosts, setHosts] = useState<WsDiscoveredHost[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [importingClusterId, setImportingClusterId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadHosts = () => {
    setIsLoading(true);
    fetchDiscoveredHosts()
      .then(setHosts)
      .catch(console.error)
      .finally(() => setIsLoading(false));
  };

  const handleSync = async () => {
    setIsSyncing(true);
    setStatusMessage(null);
    try {
      const res = await syncLocations();
      const loggedIn = res.loggedIn ?? res.active ?? 0;
      const newSessions = res.newSessions ?? res.created ?? 0;
      setStatusMessage(
        `Intra sincronizada: ${loggedIn} utilizadores com sessão, ${newSessions} novos logins.`,
      );
      loadHosts();
      onImportSuccess();
    } catch (err: any) {
      setStatusMessage(`Erro ao sincronizar: ${err?.message || "Intra indisponível"}`);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadHosts();
      setStatusMessage(null);
    }
  }, [isOpen]);

  const handleImport = async (clusterId: string) => {
    setImportingClusterId(clusterId);
    setStatusMessage(null);
    try {
      const res = await importDiscovered(clusterId);
      setStatusMessage(
        res.created > 0
          ? `${res.created} postos importados com sucesso!`
          : "Nenhum novo posto para importar.",
      );
      loadHosts();
      onImportSuccess();
    } catch (err: any) {
      setStatusMessage(`Erro: ${err?.message || "Falha ao importar"}`);
    } finally {
      setImportingClusterId(null);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="3xl"
      className="w-full sm:max-w-[56rem]"
      title="Postos Descobertos na Intra"
    >
      <div className="space-y-4">
        <p className="text-text-secondary text-xs">
          Hosts que registaram sessões na Intra da 42 Luanda mas ainda não têm um posto
          correspondente configurado no sistema.
        </p>

        {statusMessage && (
          <div className="bg-module-accent/10 border-module-accent/30 text-module-accent rounded-sm border p-3 text-xs font-bold">
            {statusMessage}
          </div>
        )}

        {/* Cluster 1-click import actions */}
        <div className="bg-module-card border-border space-y-2 rounded-sm border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-text-secondary text-[11px] font-bold uppercase">
              Importação Automática por Cluster:
            </span>
            <Button
              size="sm"
              variant="secondary"
              iconLeft="RefreshCw"
              isLoading={isSyncing}
              onClick={handleSync}
            >
              Sincronizar com a Intra Agora
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {clusters.map((c) => (
              <Button
                key={c.id}
                size="sm"
                variant="outline"
                iconLeft="Download"
                isLoading={importingClusterId === c.id}
                onClick={() => handleImport(c.id)}
              >
                Importar para {c.name} ({c.hostPrefix || "sem prefixo"})
              </Button>
            ))}
          </div>
        </div>

        {/* List of hosts */}
        {isLoading ? (
          <div className="flex justify-center p-8">
            <Icon name="Loader2" size="lg" className="text-module-accent animate-spin" />
          </div>
        ) : hosts.length === 0 ? (
          <div className="text-text-secondary bg-module-card/30 rounded-sm p-8 text-center text-xs">
            Nenhum novo host descoberto sem registo. Todos os postos estão sincronizados!
          </div>
        ) : (
          <div className="max-h-72 space-y-2 overflow-auto">
            <table className="w-full min-w-[36rem] text-left font-mono text-xs">
              <thead>
                <tr className="border-border text-text-secondary border-b text-[10px] uppercase">
                  <th className="py-1">Host</th>
                  <th className="py-1">Prefixo</th>
                  <th className="py-1">Fila/Lugar</th>
                  <th className="py-1">Sessões</th>
                  <th className="py-1">Última Sessão</th>
                  <th className="py-1">Cluster Sugerido</th>
                </tr>
              </thead>
              <tbody>
                {hosts.map((h) => (
                  <tr key={h.host} className="border-border/20 border-b">
                    <td className="text-text-primary py-2 font-bold">{h.host}</td>
                    <td className="text-module-accent py-2">{h.prefix || "—"}</td>
                    <td className="text-text-secondary py-2">
                      {h.row && h.seat ? `R${h.row} S${h.seat}` : "—"}
                    </td>
                    <td className="text-text-secondary py-2">{h.sessions}</td>
                    <td className="text-text-secondary py-2">{formatDateTime(h.lastSeenAt)}</td>
                    <td className="py-2">
                      {h.suggestedCluster ? (
                        <Badge variant="primary" size="sm">
                          {h.suggestedCluster.name}
                        </Badge>
                      ) : (
                        <span className="text-text-secondary">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Modal>
  );
}
