"use client";

import React, { useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Table } from "@/components/ui/Table";
import {
  ErrorBox,
  PaceHeader,
  SafetyLimitAlert,
  useCanManagePace,
} from "@/components/pace/PaceShared";
import { importPaceCsv, readImportError } from "@/lib/pace/client";
import { SMT_REQUIRED_COLUMNS, describeEnforcement } from "@/lib/pace/format";
import type { PaceImportErrorPayload, PaceImportResult } from "@/lib/pace/types";

const MAX_BYTES = 5 * 1024 * 1024;

export default function PaceImportPage() {
  const canManage = useCanManagePace();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [result, setResult] = useState<PaceImportResult | null>(null);
  const [failure, setFailure] = useState<PaceImportErrorPayload | null>(null);

  const pickFile = (candidate: File | undefined) => {
    setResult(null);
    setFailure(null);
    if (!candidate) return;
    if (!candidate.name.toLowerCase().endsWith(".csv")) {
      setFile(null);
      setFailure({ message: "Escolha um ficheiro .csv exportado do SMT." });
      return;
    }
    if (candidate.size > MAX_BYTES) {
      setFile(null);
      setFailure({ message: "O ficheiro tem mais de 5 MB." });
      return;
    }
    setFile(candidate);
  };

  const submit = async () => {
    if (!file) return;
    setIsImporting(true);
    setResult(null);
    setFailure(null);
    try {
      setResult(await importPaceCsv(file));
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
    } catch (error) {
      setFailure(
        readImportError(error) ?? {
          message: error instanceof Error ? error.message : "Não foi possível importar o ficheiro.",
        },
      );
      // Permite voltar a escolher o mesmo ficheiro depois de o corrigir.
      if (inputRef.current) inputRef.current.value = "";
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="animate-fade-in relative z-10 space-y-8">
      <PaceHeader
        title="Importar CSV"
        description="Carrega o pace exportado do Student Management Tool da Intra. Serve para a carga inicial e para corrigir avisos da Intra que se tenham perdido."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <Card elevation="sm" radius="lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Icon name="Info" size="md" /> Como exportar
            </CardTitle>
          </CardHeader>
          <CardContent className="text-text-secondary space-y-4 text-sm leading-relaxed">
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                Intra → <strong>Student Management</strong> →{" "}
                <strong>Student Management Tool</strong>.
              </li>
              <li>
                Filtro <strong>Campus = 42 Luanda</strong>. Não filtrar por pace.
              </li>
              <li>
                Em <strong>Columns</strong>, seleccionar as colunas obrigatórias:
                <div className="mt-2 flex flex-wrap gap-1">
                  {SMT_REQUIRED_COLUMNS.map((col) => (
                    <code
                      key={col}
                      className="bg-secondary/50 border-border border px-1.5 py-0.5 text-xs"
                    >
                      {col}
                    </code>
                  ))}
                </div>
              </li>
              <li>
                <strong>Export to CSV</strong>.
              </li>
            </ol>
            <p className="flex items-start gap-2 border border-amber-500/50 bg-amber-500/10 p-3 font-bold text-amber-700 dark:text-amber-400">
              <Icon name="AlertTriangle" size="sm" className="mt-0.5 shrink-0" />
              Não abra o ficheiro no Excel antes de importar: altera datas e números.
            </p>
          </CardContent>
        </Card>

        <Card elevation="md" radius="lg" cutCorner>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Icon name="FileUp" size="md" /> Ficheiro
            </CardTitle>
            <CardDescription>
              .csv, até 5 MB. Se alguma linha tiver erros, nada é importado.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                pickFile(e.dataTransfer.files?.[0]);
              }}
              className={`flex w-full flex-col items-center justify-center gap-2 border-2 border-dashed p-6 text-center transition-colors sm:p-10 ${
                isDragging
                  ? "border-module-accent bg-module-accent/10"
                  : "border-border hover:border-module-accent/60"
              }`}
            >
              <Icon name="Upload" size="xl" className="text-text-muted" />
              {file ? (
                <span className="text-text-primary text-sm font-black break-all">
                  {file.name}{" "}
                  <span className="text-text-muted font-normal">
                    ({Math.ceil(file.size / 1024)} KB)
                  </span>
                </span>
              ) : (
                <span className="text-text-secondary text-sm">
                  Arraste o ficheiro para aqui ou <strong>clique para escolher</strong>
                </span>
              )}
            </button>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
            <Button
              variant="brand"
              fullWidth
              iconLeft="Upload"
              onClick={submit}
              isLoading={isImporting}
              disabled={!file || isImporting || !canManage}
            >
              {isImporting ? "A importar..." : "Importar"}
            </Button>
            {!canManage && (
              <p className="text-text-muted text-xs">
                Só quem tem permissão de gestão do pace pode importar.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {result && (
        <div className="space-y-3">
          <div className="flex items-start gap-3 border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-400">
            <Icon name="CheckCircle2" size="md" className="mt-0.5 shrink-0" />
            <div className="space-y-1">
              <p className="font-black">{result.message}</p>
              {result.skippedOtherCampus > 0 && (
                <p>{result.skippedOtherCampus} linha(s) de outros campus foram ignoradas.</p>
              )}
              <p>
                Efeito: {describeEnforcement(result.enforcement)}{" "}
                {result.enforcement.suspended === 0 && result.enforcement.restored === 0 && (
                  <span className="opacity-80">Sem regras activas, nada muda — é normal.</span>
                )}
              </p>
            </div>
          </div>
          <SafetyLimitAlert summary={result.enforcement} />
        </div>
      )}

      {failure && (
        <div className="space-y-3">
          <ErrorBox>
            {failure.message}
            {(failure.errors?.length || failure.requiredColumns) && (
              <span className="mt-1 block font-normal">
                Nada foi importado. Corrija e importe de novo.
              </span>
            )}
          </ErrorBox>
          {failure.errors && failure.errors.length > 0 && (
            <Card elevation="sm" radius="lg">
              <CardContent className="p-0">
                <Table
                  data={failure.errors}
                  keyExtractor={(e) => `${e.line}-${e.message}`}
                  columns={[
                    { key: "line", header: "Linha", render: (e) => <strong>{e.line}</strong> },
                    { key: "message", header: "Problema" },
                  ]}
                />
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
