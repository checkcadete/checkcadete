export interface TutorialChapter {
  time: number; // in seconds
  label: string;
  description: string;
}

export interface TutorialStep {
  stepNumber: number;
  title: string;
  detail: string;
  tip?: string;
}

export interface SimulationScene {
  title: string;
  subtitle: string;
  actionText: string;
  highlightSelector?: string;
  mockUiType:
    | "dashboard"
    | "eventos"
    | "refeicoes"
    | "cursos"
    | "gestao-eventos"
    | "42ping"
    | "relatorios"
    | "analises"
    | "bloqueados"
    | "pace"
    | "playstation";
  metrics?: { label: string; value: string; color?: string }[];
  narration: string;
}

export interface ModuleTutorial {
  id: string;
  moduleId: string;
  title: string;
  subtitle: string;
  badge: string;
  category:
    "Operação Diária" | "Pedagogia & Cadetes" | "Parcerias & Estratégia" | "Lazer & Comunidade";
  color: string;
  icon: string;
  route: string;
  duration: string; // e.g. "2:30"
  durationSeconds: number;
  difficulty: "Iniciante" | "Intermédio" | "Avançado";
  description: string;
  externalVideoUrl?: string; // MP4 or streaming link if available
  chapters: TutorialChapter[];
  steps: TutorialStep[];
  scenes: SimulationScene[];
  keyTakeaways: string[];
}

export const TUTORIALS: ModuleTutorial[] = [
  {
    id: "painel",
    moduleId: "painel",
    title: "Painel Geral & Monitorização",
    subtitle: "Visão consolidada em tempo real de cadetes, refeições, eventos e alertas da escola.",
    badge: "Visão Geral",
    category: "Operação Diária",
    color: "#14E8C4",
    icon: "Home",
    route: "/backoffice",
    duration: "2:15",
    durationSeconds: 135,
    difficulty: "Iniciante",
    description:
      "O Painel Geral é o centro de comando do CheckCadete. Aqui encontra um resumo imediato de todos os cadetes ativos, o estado da cantina, eventos em curso e alertas que requerem atenção da equipa.",
    chapters: [
      {
        time: 0,
        label: "Boas-vindas ao Painel",
        description: "Apresentação da interface e disposição dos cartões KPI.",
      },
      {
        time: 30,
        label: "Métricas em Tempo Real",
        description: "Como ler o fluxo de cadetes no campus e contagem de refeições.",
      },
      {
        time: 65,
        label: "Alertas e Notificações",
        description: "Identificação de anomalias, bloqueios recentes e avisos do sistema.",
      },
      {
        time: 100,
        label: "Atalhos Rápidos de Acesso",
        description: "Navegação rápida para os módulos com maior urgência operacional.",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Verificar o cabeçalho de estado",
        detail:
          "Ao iniciar o dia, confirme que todos os serviços (Intra API, leitor QR, banco de dados) exibem indicador verde de atividade operacional.",
        tip: "Se vir algum indicador amarelo ou vermelho, clique em 'Actualizar' antes de iniciar o atendimento presencial.",
      },
      {
        stepNumber: 2,
        title: "Auditar os cartões KPI superiores",
        detail:
          "Analise o total de cadetes presentes no campus e o progresso da lotação em relação à capacidade máxima do edifício.",
      },
      {
        stepNumber: 3,
        title: "Examinar a lista de alertas rápidos",
        detail:
          "Verifique se existem cadetes sinalizados por excesso de faltas, bloqueios cautelares ou incidentes no espaço de lazer.",
        tip: "Pode clicar diretamente no alerta para saltar para a ficha do cadete.",
      },
    ],
    scenes: [
      {
        title: "Aceder ao Dashboard Principal",
        subtitle: "A visão consolidada da 42 Luanda",
        actionText: "A carregar métricas consolidadas do campus...",
        mockUiType: "dashboard",
        metrics: [
          { label: "Cadetes no Campus", value: "142", color: "#14E8C4" },
          { label: "Refeições Servidas", value: "89/150", color: "#F4763C" },
          { label: "Eventos Hoje", value: "2", color: "#A9A4FF" },
        ],
        narration:
          "O Painel dá-lhe a radiografia em tempo real da escola: presença de cadetes, estado da cantina e alertas do dia.",
      },
      {
        title: "Análise de Lotação & Fluxo",
        subtitle: "Monitorização de segurança e conforto",
        actionText: "A auditar taxa de ocupação dos clusters...",
        mockUiType: "dashboard",
        metrics: [
          { label: "Cluster 1", value: "92% ocupado" },
          { label: "Cluster 2", value: "68% ocupado" },
        ],
        narration:
          "Acompanhe as áreas de maior densidade para garantir o cumprimento das normas do campus e apoio ao staff.",
      },
    ],
    keyTakeaways: [
      "Mantenha o Painel aberto no posto de controlo para receber notificações em tempo real.",
      "O botão de alternância de tema no topo permite mudar entre modo escuro e claro sem perder o estado.",
    ],
  },
  {
    id: "gestao-eventos",
    moduleId: "gestao-eventos",
    title: "Gestão de Eventos Operacionais",
    subtitle:
      "Criação de eventos, convidados externos, QR Codes, Check-in/Check-out e credenciais em PDF.",
    badge: "Módulo Completo",
    category: "Operação Diária",
    color: "#A9A4FF",
    icon: "ClipboardList",
    route: "/backoffice/gestao-eventos",
    duration: "3:40",
    durationSeconds: 220,
    difficulty: "Intermédio",
    description:
      "A Gestão de Eventos permite criar e coordenar eventos autónomos (hackathons, palestras, conferências), gerir listas de participantes, gerar credenciais em QR Code e controlar entradas e saídas no portão com a câmara.",
    chapters: [
      {
        time: 0,
        label: "Visão Geral & Indicadores",
        description: "Métricas em tempo real de participantes, eventos e taxas de ocupação.",
      },
      {
        time: 25,
        label: "Criar Novo Evento",
        description: "Preenchimento do formulário com nome, descrição, espaço e data.",
      },
      {
        time: 55,
        label: "Lista de Participantes & QR Codes",
        description: "Consulta de convidados e emissão de credencial individual com QR Code.",
      },
      {
        time: 95,
        label: "Emissão & Pré-visualização de Convites",
        description: "Geração em lote de convites oficiais em PDF timbrado 42 Luanda.",
      },
      {
        time: 140,
        label: "Controlo de Presenças na Portaria",
        description: "Check-in e check-out em tempo real com auditoria de saídas.",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Criar o evento no sistema",
        detail:
          "Clique em 'Novo Evento', preencha o nome, tipo (Conferência, Workshop, Hackathon), data, horário e capacidade máxima.",
        tip: "Definir organizador correto garante que os convites timbrados saiam com o cabeçalho institucional apropriado.",
      },
      {
        stepNumber: 2,
        title: "Importar participantes por ficheiro CSV",
        detail:
          "Transfira o template CSV oficial, insira os dados dos convidados (nome, email, telefone, categoria) e importe o ficheiro.",
        tip: "O sistema valida duplicados e formatos de email antes de gravar na base de dados.",
      },
      {
        stepNumber: 3,
        title: "Emitir convites e credenciais QR Code",
        detail:
          "Aceda ao separador 'Convites' e clique em 'Ver todos os convites' para gerar um PDF consolidado pronto a imprimir ou enviar por email.",
      },
      {
        stepNumber: 4,
        title: "Operar a portaria (Check-in / Check-out)",
        detail:
          "No dia do evento, use os separadores 'Check-in' e 'Check-out' com a câmara do dispositivo para registar entradas e saídas instantâneas.",
      },
    ],
    scenes: [
      {
        title: "Criação de Evento & Metadados",
        subtitle: "Configurar hackathon ou conferência",
        actionText: "A preencher formulário do novo evento institucional...",
        mockUiType: "gestao-eventos",
        metrics: [
          { label: "Capacidade", value: "80 pessoas" },
          { label: "Tipo", value: "Hackathon 42" },
        ],
        narration:
          "Defina os parâmetros do evento: nome, horário, local e organizador para preparar o credenciamento.",
      },
      {
        title: "Importação e Validação de Convidados",
        subtitle: "Template CSV estruturado",
        actionText: "A validar 45 linhas do ficheiro CSV...",
        mockUiType: "gestao-eventos",
        metrics: [
          { label: "Importados", value: "45 com sucesso", color: "#10B981" },
          { label: "Erros", value: "0", color: "#14E8C4" },
        ],
        narration:
          "Com o template oficial, o sistema importa centenas de participantes em segundos sem duplicados.",
      },
      {
        title: "Leitor de QR Code na Portaria",
        subtitle: "Check-in seguro e validação única",
        actionText: "A ler credencial QR Code do convidado...",
        mockUiType: "gestao-eventos",
        metrics: [
          { label: "Entrada", value: "Confirmada", color: "#10B981" },
          { label: "No campus", value: "45 pessoas", color: "#A9A4FF" },
        ],
        narration:
          "Cada QR Code só permite uma entrada e uma saída autorizadas pelo servidor da 42 Luanda.",
      },
    ],
    keyTakeaways: [
      "Cada QR Code é individual e de uso único por sessão de entrada e saída.",
      "No final do evento, exporte o Relatório Geral em PDF para arquivo e auditoria da direção.",
    ],
  },
  {
    id: "42ping",
    moduleId: "42ping",
    title: "42Ping — Feedback de Parcerias",
    subtitle:
      "Sincronização de formulários de visitantes, cálculo de NPS, recrutamento e apoio à decisão.",
    badge: "Parcerias & Relações",
    category: "Parcerias & Estratégia",
    color: "#2FD4B6",
    icon: "Globe",
    route: "/backoffice/42ping",
    duration: "2:45",
    durationSeconds: 165,
    difficulty: "Intermédio",
    description:
      "O módulo 42Ping recolhe e analisa o que as organizações e empresas parceiras escrevem após visitarem o campus da 42 Luanda. Inclui cálculo de NPS, métricas de interesse de patrocínio e oportunidades de estágio.",
    chapters: [
      {
        time: 0,
        label: "O que é o 42Ping",
        description: "Ligação entre o portal público de parcerias e a gestão interna.",
      },
      {
        time: 35,
        label: "Sincronização de Avaliações",
        description: "Como sincronizar respostas manuais ou aguardar o ciclo horário automático.",
      },
      {
        time: 75,
        label: "Análise de NPS & Satisfação",
        description: "Interpretação do Net Promoter Score e pontuações de infraestrutura.",
      },
      {
        time: 120,
        label: "Oportunidades de Emprego",
        description: "Deteção de vagas declaradas e empresas com intenção de contratar cadetes.",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Sincronizar com o 42Ping público",
        detail:
          "Clique no botão 'Sincronizar com 42Ping' no topo direito do ecrã para descarregar imediatamente as respostas recém-submetidas por parceiros.",
        tip: "O sistema também faz sincronização automática de hora a hora em segundo plano.",
      },
      {
        stepNumber: 2,
        title: "Filtrar por evento ou ver visão geral",
        detail:
          "Utilize o seletor para analisar todas as visitas ou isolar as respostas de uma comitiva específica.",
      },
      {
        stepNumber: 3,
        title: "Explorar o separador 'Oportunidades'",
        detail:
          "Identifique empresas com interesse imediato de contratação ('Leads Quentes') para encaminhar para a coordenação de empregabilidade.",
      },
      {
        stepNumber: 4,
        title: "Exportar Relatório Executivo em PDF",
        detail:
          "Gere o relatório formatado com gráficos e recomendações da inteligência do sistema para envio à direção.",
      },
    ],
    scenes: [
      {
        title: "Sincronização com o 42Ping",
        subtitle: "Importar feedbacks dos parceiros",
        actionText: "A ligar ao servidor público do 42Ping...",
        mockUiType: "42ping",
        metrics: [
          { label: "Sincronizadas", value: "+12 novas avaliações", color: "#2FD4B6" },
          { label: "NPS Médio", value: "88 pontos", color: "#10B981" },
        ],
        narration:
          "Sincronize as respostas deixadas pelas empresas no formulário de visita com um só clique.",
      },
      {
        title: "Painel de Oportunidades & Recrutamento",
        subtitle: "Potenciais vagas para cadetes",
        actionText: "A filtrar empresas com interesse em contratar...",
        mockUiType: "42ping",
        metrics: [
          { label: "Vagas Declaradas", value: "35 vagas", color: "#14E8C4" },
          { label: "Interesse em Parceria", value: "92%", color: "#2FD4B6" },
        ],
        narration:
          "Descubra que empresas querem financiar bolsas ou recrutar cadetes da 42 Luanda.",
      },
    ],
    keyTakeaways: [
      "Use as respostas de feedback para alimentar os relatórios trimestrais do conselho de administração.",
      "As avaliações podem ser filtradas por setor de atividade (Banca, Telecomunicações, Energia, etc.).",
    ],
  },
  {
    id: "refeicoes",
    moduleId: "refeicoes",
    title: "Refeições & Controlo de Cantina",
    subtitle:
      "Validação diária de refeições, leitura de cartões/QR Code de cadetes e prevenção de duplicados.",
    badge: "Operação Crítica",
    category: "Operação Diária",
    color: "#F4763C",
    icon: "Coffee",
    route: "/backoffice/refeicoes",
    duration: "2:20",
    durationSeconds: 140,
    difficulty: "Iniciante",
    description:
      "A gestão de refeições assegura o serviço da cantina da 42 Luanda. Permite registar o consumo diário de cadetes por leitura rápida de QR code, controlar limites por turno (almoço/jantar) e auditar desperdício.",
    chapters: [
      {
        time: 0,
        label: "Visão Geral da Cantina & Turnos",
        description: "Contadores de serviço, histórico e seleção do tipo de refeição.",
      },
      {
        time: 25,
        label: "Registar Nova Refeição",
        description: "Preenchimento de nome do prato, limite de doses e ementa do dia.",
      },
      {
        time: 65,
        label: "Consola de Atendimento & Roster",
        description: "Lista nominal de estudantes com status pendente e doses disponíveis.",
      },
      {
        time: 105,
        label: "Scanner Ótico & Validação de QR Code",
        description: "Leitura instantânea da credencial com confirmação verde e áudio.",
      },
      {
        time: 145,
        label: "Auditoria & Exportação de Relatório",
        description: "Proteção contra duplicados e emissão de recibo oficial para catering.",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Ativar o scanner de refeições",
        detail:
          "Clique em 'Escanear QR Code' para abrir o modal de leitura contínua com a câmara da portaria ou aponte o leitor de código de barras.",
      },
      {
        stepNumber: 2,
        title: "Confirmar a validação visual",
        detail:
          "A cada leitura bem-sucedida, o ecrã pisca verde com o nome e foto do cadete e a confirmação 'Refeição 1/1 autorizada'.",
        tip: "Se o cadete já tiver consumido nesse turno, o ecrã soará alerta vermelho 'Refeição já atribuída hoje'.",
      },
      {
        stepNumber: 3,
        title: "Consultar cadetes bloqueados na cantina",
        detail:
          "Cadetes com medidas disciplinares ativas são automaticamente impedidos pelo servidor, sem necessidade de lista de papel.",
      },
      {
        stepNumber: 4,
        title: "Gerar relatório de fecho",
        detail:
          "No final do almoço ou jantar, clique em 'Exportar Relatório' para gerar o recibo timbrado para o fornecedor de catering.",
      },
    ],
    scenes: [
      {
        title: "Scanner Contínuo de Refeições",
        subtitle: "Validação instantânea no refeitório",
        actionText: "A ler cartão digital do cadete...",
        mockUiType: "refeicoes",
        metrics: [
          { label: "Refeições Hoje", value: "112 servidas", color: "#F4763C" },
          { label: "Último Cadete", value: "dcaliqui (autorizado)", color: "#10B981" },
        ],
        narration: "Aponte o leitor ao telemóvel do estudante. O sistema valida em menos de 300ms.",
      },
      {
        title: "Prevenção de Duplicados & Bloqueios",
        subtitle: "Garantia de justiça e equidade",
        actionText: "A auditar tentativas duplicadas...",
        mockUiType: "refeicoes",
        metrics: [
          { label: "Tentativas Repetidas", value: "0", color: "#10B981" },
          { label: "Limite Permitido", value: "1 refeição/cadete" },
        ],
        narration:
          "O sistema bloqueia tentativas repetidas de consumo no mesmo turno para evitar desperdício.",
      },
    ],
    keyTakeaways: [
      "O modo de scanner suporta câmaras traseiras de tablets e telemóveis bem como leitores USB fixos.",
      "Em caso de falha de energia, o sistema sincroniza os registos pendentes assim que a ligação regressar.",
    ],
  },
  {
    id: "cursos",
    moduleId: "cursos",
    title: "Cursos, Cadetes & Currículo",
    subtitle:
      "Consulta de turmas da Piscina e Common Core, projetos entregues e emissão de credenciais em lote.",
    badge: "Pedagogia",
    category: "Pedagogia & Cadetes",
    color: "#FFC91C",
    icon: "BookOpen",
    route: "/backoffice/cursos",
    duration: "2:50",
    durationSeconds: 170,
    difficulty: "Iniciante",
    description:
      "Organiza os estudantes por curso ou círculo pedagógico da 42. Permite filtrar cadetes por estado (ativo, em pausa, desistente), verificar projetos submetidos e gerar folhas com QR Codes para turmas completas.",
    chapters: [
      {
        time: 0,
        label: "Estrutura dos Cursos",
        description: "Diferença entre Piscinas, Turmas de Common Core e Especializações.",
      },
      {
        time: 40,
        label: "Filtro e Procura de Cadetes",
        description: "Pesquisa por login, nome próprio ou progresso em círculos.",
      },
      {
        time: 90,
        label: "Exportação de QR Codes em Lote",
        description: "Como imprimir folhas A4 com credenciais de uma turma inteira.",
      },
      {
        time: 135,
        label: "Ficha Individual do Cadete",
        description: "Histórico de avaliações, projetos e presenças consolidadas.",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Selecionar o curso ativo",
        detail:
          "Na barra lateral, escolha o curso pretendido (ex: 'Cadetes 2026' ou 'Piscina Outubro').",
      },
      {
        stepNumber: 2,
        title: "Filtrar por estado e círculo",
        detail:
          "Filtre por estudantes ativos, nível ou círculo curricular para identificar cadetes que necessitam de acompanhamento.",
      },
      {
        stepNumber: 3,
        title: "Emitir folhas de credenciais em PDF",
        detail:
          "Clique em 'Gerar QR Codes (PDF)' para produzir uma folha com cartões individuais cortáveis prontos para plastificação.",
      },
    ],
    scenes: [
      {
        title: "Listagem de Turmas & Círculos",
        subtitle: "Gestão pedagógica 42 Luanda",
        actionText: "A carregar currículo do Common Core...",
        mockUiType: "cursos",
        metrics: [
          { label: "Estudantes Ativos", value: "210 cadetes", color: "#FFC91C" },
          { label: "Taxa de Sucesso", value: "94.2%", color: "#10B981" },
        ],
        narration:
          "Aceda às turmas ativas, pesquise por login e veja a distribuição de níveis dos cadetes.",
      },
    ],
    keyTakeaways: [
      "A listagem integra diretamente com os dados oficiais do servidor da 42.",
      "As credenciais geradas contêm o token seguro encriptado do cadete.",
    ],
  },
  {
    id: "pace",
    moduleId: "pace",
    title: "Pace — Velocidade de Aprendizagem",
    subtitle:
      "Acompanhamento do ritmo pedagógico dos estudantes, deteção precoce de atrasos e intervenção.",
    badge: "Pedagógico Avançado",
    category: "Pedagogia & Cadetes",
    color: "#8BE04E",
    icon: "Gauge",
    route: "/backoffice/pace",
    duration: "3:10",
    durationSeconds: 190,
    difficulty: "Avançado",
    description:
      "O Pace mede a velocidade de progressão dos cadetes ao longo dos círculos da 42 Luanda. Identifica estudantes adiantados, no ritmo previsto ou em risco de atraso crónico para intervenção da equipa de tutoria.",
    chapters: [
      {
        time: 0,
        label: "Conceito de Pace na 42",
        description: "Como a velocidade esperada é calculada com base no tempo de campus.",
      },
      {
        time: 45,
        label: "Interpretação das Zonas (Verde, Amarela, Vermelha)",
        description: "Critérios de risco e sinalização automática de atraso.",
      },
      {
        time: 100,
        label: "Importação de Ficheiros de Ritmo",
        description: "Atualização de dados a partir dos exports oficiais da Intra.",
      },
      {
        time: 145,
        label: "Ações de Suporte Pedagógico",
        description: "Como agendar conversas com cadetes sinalizados na zona crítica.",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Consultar a distribuição da turma",
        detail:
          "Observe o gráfico de dispersão para ver quantos cadetes estão na zona segura (verde) vs. zona de risco (vermelha).",
      },
      {
        stepNumber: 2,
        title: "Filtrar cadetes em atraso",
        detail:
          "Clique na categoria 'Em Risco' para obter a lista prioritária de contactos para a equipa pedagógica.",
        tip: "Cadetes há mais de 3 semanas sem submissão de projeto surgem destacados no topo.",
      },
      {
        stepNumber: 3,
        title: "Exportar relatório de acompanhamento",
        detail:
          "Transfira o relatório para partilhar com os tutores e organizar sessões de code review e mentoria entre pares.",
      },
    ],
    scenes: [
      {
        title: "Monitorização de Ritmo Curricular",
        subtitle: "Deteção precoce de dificuldades",
        actionText: "A calcular velocidades médias de entrega...",
        mockUiType: "pace",
        metrics: [
          { label: "No Ritmo (Verde)", value: "78%", color: "#8BE04E" },
          { label: "Atenção (Amarelo)", value: "15%", color: "#FFC91C" },
          { label: "Em Risco (Vermelho)", value: "7%", color: "#FF5A4D" },
        ],
        narration:
          "O Pace identifica cadetes que abrandaram o ritmo antes que entrem em situação de abandono.",
      },
    ],
    keyTakeaways: [
      "O Pace não é uma medida punitiva, mas sim uma ferramenta de apoio proativo ao estudante.",
      "Atualize os dados semanalmente após o fecho das avaliações de pares.",
    ],
  },
  {
    id: "playstation",
    moduleId: "playstation",
    title: "PlayStation & Espaço de Lazer",
    subtitle:
      "Regulação de reservas da consola PS5, catálogo de jogos, reporte de mau uso e medidas disciplinares.",
    badge: "Espaço Comunitário",
    category: "Lazer & Comunidade",
    color: "#2E75FF",
    icon: "Gamepad2",
    route: "/backoffice/playstation",
    duration: "2:35",
    durationSeconds: 155,
    difficulty: "Iniciante",
    description:
      "Garante a utilização equilibrada do espaço de lazer da escola. Permite agendar comandos, definir horários permitidos fora do horário letivo, monitorizar incidentes e aplicar suspensões por quebra de regras comunitárias.",
    chapters: [
      {
        time: 0,
        label: "Regras do Espaço de Lazer",
        description: "Horários permitidos, limite de jogadores e conduta no átrio.",
      },
      {
        time: 35,
        label: "Gestão de Reservas Diárias",
        description: "Aprovação de slots de jogo e controlo de entrega de comandos.",
      },
      {
        time: 75,
        label: "Catálogo de Jogos Autorizados",
        description: "Como aprovar novos títulos e definir classificações etárias.",
      },
      {
        time: 115,
        label: "Incidentes e Aplicação de Medidas",
        description: "Processamento de denúncias e suspensão temporária de utilizadores.",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Acompanhar as reservas do dia",
        detail:
          "Verifique que cadetes têm sessão agendada no ecrã de 'Reservas' antes de entregar os comandos físicos.",
      },
      {
        stepNumber: 2,
        title: "Registar incidentes ou danos",
        detail:
          "Se houver atraso na entrega, ruído excessivo ou mau trato do equipamento, abra um registo de incidente no separador 'Incidentes'.",
      },
      {
        stepNumber: 3,
        title: "Aplicar medidas educativas",
        detail:
          "O sistema permite suspender o acesso à PS5 por 3, 7 ou 15 dias consoante a gravidade da infração.",
      },
    ],
    scenes: [
      {
        title: "Controlo de Slots da PS5",
        subtitle: "Lazer responsável na 42",
        actionText: "A auditar turnos de jogo autorizados...",
        mockUiType: "playstation",
        metrics: [
          { label: "Sessões Hoje", value: "8/10 slots", color: "#2E75FF" },
          { label: "Tempo Máximo", value: "45 min/cadete" },
        ],
        narration:
          "Garanta que todos os cadetes têm acesso justo ao espaço de jogos sem comprometer o estudo.",
      },
    ],
    keyTakeaways: [
      "Apenas cadetes com presença válida no dia e sem sanções ativas podem reservar a consola.",
      "As regras estão alinhadas com o regulamento interno comunitário da 42 Luanda.",
    ],
  },
  {
    id: "relatorios",
    moduleId: "relatorios",
    title: "Relatórios & Exportações para Auditoria",
    subtitle:
      "Emissão de relatórios em PDF timbrado e Excel para direção, patrocinadores e prestação de contas.",
    badge: "Auditoria & Compliance",
    category: "Parcerias & Estratégia",
    color: "#EDE438",
    icon: "FileText",
    route: "/backoffice/relatorios",
    duration: "2:10",
    durationSeconds: 130,
    difficulty: "Iniciante",
    description:
      "Reúne todos os geradores de relatórios formais do CheckCadete. Exporta contagens auditadas de refeições para faturas de catering, listas de presenças em eventos e sumários de adesão em formato PDF e Excel.",
    chapters: [
      {
        time: 0,
        label: "Tipos de Relatórios Disponíveis",
        description: "Cantina, eventos, presenças e sumários executivos.",
      },
      {
        time: 30,
        label: "Seleção de Intervalos & Filtros",
        description: "Como escolher períodos diários, semanais ou mensais.",
      },
      {
        time: 70,
        label: "Geração de PDF Timbrado Oficial",
        description: "Design profissional pronto para assinatura e apresentação formal.",
      },
      {
        time: 100,
        label: "Exportação em Excel/CSV",
        description: "Tratamento de dados brutos para folhas de cálculo financeiras.",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Escolher o domínio do relatório",
        detail:
          "Selecione se pretende auditar refeições, eventos, ou dados demográficos de cadetes.",
      },
      {
        stepNumber: 2,
        title: "Definir o período temporal",
        detail:
          "Utilize os seletores de data para delimitar com precisão o mês ou semana de faturação pretendida.",
      },
      {
        stepNumber: 3,
        title: "Descarregar em formato PDF ou CSV",
        detail:
          "Clique em 'Exportar PDF' para obter o documento timbrado da 42 Luanda ou 'Exportar CSV' para análise em folha de cálculo.",
      },
    ],
    scenes: [
      {
        title: "Motor de Exportação Oficial",
        subtitle: "Documentos prontos para auditoria",
        actionText: "A consolidar tabelas de conferência...",
        mockUiType: "relatorios",
        metrics: [
          { label: "Relatórios Gerados", value: "24 este mês", color: "#EDE438" },
          { label: "Precisão", value: "100% auditada", color: "#10B981" },
        ],
        narration:
          "Emita relatórios oficiais com selo da 42 Luanda para prestação de contas transparente.",
      },
    ],
    keyTakeaways: [
      "Os PDFs gerados incluem código hash e data/hora de emissão para garantia contra adulteração.",
    ],
  },
  // {
  //   id: "analises",
  //   moduleId: "analises",
  //   title: "Análises Preditivas com Inteligência Artificial",
  //   subtitle:
  //     "Deteção de padrões de consumo, previsão de afluência na cantina e insights automáticos.",
  //   badge: "Inteligência Artificial",
  //   category: "Parcerias & Estratégia",
  //   color: "#FF6FB5",
  //   icon: "BarChart3",
  //   route: "/backoffice/analises",
  //   duration: "2:40",
  //   durationSeconds: 160,
  //   difficulty: "Avançado",
  //   description:
  //     "Utiliza modelos de machine learning para projetar a afluência de cadetes nos próximos dias, prever o consumo de refeições e sugerir otimizações de recursos para a gestão escolar da 42 Luanda.",
  //   chapters: [
  //     {
  //       time: 0,
  //       label: "Visão Geral das Análises com IA",
  //       description: "Como os dados históricos geram projeções futuras.",
  //     },
  //     {
  //       time: 40,
  //       label: "Previsão de Afluência na Cantina",
  //       description: "Evitar desperdício de comida com encomendas calibradas.",
  //     },
  //     {
  //       time: 90,
  //       label: "Padrões de Presença dos Cadetes",
  //       description: "Horários de maior intensidade de trabalho e lazer.",
  //     },
  //     {
  //       time: 130,
  //       label: "Geração de Insights Automáticos",
  //       description: "Resumos em linguagem natural prontos para partilhar.",
  //     },
  //   ],
  //   steps: [
  //     {
  //       stepNumber: 1,
  //       title: "Consultar as previsões para os próximos dias",
  //       detail:
  //         "Veja a curva de tendência para dimensionar o número de refeições com o fornecedor de alimentação.",
  //     },
  //     {
  //       stepNumber: 2,
  //       title: "Pedir resumo em linguagem natural",
  //       detail:
  //         "Clique em 'Gerar Insight IA' para obter um diagnóstico executivo automático dos principais acontecimentos da semana.",
  //     },
  //   ],
  //   scenes: [
  //     {
  //       title: "Modelos Preditivos de Afluência",
  //       subtitle: "Inteligência operacional ao serviço da 42",
  //       actionText: "A calcular modelos de previsão estocástica...",
  //       mockUiType: "analises",
  //       metrics: [
  //         { label: "Previsão Cantina", value: "135 refeições amanhã", color: "#FF6FB5" },
  //         { label: "Precisão Histórica", value: "96.4%", color: "#10B981" },
  //       ],
  //       narration:
  //         "A IA ajuda a equipa a encomendar apenas a quantidade certa de comida para cada turno.",
  //     },
  //   ],
  //   keyTakeaways: ["Os dados são anonimizados para proteger a privacidade de cada estudante."],
  // },
  {
    id: "bloqueados",
    moduleId: "bloqueados",
    title: "Bloqueados & Registo de Sanções",
    subtitle:
      "Gestão de restrições de acesso, acompanhamento de suspensões e histórico disciplinar.",
    badge: "Segurança & Disciplina",
    category: "Pedagogia & Cadetes",
    color: "#FF5A4D",
    icon: "ShieldAlert",
    route: "/backoffice/bloqueados",
    duration: "2:05",
    durationSeconds: 125,
    difficulty: "Iniciante",
    description:
      "Centraliza a lista de cadetes temporariamente impedidos de usufruir de determinados serviços (cantina, PS5 ou campus). Garante transparência na aplicação de medidas e histórico auditável de desbloqueios.",
    chapters: [
      {
        time: 0,
        label: "Critérios de Bloqueio",
        description: "Quando e como uma sanção preventiva ou disciplinar é aplicada.",
      },
      {
        time: 30,
        label: "Pesquisa e Consulta de Impedimentos",
        description: "Como verificar se um cadete tem restrições ativas.",
      },
      {
        time: 65,
        label: "Levantamento de Sanções",
        description: "Procedimento formal para desbloquear um cadete após cumprimento da medida.",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Pesquisar por cadete",
        detail:
          "Digite o login do estudante para verificar se existe algum bloqueio ativo na cantina ou nas instalações.",
      },
      {
        stepNumber: 2,
        title: "Registar novo impedimento",
        detail:
          "Clique em 'Novo Bloqueio', selecione o cadete, especifique o serviço afetado, a duração e a justificação regulamentar.",
      },
      {
        stepNumber: 3,
        title: "Efetuar desbloqueio",
        detail:
          "Quando o prazo expira ou a situação é resolvida, clique em 'Desbloquear' e registe a nota de encerramento.",
      },
    ],
    scenes: [
      {
        title: "Registo Auditável de Sanções",
        subtitle: "Controlo centralizado de acessos",
        actionText: "A auditar restrições ativas no servidor...",
        mockUiType: "bloqueados",
        metrics: [
          { label: "Bloqueios Ativos", value: "3 cadetes", color: "#FF5A4D" },
          { label: "Serviço Mais Afetado", value: "Cantina (excesso faltas)" },
        ],
        narration:
          "Todas as medidas ficam registadas com data, operador e motivo para total transparência.",
      },
    ],
    keyTakeaways: [
      "Apenas administradores e equipa autorizada de staff podem aplicar ou levantar bloqueios.",
    ],
  },
  {
    id: "eventos-intra",
    moduleId: "eventos",
    title: "Eventos Intra & Sincronização 42",
    subtitle:
      "Acompanhamento de palestras, workshops e conferências agendadas diretamente na Intra oficial.",
    badge: "Intra 42",
    category: "Operação Diária",
    color: "#1BA0DC",
    icon: "Calendar",
    route: "/backoffice/eventos",
    duration: "2:15",
    durationSeconds: 135,
    difficulty: "Iniciante",
    description:
      "Espelha os eventos oficiais criados no portal da 42 Network. Permite ao staff local acompanhar inscrições de cadetes, validar presenças na sala e ler as notas de avaliação atribuídas pelos estudantes.",
    chapters: [
      {
        time: 0,
        label: "Sincronização com a API da Intra",
        description: "Como os eventos chegam automaticamente ao CheckCadete.",
      },
      {
        time: 35,
        label: "Filtros de Data & Estado",
        description: "Ver eventos do dia, futuros ou passados.",
      },
      {
        time: 75,
        label: "Controlo de Presenças em Sala",
        description: "Confirmar que cadetes inscritos compareceram efetivamente.",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Consultar a lista de eventos sincronizados",
        detail:
          "Veja os eventos do calendário oficial com local, organizador e número de vagas preenchidas.",
      },
      {
        stepNumber: 2,
        title: "Abrir a ficha do evento",
        detail:
          "Clique num evento para ver a lista de inscritos, notas de feedback dos cadetes e histórico de presenças.",
      },
    ],
    scenes: [
      {
        title: "Eventos Oficiais da Rede 42",
        subtitle: "Sincronização bidirecional com a Intra",
        actionText: "A carregar eventos da API da 42 Network...",
        mockUiType: "eventos",
        metrics: [
          { label: "Eventos Este Mês", value: "14", color: "#1BA0DC" },
          { label: "Cadetes Inscritos", value: "320", color: "#10B981" },
        ],
        narration:
          "Aceda aos eventos criados na Intra com sincronização contínua e leitura de presenças.",
      },
    ],
    keyTakeaways: [
      "Para eventos personalizados com convidados externos e QR codes próprios, utilize o módulo 'Gestão de Eventos'.",
    ],
  },
];
