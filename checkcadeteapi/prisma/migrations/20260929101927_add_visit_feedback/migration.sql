-- CreateTable
CREATE TABLE "VisitFeedback" (
    "id" TEXT NOT NULL,
    "inviteId" TEXT NOT NULL,
    "participantId" TEXT,
    "managedEventId" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nomeEmpresa" TEXT NOT NULL,
    "setor" TEXT NOT NULL,
    "nomeRepresentante" TEXT NOT NULL,
    "cargo" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "dataVisita" TEXT NOT NULL,
    "duracaoVisita" TEXT NOT NULL,
    "numeroParticipantes" INTEGER NOT NULL,
    "areasInteresse" TEXT[],
    "objectivosParceria" TEXT[],
    "perfilProcurado" TEXT,
    "nivelUrgencia" TEXT NOT NULL,
    "notaInstalacoes" INTEGER NOT NULL,
    "notaEquipamentos" INTEGER NOT NULL,
    "notaAmbiente" INTEGER NOT NULL,
    "notaMetodologia" INTEGER NOT NULL,
    "notaOrganizacao" INTEGER NOT NULL,
    "conheciaMetodologia" TEXT NOT NULL,
    "comentarioInfra" TEXT,
    "notaReceptividade" INTEGER NOT NULL,
    "notaApresentacao" INTEGER NOT NULL,
    "notaConhecimento" INTEGER NOT NULL,
    "notaProfissionalismo" INTEGER NOT NULL,
    "notaAutonomia" INTEGER NOT NULL,
    "destaquePositivo" TEXT,
    "interessadoParceria" TEXT NOT NULL,
    "tiposColaboracao" TEXT[],
    "prazoInicio" TEXT,
    "numeroVagas" INTEGER,
    "aceitaSeguimento" BOOLEAN NOT NULL DEFAULT false,
    "observacoesParceria" TEXT,
    "notaGeral" INTEGER NOT NULL,
    "recomendacaoNps" INTEGER NOT NULL,
    "pontosFortes" TEXT,
    "sugestoesMelhoria" TEXT,
    "autorizaDivulgacao" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VisitFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VisitFeedback_inviteId_key" ON "VisitFeedback"("inviteId");

-- CreateIndex
CREATE INDEX "VisitFeedback_managedEventId_idx" ON "VisitFeedback"("managedEventId");

-- CreateIndex
CREATE INDEX "VisitFeedback_participantId_idx" ON "VisitFeedback"("participantId");

-- CreateIndex
CREATE INDEX "VisitFeedback_submittedAt_idx" ON "VisitFeedback"("submittedAt");

-- CreateIndex
CREATE INDEX "VisitFeedback_setor_idx" ON "VisitFeedback"("setor");

-- CreateIndex
CREATE INDEX "VisitFeedback_interessadoParceria_idx" ON "VisitFeedback"("interessadoParceria");

-- CreateIndex
CREATE INDEX "VisitFeedback_recomendacaoNps_idx" ON "VisitFeedback"("recomendacaoNps");

-- AddForeignKey
ALTER TABLE "VisitFeedback" ADD CONSTRAINT "VisitFeedback_managedEventId_fkey" FOREIGN KEY ("managedEventId") REFERENCES "ManagedEvent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisitFeedback" ADD CONSTRAINT "VisitFeedback_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "ManagedEventParticipant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
