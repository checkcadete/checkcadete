import { PendingVisitFeedback } from '../integrations/42ping/42ping.service';

export function mapPendingVisitFeedback(
    feedback: PendingVisitFeedback,
) {
    return {
        inviteId: feedback.invite_id,
        participantId: feedback.participant_id,
        managedEventId: feedback.managed_event_id,
        submittedAt: new Date(feedback.submitted_at),

        nomeEmpresa: feedback.nome_empresa,
        setor: feedback.setor,
        nomeRepresentante: feedback.nome_representante,
        cargo: feedback.cargo,
        email: feedback.email,
        telefone: feedback.telefone,
        dataVisita: feedback.data_visita,
        duracaoVisita: feedback.duracao_visita,
        numeroParticipantes: feedback.numero_participantes,

        areasInteresse: feedback.areas_interesse,
        objectivosParceria: feedback.objectivos_parceria,
        perfilProcurado: feedback.perfil_procurado,
        nivelUrgencia: feedback.nivel_urgencia,

        notaInstalacoes: feedback.nota_instalacoes,
        notaEquipamentos: feedback.nota_equipamentos,
        notaAmbiente: feedback.nota_ambiente,
        notaMetodologia: feedback.nota_metodologia,
        notaOrganizacao: feedback.nota_organizacao,
        conheciaMetodologia: feedback.conhecia_metodologia,
        comentarioInfra: feedback.comentario_infra,

        notaReceptividade: feedback.nota_receptividade,
        notaApresentacao: feedback.nota_apresentacao,
        notaConhecimento: feedback.nota_conhecimento,
        notaProfissionalismo: feedback.nota_profissionalismo,
        notaAutonomia: feedback.nota_autonomia,
        destaquePositivo: feedback.destaque_positivo,

        interessadoParceria: feedback.interessado_parceria,
        tiposColaboracao: feedback.tipos_colaboracao,
        prazoInicio: feedback.prazo_inicio,
        numeroVagas: feedback.numero_vagas,
        aceitaSeguimento: feedback.aceita_seguimento,
        observacoesParceria: feedback.observacoes_parceria,

        notaGeral: feedback.nota_geral,
        recomendacaoNps: feedback.recomendacao_nps,
        pontosFortes: feedback.pontos_fortes,
        sugestoesMelhoria: feedback.sugestoes_melhoria,
        autorizaDivulgacao: feedback.autoriza_divulgacao,
    };
}