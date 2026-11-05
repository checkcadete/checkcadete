"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuthStore } from "@/store/auth-store";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Toast, type ToastVariant } from "@/components/ui/Toast";
import { Avatar } from "@/components/ui/Avatar";
import { ApiError } from "@/lib/http/errors";
import {
  fetchAccessCatalog,
  fetchStaffList,
  fetchAccessAudit,
  updateUserPermissions,
  updateUserRole,
} from "@/lib/access/client";
import type {
  AccessCatalog,
  CatalogArea,
  StaffUser,
  AccessAuditEntry,
  AccessAuditPagination,
} from "@/lib/access/types";
import type { PermissionLevel, PermissionArea } from "@/lib/auth/types";

const LEVEL_LABELS: Record<string, string> = { VIEW: "Ver", MANAGE: "Gerir" };
const ROLE_LABELS: Record<string, string> = {
  STUDENT: "Estudante",
  STAFF: "Staff",
  ADMIN: "Administrador",
};
const levelLabel = (level: string) => LEVEL_LABELS[level] ?? level;
const roleLabel = (role: string) => ROLE_LABELS[role] ?? role;

interface ToastState {
  title: string;
  message?: string;
  variant: ToastVariant;
}

export default function AccessControlPage() {
  const currentUser = useAuthStore((state) => state.user);

  // Tabs
  const [activeTab, setActiveTab] = useState<"staff" | "audit">("staff");

  // Catalog
  const [catalog, setCatalog] = useState<AccessCatalog | null>(null);

  // Staff State
  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoadingStaff, setIsLoadingStaff] = useState(true);

  // Audit State
  const [auditEntries, setAuditEntries] = useState<AccessAuditEntry[]>([]);
  const [auditPagination, setAuditPagination] = useState<AccessAuditPagination>({
    page: 1,
    perPage: 20,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  });
  const [auditLoginFilter, setAuditLoginFilter] = useState("");
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);

  // Permissions Modal
  const [editingStaff, setEditingStaff] = useState<StaffUser | null>(null);
  const [selectedPermissions, setSelectedPermissions] = useState<Record<string, PermissionLevel | "NONE">>({});
  const [isSavingPermissions, setIsSavingPermissions] = useState(false);

  // Role Confirmation Modal
  const [roleModalTarget, setRoleModalTarget] = useState<StaffUser | null>(null);
  const [targetRole, setTargetRole] = useState<"STAFF" | "ADMIN">("ADMIN");
  const [isUpdatingRole, setIsUpdatingRole] = useState(false);

  // Toast
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (title: string, message?: string, variant: ToastVariant = "info") => {
    setToast({ title, message, variant });
  };

  // Load Catalog
  const loadCatalog = useCallback(async () => {
    try {
      const data = await fetchAccessCatalog();
      setCatalog(data);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Erro ao carregar catálogo de permissões.";
      showToast("Erro de catálogo", msg, "error");
    }
  }, []);

  // Load Staff
  const loadStaff = useCallback(async (term?: string) => {
    setIsLoadingStaff(true);
    try {
      const users = await fetchStaffList({ search: term });
      setStaffList(users);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Erro ao listar utilizadores com acesso.";
      showToast("Erro ao carregar equipa", msg, "error");
    } finally {
      setIsLoadingStaff(false);
    }
  }, []);

  // Load Audit
  const loadAudit = useCallback(async (page = 1, login?: string) => {
    setIsLoadingAudit(true);
    try {
      const res = await fetchAccessAudit({
        page,
        perPage: 20,
        login: login?.trim() || undefined,
      });
      setAuditEntries(res.data);
      setAuditPagination(res.pagination);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Erro ao carregar histórico de auditoria.";
      showToast("Erro de auditoria", msg, "error");
    } finally {
      setIsLoadingAudit(false);
    }
  }, []);

  // Initial load (a lista de staff é carregada pelo efeito da pesquisa abaixo)
  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  // Tab change / filtro de auditoria (com debounce, para não pedir a cada tecla)
  useEffect(() => {
    if (activeTab !== "audit") return;
    const timer = setTimeout(() => {
      void loadAudit(1, auditLoginFilter);
    }, 300);
    return () => clearTimeout(timer);
  }, [activeTab, loadAudit, auditLoginFilter]);

  // Debounced search for staff
  useEffect(() => {
    const timer = setTimeout(() => {
      void loadStaff(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, loadStaff]);

  // Stats calculation
  const stats = useMemo(() => {
    const total = staffList.length;
    const admins = staffList.filter((s) => s.isSuperAdmin || s.role === "ADMIN").length;
    const staffWithPerms = staffList.filter(
      (s) => !s.isSuperAdmin && s.role === "STAFF" && Object.keys(s.permissions || {}).length > 0,
    ).length;
    const staffWithoutPerms = staffList.filter(
      (s) => !s.isSuperAdmin && s.role === "STAFF" && Object.keys(s.permissions || {}).length === 0,
    ).length;
    return { total, admins, staffWithPerms, staffWithoutPerms };
  }, [staffList]);

  // Open Edit Permissions Modal
  const handleOpenEditPermissions = (staff: StaffUser) => {
    if (!catalog) return;
    setEditingStaff(staff);
    const initial: Record<string, PermissionLevel | "NONE"> = {};
    catalog.areas.forEach((area) => {
      const level = staff.permissions?.[area.area];
      initial[area.area] = level || "NONE";
    });
    setSelectedPermissions(initial);
  };

  // Save Permissions
  const handleSavePermissions = async () => {
    if (!editingStaff) return;
    setIsSavingPermissions(true);
    try {
      const permissionsToSave = Object.entries(selectedPermissions)
        .filter(([, level]) => level === "VIEW" || level === "MANAGE")
        .map(([area, level]) => ({
          area: area as PermissionArea,
          level: level as PermissionLevel,
        }));

      const res = await updateUserPermissions(editingStaff.login, {
        permissions: permissionsToSave,
      });

      showToast("Sucesso", res.message || "Permissões actualizadas com sucesso.", "success");
      setEditingStaff(null);
      void loadStaff(searchQuery);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Falha ao gravar permissões.";
      showToast("Erro ao gravar permissões", msg, "error");
    } finally {
      setIsSavingPermissions(false);
    }
  };

  // Open Role Modal
  const handleOpenRoleModal = (staff: StaffUser, newRole: "STAFF" | "ADMIN") => {
    setRoleModalTarget(staff);
    setTargetRole(newRole);
  };

  // Save Role
  const handleConfirmRoleChange = async () => {
    if (!roleModalTarget) return;
    setIsUpdatingRole(true);
    try {
      const res = await updateUserRole(roleModalTarget.login, { role: targetRole });
      showToast("Sucesso", res.message || "Papel actualizado com sucesso.", "success");
      setRoleModalTarget(null);
      void loadStaff(searchQuery);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Falha ao alterar papel.";
      showToast("Erro de alteração de papel", msg, "error");
    } finally {
      setIsUpdatingRole(false);
    }
  };

  // Batch permission actions
  const setAllPermissions = (level: PermissionLevel | "NONE") => {
    if (!catalog) return;
    const next: Record<string, PermissionLevel | "NONE"> = {};
    catalog.areas.forEach((area) => {
      if (level === "MANAGE" && !area.manage) {
        next[area.area] = "VIEW";
      } else {
        next[area.area] = level;
      }
    });
    setSelectedPermissions(next);
  };

  // Helper to format date
  const formatDate = (isoString?: string | null) => {
    if (!isoString) return "Nunca";
    try {
      return new Intl.DateTimeFormat("pt-AO", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Africa/Luanda",
      }).format(new Date(isoString));
    } catch {
      return isoString;
    }
  };

  // Diff comparison helper for audit log
  const renderAuditDiff = (entry: AccessAuditEntry) => {
    if (entry.action === "ROLE_CHANGED") {
      const beforeRaw = (entry.before as Record<string, string> | null)?.role;
      const afterRaw = (entry.after as Record<string, string> | null)?.role;
      const beforeRole = beforeRaw ? roleLabel(beforeRaw) : "—";
      const afterRole = afterRaw ? roleLabel(afterRaw) : "—";
      const isPromote = afterRaw === "ADMIN";
      return (
        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="text-text-muted">Papel:</span>
          <span className="line-through opacity-70">{beforeRole}</span>
          <Icon name="ArrowRight" size="xs" className="text-text-muted" />
          <span className={`font-bold ${isPromote ? "text-emerald-400" : "text-amber-400"}`}>
            {afterRole}
          </span>
        </div>
      );
    }

    if (entry.action === "PERMISSIONS_CHANGED") {
      const before = (entry.before || {}) as Record<string, string>;
      const after = (entry.after || {}) as Record<string, string>;

      const allKeys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
      if (allKeys.length === 0) {
        return <span className="text-xs text-text-muted">Sem alterações detalhadas</span>;
      }

      return (
        <div className="flex flex-wrap gap-2 text-xs font-mono">
          {allKeys.map((key) => {
            const b = before[key];
            const a = after[key];
            if (b === a) return null;

            const areaLabel = catalog?.areas.find((ca) => ca.area === key)?.label || key;

            if (!b && a) {
              return (
                <span
                  key={key}
                  className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-2 py-0.5 text-emerald-400 border border-emerald-500/20"
                >
                  <span className="font-bold">{areaLabel}:</span> +{levelLabel(a)}
                </span>
              );
            }

            if (b && !a) {
              return (
                <span
                  key={key}
                  className="inline-flex items-center gap-1 rounded bg-red-500/10 px-2 py-0.5 text-red-400 border border-red-500/20"
                >
                  <span className="font-bold">{areaLabel}:</span> removido ({levelLabel(b)})
                </span>
              );
            }

            return (
              <span
                key={key}
                className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-2 py-0.5 text-amber-400 border border-amber-500/20"
              >
                <span className="font-bold">{areaLabel}:</span> {levelLabel(b)} → {levelLabel(a)}
              </span>
            );
          })}
        </div>
      );
    }

    return null;
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Notification */}
      {toast && (
        <Toast
          title={toast.title}
          message={toast.message}
          variant={toast.variant}
          onClose={() => setToast(null)}
        />
      )}

      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-2xl font-black text-[#E040FB]">_</span>
            <h1 className="text-2xl font-black uppercase tracking-tight text-text-primary">
              Controlo de Acesso
            </h1>
            <Badge variant="primary" size="sm">
              Super Admin
            </Badge>
          </div>
          <p className="mt-1 text-sm text-text-muted">
            Gestão centralizada de permissões granulares por área e papéis operacionais do painel.
          </p>
        </div>

        {/* Tab buttons */}
        <div className="flex max-w-full items-center self-start overflow-x-auto rounded-lg border border-border bg-surface p-1 shadow-xs sm:self-auto">
          <button
            onClick={() => setActiveTab("staff")}
            className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-black uppercase tracking-wider transition-all ${
              activeTab === "staff"
                ? "bg-[#E040FB]/20 text-[#E040FB] shadow-xs"
                : "text-text-muted hover:text-text-primary"
            }`}
          >
            <Icon name="Users" size="xs" />
            <span>Equipa & Permissões</span>
          </button>
          <button
            onClick={() => setActiveTab("audit")}
            className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-black uppercase tracking-wider transition-all ${
              activeTab === "audit"
                ? "bg-[#E040FB]/20 text-[#E040FB] shadow-xs"
                : "text-text-muted hover:text-text-primary"
            }`}
          >
            <Icon name="History" size="xs" />
            <span>Auditoria</span>
          </button>
        </div>
      </div>

      {activeTab === "staff" && (
        <>
          {/* Stats Bar */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <Card className="border border-border bg-surface/50">
              <CardContent className="p-3 sm:p-4">
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0 text-[11px] leading-tight font-bold break-words uppercase text-text-muted sm:text-xs">Total com Acesso</span>
                  <Icon name="Users" size="sm" className="shrink-0 text-text-muted" />
                </div>
                <div className="mt-2 text-xl font-black sm:text-2xl text-text-primary">{stats.total}</div>
                <p className="text-[10px] leading-snug text-text-muted">Contas ativas com acesso ao painel</p>
              </CardContent>
            </Card>

            <Card className="border border-border bg-surface/50">
              <CardContent className="p-3 sm:p-4">
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0 text-[11px] leading-tight font-bold break-words uppercase text-text-muted sm:text-xs">Administradores</span>
                  <Icon name="ShieldCheck" size="sm" className="shrink-0 text-emerald-400" />
                </div>
                <div className="mt-2 text-xl font-black sm:text-2xl text-emerald-400">{stats.admins}</div>
                <p className="text-[10px] leading-snug text-text-muted">Acesso total irrestrito a todas as áreas</p>
              </CardContent>
            </Card>

            <Card className="border border-border bg-surface/50">
              <CardContent className="p-3 sm:p-4">
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0 text-[11px] leading-tight font-bold break-words uppercase text-text-muted sm:text-xs">Staff c/ Permissões</span>
                  <Icon name="Key" size="sm" className="shrink-0 text-brand-turquoise" />
                </div>
                <div className="mt-2 text-xl font-black sm:text-2xl text-brand-turquoise">{stats.staffWithPerms}</div>
                <p className="text-[10px] leading-snug text-text-muted">Acessos configurados por módulo</p>
              </CardContent>
            </Card>

            <Card className="border border-border bg-surface/50">
              <CardContent className="p-3 sm:p-4">
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0 text-[11px] leading-tight font-bold break-words uppercase text-text-muted sm:text-xs">Staff sem Acessos</span>
                  <Icon name="AlertTriangle" size="sm" className="shrink-0 text-amber-400" />
                </div>
                <div className="mt-2 text-xl font-black sm:text-2xl text-amber-400">{stats.staffWithoutPerms}</div>
                <p className="text-[10px] leading-snug text-text-muted">Contas novas aguardando atribuição</p>
              </CardContent>
            </Card>
          </div>

          {/* Search Bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Input
                placeholder="Pesquisar por nome ou login..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                iconLeft="Search"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
                >
                  <Icon name="X" size="xs" />
                </button>
              )}
            </div>

            <Button
              variant="secondary"
              iconLeft="RefreshCw"
              onClick={() => void loadStaff(searchQuery)}
              disabled={isLoadingStaff}
            >
              Actualizar Lista
            </Button>
          </div>

          {/* Staff Table */}
          <Card className="overflow-hidden border border-border bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-surface/80 text-[11px] font-black uppercase tracking-wider text-text-muted">
                  <tr>
                    <th className="px-4 py-3.5">Utilizador</th>
                    <th className="px-4 py-3.5">Papel</th>
                    <th className="px-4 py-3.5">Permissões Activas</th>
                    <th className="px-4 py-3.5">Último Login</th>
                    <th className="px-4 py-3.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isLoadingStaff ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-text-muted">
                        <div className="inline-flex items-center gap-2">
                          <Icon name="Loader2" size="sm" className="animate-spin text-[#E040FB]" />
                          <span>A carregar utilizadores...</span>
                        </div>
                      </td>
                    </tr>
                  ) : staffList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-text-muted">
                        <Icon name="SearchX" size="lg" className="mx-auto mb-2 opacity-50" />
                        <p className="font-semibold">Nenhum utilizador encontrado</p>
                        <p className="text-xs">Tente ajustar o termo de pesquisa.</p>
                      </td>
                    </tr>
                  ) : (
                    staffList.map((staff) => {
                      const isSuper = staff.isSuperAdmin;
                      const isAdmin = staff.role === "ADMIN";
                      const isSelf = staff.login.toLowerCase() === currentUser?.login.toLowerCase();
                      const permissionsCount = Object.keys(staff.permissions || {}).length;

                      return (
                        <tr
                          key={staff.id}
                          className="transition-colors hover:bg-surface-secondary/40"
                        >
                          {/* User info */}
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <Avatar
                                src={staff.imageUrl || undefined}
                                alt={staff.displayName}
                                fallback={staff.displayName.slice(0, 2).toUpperCase()}
                                size="md"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 font-bold text-text-primary">
                                  <span className="truncate">{staff.displayName}</span>
                                  {isSelf && (
                                    <span className="text-[10px] font-black uppercase text-[#E040FB]">
                                      (Tu)
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs font-mono text-text-muted">
                                  @{staff.login}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Role badge */}
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            {isSuper ? (
                              <Badge
                                variant="primary"
                                size="sm"
                                className="border-[#E040FB]/40 bg-[#E040FB]/10 text-[#E040FB]"
                              >
                                Super Admin
                              </Badge>
                            ) : isAdmin ? (
                              <Badge
                                variant="primary"
                                size="sm"
                                className="border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                              >
                                Administrador
                              </Badge>
                            ) : (
                              <Badge variant="secondary" size="sm">
                                Staff
                              </Badge>
                            )}
                          </td>

                          {/* Permissions summary */}
                          <td className="px-4 py-3.5">
                            {isSuper || isAdmin ? (
                              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                                <Icon name="CheckCircle2" size="xs" />
                                <span>Acesso Total (Todas as Áreas)</span>
                              </div>
                            ) : permissionsCount === 0 ? (
                              <div className="flex items-center gap-1.5 text-xs text-amber-400">
                                <Icon name="AlertTriangle" size="xs" />
                                <span>Sem acessos atribuídos</span>
                              </div>
                            ) : (
                              <div className="flex flex-wrap gap-1.5 max-w-md">
                                {Object.entries(staff.permissions).map(([areaKey, level]) => {
                                  const areaItem = catalog?.areas.find((a) => a.area === areaKey);
                                  const label = areaItem?.label || areaKey;
                                  const isManage = level === "MANAGE";
                                  return (
                                    <span
                                      key={areaKey}
                                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold ${
                                        isManage
                                          ? "bg-brand-turquoise/10 text-brand-turquoise border border-brand-turquoise/30"
                                          : "bg-surface-secondary text-text-muted border border-border"
                                      }`}
                                      title={isManage ? "Gestão total" : "Apenas visualização"}
                                    >
                                      <span>{label}</span>
                                      <span className="text-[9px] opacity-75 font-mono uppercase">
                                        ({levelLabel(level)})
                                      </span>
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </td>

                          {/* Last login */}
                          <td className="px-4 py-3.5 whitespace-nowrap text-xs text-text-muted">
                            {formatDate(staff.lastLoginAt)}
                          </td>

                          {/* Actions */}
                          <td className="px-4 py-3.5 whitespace-nowrap text-right">
                            {!staff.editable ? (
                              <span className="text-xs font-semibold text-text-muted italic">
                                Protegido
                              </span>
                            ) : (
                              <div className="inline-flex items-center justify-end gap-2">
                                {isAdmin ? (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    iconLeft="UserMinus"
                                    onClick={() => handleOpenRoleModal(staff, "STAFF")}
                                    disabled={isSelf}
                                  >
                                    Despromover a Staff
                                  </Button>
                                ) : (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="primary"
                                      iconLeft="Key"
                                      onClick={() => handleOpenEditPermissions(staff)}
                                      disabled={isSelf || !catalog}
                                    >
                                      Permissões
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      iconLeft="ShieldCheck"
                                      onClick={() => handleOpenRoleModal(staff, "ADMIN")}
                                      disabled={isSelf}
                                    >
                                      Promover a Admin
                                    </Button>
                                  </>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {activeTab === "audit" && (
        <div className="space-y-4">
          {/* Audit Filter */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-md flex-1">
              <Input
                placeholder="Filtrar por login do autor ou do alvo..."
                value={auditLoginFilter}
                onChange={(e) => setAuditLoginFilter(e.target.value)}
                iconLeft="Filter"
              />
              {auditLoginFilter && (
                <button
                  onClick={() => setAuditLoginFilter("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
                >
                  <Icon name="X" size="xs" />
                </button>
              )}
            </div>

            <Button
              variant="secondary"
              iconLeft="RefreshCw"
              onClick={() => void loadAudit(1, auditLoginFilter)}
              disabled={isLoadingAudit}
            >
              Actualizar Auditoria
            </Button>
          </div>

          {/* Audit List Table */}
          <Card className="overflow-hidden border border-border bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-surface/80 text-[11px] font-black uppercase tracking-wider text-text-muted">
                  <tr>
                    <th className="px-4 py-3.5">Data & Hora</th>
                    <th className="px-4 py-3.5">Autor</th>
                    <th className="px-4 py-3.5">Alvo</th>
                    <th className="px-4 py-3.5">Acção</th>
                    <th className="px-4 py-3.5">Detalhes da Alteração</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isLoadingAudit ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-text-muted">
                        <div className="inline-flex items-center gap-2">
                          <Icon name="Loader2" size="sm" className="animate-spin text-[#E040FB]" />
                          <span>A carregar auditoria...</span>
                        </div>
                      </td>
                    </tr>
                  ) : auditEntries.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-text-muted">
                        <Icon name="Inbox" size="lg" className="mx-auto mb-2 opacity-50" />
                        <p className="font-semibold">Nenhum registo de auditoria encontrado</p>
                      </td>
                    </tr>
                  ) : (
                    auditEntries.map((entry) => (
                      <tr
                        key={entry.id}
                        className="transition-colors hover:bg-surface-secondary/40"
                      >
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-text-muted">
                          {formatDate(entry.createdAt)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="font-mono text-xs font-bold text-text-primary">
                            @{entry.actorLogin}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="font-mono text-xs font-bold text-[#E040FB]">
                            @{entry.targetLogin}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {entry.action === "ROLE_CHANGED" ? (
                            <Badge variant="warning" size="sm">
                              Papel Alterado
                            </Badge>
                          ) : (
                            <Badge variant="info" size="sm">
                              Permissões Alteradas
                            </Badge>
                          )}
                        </td>
                        <td className="px-4 py-3">{renderAuditDiff(entry)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {auditPagination.totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-text-muted">
                <div>
                  A mostrar página <span className="font-bold text-text-primary">{auditPagination.page}</span> de{" "}
                  <span className="font-bold text-text-primary">{auditPagination.totalPages}</span> ({auditPagination.total} registos)
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    iconLeft="ChevronLeft"
                    disabled={!auditPagination.hasPreviousPage || isLoadingAudit}
                    onClick={() => void loadAudit(auditPagination.page - 1, auditLoginFilter)}
                  >
                    Anterior
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    iconLeft="ChevronRight"
                    disabled={!auditPagination.hasNextPage || isLoadingAudit}
                    onClick={() => void loadAudit(auditPagination.page + 1, auditLoginFilter)}
                  >
                    Seguinte
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Permissions Edit Modal */}
      {editingStaff && catalog && (
        <Modal
          isOpen={true}
          onClose={() => setEditingStaff(null)}
          title={`Editar Permissões — ${editingStaff.displayName}`}
          description={`Configurar permissões granulares por área para @${editingStaff.login}. As áreas sem selecção ficarão sem acesso.`}
          size="2xl"
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setAllPermissions("MANAGE")}
                >
                  Conceder Tudo
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setAllPermissions("NONE")}
                >
                  Limpar Tudo
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  onClick={() => setEditingStaff(null)}
                  disabled={isSavingPermissions}
                >
                  Cancelar
                </Button>
                <Button
                  variant="primary"
                  iconLeft="Save"
                  onClick={() => void handleSavePermissions()}
                  disabled={isSavingPermissions}
                >
                  {isSavingPermissions ? "A Guardar..." : "Guardar Alterações"}
                </Button>
              </div>
            </div>
          }
        >
          <div className="space-y-4 py-2">
            <div className="rounded-lg border border-border bg-surface-secondary/50 p-3 text-xs text-text-muted flex items-start gap-2">
              <Icon name="Info" size="sm" className="shrink-0 text-brand-turquoise mt-0.5" />
              <div>
                <span className="font-bold text-text-primary">Nota sobre os níveis:</span> O nível{" "}
                <span className="font-bold text-brand-turquoise">Gerir</span> permite criar, editar e apagar recursos da área
                (inclui visualização). O nível <span className="font-bold text-text-primary">Ver</span> permite apenas
                consulta. Áreas como <span className="italic">Relatórios</span> são exclusivas para visualização.
              </div>
            </div>

            <div className="divide-y divide-border rounded-lg border border-border bg-surface overflow-hidden">
              {catalog.areas.map((areaItem: CatalogArea) => {
                const currentLevel = selectedPermissions[areaItem.area] || "NONE";
                const hasManage = Boolean(areaItem.manage);

                return (
                  <div
                    key={areaItem.area}
                    className="p-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between hover:bg-surface-secondary/30 transition-colors"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-bold text-sm text-text-primary flex flex-wrap items-center gap-2">
                        <span>{areaItem.label}</span>
                        {!hasManage && (
                          <Badge variant="secondary" size="sm">
                            Só Leitura
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-text-muted mt-0.5 line-clamp-1">
                        {currentLevel === "MANAGE" && areaItem.manage
                          ? areaItem.manage
                          : currentLevel === "VIEW" && areaItem.view
                          ? areaItem.view
                          : "Sem acesso a este módulo"}
                      </p>
                    </div>

                    {/* Radio Options */}
                    <div className="flex items-center gap-1.5 shrink-0 self-start bg-surface-secondary p-1 rounded-lg border border-border/80 sm:self-auto">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedPermissions((prev) => ({ ...prev, [areaItem.area]: "NONE" }))
                        }
                        className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${
                          currentLevel === "NONE"
                            ? "bg-red-500/20 text-red-400 shadow-xs"
                            : "text-text-muted hover:text-text-primary"
                        }`}
                      >
                        Sem Acesso
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setSelectedPermissions((prev) => ({ ...prev, [areaItem.area]: "VIEW" }))
                        }
                        className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${
                          currentLevel === "VIEW"
                            ? "bg-brand-turquoise/20 text-brand-turquoise shadow-xs"
                            : "text-text-muted hover:text-text-primary"
                        }`}
                      >
                        Ver
                      </button>

                      <button
                        type="button"
                        disabled={!hasManage}
                        onClick={() =>
                          setSelectedPermissions((prev) => ({ ...prev, [areaItem.area]: "MANAGE" }))
                        }
                        className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${
                          !hasManage
                            ? "opacity-30 cursor-not-allowed text-text-muted"
                            : currentLevel === "MANAGE"
                            ? "bg-purple-500/20 text-[#E040FB] shadow-xs"
                            : "text-text-muted hover:text-text-primary"
                        }`}
                        title={!hasManage ? "Esta área não tem nível de gestão" : undefined}
                      >
                        Gerir
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Modal>
      )}

      {/* Role Confirmation Modal */}
      {roleModalTarget && (
        <Modal
          isOpen={true}
          onClose={() => setRoleModalTarget(null)}
          title={targetRole === "ADMIN" ? "Promover a Administrador" : "Despromover a Staff"}
          size="md"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                variant="secondary"
                onClick={() => setRoleModalTarget(null)}
                disabled={isUpdatingRole}
              >
                Cancelar
              </Button>
              <Button
                variant={targetRole === "ADMIN" ? "primary" : "destructive"}
                onClick={() => void handleConfirmRoleChange()}
                disabled={isUpdatingRole}
              >
                {isUpdatingRole
                  ? "A Processar..."
                  : targetRole === "ADMIN"
                  ? "Confirmar Promoção"
                  : "Confirmar Despromoção"}
              </Button>
            </div>
          }
        >
          <div className="py-2 space-y-4">
            <div className="flex items-center gap-3 rounded-lg border border-border bg-surface-secondary/40 p-3">
              <Avatar
                src={roleModalTarget.imageUrl || undefined}
                alt={roleModalTarget.displayName}
                fallback={roleModalTarget.displayName.slice(0, 2).toUpperCase()}
                size="md"
              />
              <div className="min-w-0">
                <div className="font-bold text-text-primary break-words">{roleModalTarget.displayName}</div>
                <div className="text-xs font-mono text-text-muted break-all">@{roleModalTarget.login}</div>
              </div>
            </div>

            {targetRole === "ADMIN" ? (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                <p className="font-bold mb-1">Acesso Total Irrestrito:</p>
                <p>
                  Ao promover esta conta a <span className="font-bold">Administrador</span>, o utilizador passará a ter
                  acesso a <span className="underline">todas as áreas e operações</span> do painel sem restrições. As
                  suas permissões anteriores de Staff continuarão gravadas em segurança.
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">
                <p className="font-bold mb-1">Remoção de Acesso Total:</p>
                <p>
                  Ao despromover esta conta a <span className="font-bold">Staff</span>, o utilizador deixará de ter
                  acesso irrestrito e voltará a ter estritamente as permissões que tinha configuradas individualmente.
                </p>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
