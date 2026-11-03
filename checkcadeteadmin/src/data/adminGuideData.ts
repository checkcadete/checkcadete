export interface GuideStep {
  stepNumber: number;
  title: string;
  detail: string;
  tip?: string;
}

export interface UiElementGuide {
  name: string;
  description: string;
  tag?: string;
}

export interface TroubleshootingItem {
  issue: string;
  solution: string;
}

export interface QuickActionLink {
  label: string;
  href: string;
  icon: string;
  description: string;
}

export interface AdminModuleGuide {
  id: string;
  moduleId: string;
  title: string;
  subtitle: string;
  badge: string;
  category:
    | "Operação Diária"
    | "Pedagogia & Cadetes"
    | "Infraestrutura & Suporte"
    | "Lazer & Comunidade"
    | "Estratégia & Auditoria";
  color: string;
  icon: string;
  route: string;
  roleRequired: string;
  frequency: string;
  objective: string;
  keyFeatures: string[];
  uiElements: UiElementGuide[];
  steps: GuideStep[];
  troubleshooting: TroubleshootingItem[];
  quickActions: QuickActionLink[];
  bestPractices: string[];
}

export const ADMIN_CATEGORIES = [
  "Todos os Módulos",
  "Operação Diária",
  "Pedagogia & Cadetes",
  "Infraestrutura & Suporte",
  "Lazer & Comunidade",
  "Estratégia & Auditoria",
] as const;

export type AdminCategoryFilter = (typeof ADMIN_CATEGORIES)[number];

export const ADMIN_GUIDES: AdminModuleGuide[] = [
  {
    id: "painel",
    moduleId: "painel",
    title: "Painel Geral & Monitorização",
    subtitle: "Visão consolidada em tempo real de cadetes, campus, refeições e alertas da escola.",
    badge: "Centro de Comando",
    category: "Operação Diária",
    color: "#14E8C4",
    icon: "Home",
    route: "/backoffice",
    roleRequired: "Staff Operacional / Bocal / Direção",
    frequency: "Contínua / Tempo Real",
    objective:
      "O Painel Geral é o centro nevrálgico do CheckCadete. Fornece uma radiografia imediata do campus 42 Luanda: número de cadetes no edifício, ritmo de consumo da cantina, eventos em curso e ocorrências disciplinares ou de infraestrutura que exigem intervenção prioritária.",
    keyFeatures: [
      "Indicadores de saúde dos serviços (API Intra, Leitor QR, Base de Dados)",
      "Métricas consolidadas de presença e ocupação dos clusters",
      "Feed de alertas rápidos para cadetes com bloqueios cautelares ou incidentes",
      "Atalhos de navegação para os módulos com maior urgência operacional",
    ],
    uiElements: [
      {
        name: "Barra de Estado dos Serviços",
        description:
          "Exibe o estado de conexão com a API da 42 Network Intra, banco PostgreSQL e WebSocket.",
        tag: "Topo",
      },
      {
        name: "Cartões KPI Principais",
        description:
          "Contabilizam cadetes presentes, refeições servidas vs. estimadas, eventos agendados e tickets de postos abertos.",
        tag: "Métricas",
      },
      {
        name: "Gráficos de Ocupação dos Clusters",
        description: "Percentagem de postos em uso no Cluster 1, Cluster 2 e átrio.",
        tag: "Visual",
      },
      {
        name: "Feed de Alertas e Notificações Rápidas",
        description:
          "Lista de avisos pendentes, cadetes recentemente bloqueados ou avarias críticas de postos.",
        tag: "Ações",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Auditar a saúde dos sistemas na abertura do dia",
        detail:
          "Ao iniciar o turno, verifique no canto superior se os indicadores dos serviços exibem sinal verde (Operacional). Caso a API Intra apresente aviso amarelo, clique em 'Atualizar'.",
        tip: "Mantenha o painel aberto numa aba fixa no balcão de acolhimento para auditar chegadas.",
      },
      {
        stepNumber: 2,
        title: "Examinar os cartões KPI de fluxo",
        detail:
          "Verifique a contagem de cadetes no campus para antecipar a afluência ao refeitório no turno de almoço (12h00 às 14h30) ou jantar (19h00 às 21h00).",
      },
      {
        stepNumber: 3,
        title: "Triagem imediata de ocorrências pendentes",
        detail:
          "Se existirem cartões de alerta com avisos vermelhos (ex.: incidente na PlayStation ou falha de posto crítico), clique no alerta para ir diretamente à resolução.",
      },
      {
        stepNumber: 4,
        title: "Saltar rapidamente para operações específicas",
        detail:
          "Utilize a grelha de atalhos rápidos inferiores para alternar entre o scanner de refeições e a gestão de eventos sem passar pelo menu lateral.",
      },
    ],
    troubleshooting: [
      {
        issue: "Os números do painel parecem estáticos ou desatualizados?",
        solution:
          "O painel utiliza revalidação periódica SWR. Pode forçar a atualização imediata pressionando F5 ou clicando no botão de atualização rápida no canto da página.",
      },
      {
        issue: "Indicador da API Intra em erro ou com latência elevada?",
        solution:
          "Verifique se o token de serviço OAuth 2.0 da 42 Network está ativo no backend ou se os servidores centrais da 42 Paris estão em janela de manutenção programada.",
      },
    ],
    quickActions: [
      {
        label: "Ver Todos os Cadetes",
        href: "/backoffice/cursos",
        icon: "Users",
        description: "Consultar lista de matriculados",
      },
      {
        label: "Scanner de Refeições",
        href: "/backoffice/refeicoes",
        icon: "Coffee",
        description: "Abrir quiosque de validação",
      },
      {
        label: "Tickets de Postos",
        href: "/backoffice/postos",
        icon: "Monitor",
        description: "Gerir parque de máquinas",
      },
    ],
    bestPractices: [
      "Nunca partilhe a sessão de administrador em ecrãs públicos sem supervisão presencial.",
      "Utilize o modo escuro no átrio para reduzir o cansaço visual durante turnos noturnos.",
    ],
  },
  {
    id: "eventos",
    moduleId: "eventos",
    title: "Eventos 42 & Sincronização Intra",
    subtitle:
      "Acompanhamento oficial de palestras, workshops e conferências sincronizadas da Intra 42.",
    badge: "Intra 42 Oficial",
    category: "Operação Diária",
    color: "#1BA0DC",
    icon: "Calendar",
    route: "/backoffice/eventos",
    roleRequired: "Staff / Organizadores de Evento",
    frequency: "Por Evento / Semanal",
    objective:
      "Garante a ponte entre a plataforma central da 42 Network e a operação presencial no campus de Luanda. Permite monitorizar inscrições oficiais, validar presenças na porta com leitor de QR Code ou busca manual e exportar as folhas de presença para validação pedagógica.",
    keyFeatures: [
      "Sincronização bidirecional em tempo real com os eventos criados na Intra",
      "Scanner de QR Code integrado para check-in instantâneo à porta da sala",
      "Controlo de capacidade e lista de espera",
      "Exportação de presenças em formato compatível com relatórios pedagógicos",
    ],
    uiElements: [
      {
        name: "Botão 'Sincronizar com Intra'",
        description:
          "Dispara a consulta à API da 42 Network para puxar novos inscritos e alterações de horário.",
        tag: "Ação",
      },
      {
        name: "Filtros de Período (Hoje, Próximos, Concluídos)",
        description: "Segmentação temporal para rápida localização da atividade a decorrer.",
        tag: "Filtro",
      },
      {
        name: "Botão 'Scanner QR Code'",
        description:
          "Abre a janela de câmara para leitura rápida do cartão digital apresentado pelo estudante.",
        tag: "Scanner",
      },
      {
        name: "Tabela de Participantes e Presença",
        description:
          "Lista de logins com estado de confirmação e botão de alternância manual 'Presente/Ausente'.",
        tag: "Tabela",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Sincronizar a lista antes do início da sessão",
        detail:
          "Cerca de 30 minutos antes do início do evento, aceda ao módulo e clique em 'Sincronizar com Intra' para garantir que os últimos inscritos estão na lista local.",
        tip: "Cadetes que se inscreveram nos últimos minutos na Intra só aparecerão após sincronizar.",
      },
      {
        stepNumber: 2,
        title: "Ativar o leitor de QR Code na receção",
        detail:
          "Abra o evento pretendido, clique em 'Scanner QR Code' e posicione a câmara do tablet ou portátil virada para a fila de entrada.",
      },
      {
        stepNumber: 3,
        title: "Validar presenças com feedback visual e sonoro",
        detail:
          "Quando o cadete apresenta o Cartão QR do app, o sistema valida a inscrição e exibe confirmação verde com o nome e login.",
      },
      {
        stepNumber: 4,
        title: "Registo manual de exceções",
        detail:
          "Se um cadete estiver sem telemóvel, escreva o login no campo de busca rápida da tabela e clique no botão 'Marcar Presente'.",
      },
      {
        stepNumber: 5,
        title: "Concluir o evento e exportar assiduidade",
        detail:
          "Ao terminar a atividade, clique em 'Exportar Presenças (CSV)' para enviar o registo à coordenação pedagógica.",
      },
    ],
    troubleshooting: [
      {
        issue: "Cadete afirma estar inscrito mas o scanner acusa 'Não Inscrito'?",
        solution:
          "Clique em 'Sincronizar com Intra'. Se o cadete tiver subscrito via Intra após o início da sessão, a sincronização manual resolve de imediato.",
      },
      {
        issue: "A câmara do leitor não abre no navegador?",
        solution:
          "Certifique-se de que a aplicação está a rodar sob protocolo seguro HTTPS e que autorizou a permissão de câmara nas definições do navegador.",
      },
    ],
    quickActions: [
      {
        label: "Ver Eventos de Hoje",
        href: "/backoffice/eventos",
        icon: "Calendar",
        description: "Consultar agenda ativa",
      },
      {
        label: "Eventos Locais Personalizados",
        href: "/backoffice/gestao-eventos",
        icon: "ClipboardList",
        description: "Criar eventos com credenciais",
      },
    ],
    bestPractices: [
      "Para conferências de grande porte com convidados externos e badges, prefira o módulo 'Gestão de Eventos'.",
      "Feche sempre a janela do scanner quando não estiver em uso para poupar recursos do equipamento.",
    ],
  },
  {
    id: "refeicoes",
    moduleId: "refeicoes",
    title: "Cantina 42 & Controlo de Refeições",
    subtitle:
      "Pequeno-almoço, Lanche da manhã, Almoço, Lanche da tarde e Jantar (7h30 às 18h00). Validação de consumo, ementas e fiscalização das regras da copa.",
    badge: "Operação Crítica & Copa",
    category: "Operação Diária",
    color: "#F4763C",
    icon: "Coffee",
    route: "/backoffice/refeicoes",
    roleRequired: "Staff da Cantina / Bocal / Auditoria",
    frequency: "Diária (Período: 7h30 às 18h00 - Pequeno-almoço, Lanche da manhã, Almoço, Lanche da tarde, Jantar)",
    objective:
      "Garante a gestão dos 5 tipos de refeições do campus (Pequeno-almoço, Lanche da manhã, Almoço, Lanche da tarde e Jantar) no período contínuo das 7h30 às 18h00. Regula a distribuição justa e rápida via QR Code. IMPORTANTE: Após a entrada das refeições no refeitório/copa, a sua guarda, conservação e integridade são da inteira responsabilidade do cadete. O staff audita também o cumprimento rigoroso das regras da copa (frigorífico, marmitas identificadas, proibição de jogos/PCs e cumprimento de TIGs).",
    keyFeatures: [
      "Suporte aos 5 turnos: Pequeno-almoço, Lanche da manhã, Almoço, Lanche da tarde e Jantar (7h30 às 18h00)",
      "Scanner contínuo de alta velocidade para quiosque com controlo de dose única",
      "Auditoria de armazenamento na copa: marmitas com Nome+Data e lancheiras identificadas",
      "Fiscalização sanitária: descarte imediato de alimentos deteriorados ou fora do frigorífico",
      "Supervisão da regra 'Usou, limpou!' e proibição de jogos e computadores pessoais na copa",
      "Aplicação de medidas disciplinares: TIGs, suspensões por reincidência e dedução coletiva de pontos",
    ],
    uiElements: [
      {
        name: "Ecrã de Scanner Quiosque",
        description:
          "Janela otimizada para tablets que valida o QR Code do estudante em menos de 1 segundo.",
        tag: "Terminal",
      },
      {
        name: "Editor da Ementa Diária",
        description:
          "Registo dos 5 tipos de refeição (Pequeno-almoço, Lanche da manhã, Almoço, Lanche da tarde e Jantar), pratos de carne/peixe, vegetariano, sopa e sobremesas.",
        tag: "Gestão",
      },
      {
        name: "Painel de Fiscalização da Copa",
        description:
          "Registo de ocorrências de higiene da copa, marmitas descartadas e identificação de infratores.",
        tag: "Auditoria Copa",
      },
      {
        name: "Contador de Refeições por Turno",
        description:
          "Mostrador com total consumido hoje no Pequeno-almoço, Lanche da manhã, Almoço, Lanche da tarde e Jantar vs. estimativas de catering.",
        tag: "Métricas",
      },
      {
        name: "Tabela de Histórico de Consumo",
        description:
          "Registo cronológico com foto do cadete, login, hora exata do bip e operador responsável.",
        tag: "Auditoria",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Abertura do serviço às 7h30",
        detail:
          "Ativar o quiosque de validação para o Pequeno-almoço a partir das 7h30 e publicar a ementa do dia com fotografias de referência.",
        tip: "O serviço de refeições funciona no período contínuo das 7h30 às 18h00 para os 5 turnos.",
      },
      {
        stepNumber: 2,
        title: "Operar a passagem contínua com scanner QR",
        detail:
          "O cadete posiciona o QR do telemóvel a 15-20 cm da câmara. O sistema valida a dose e alerta se já tiver consumido naquele turno.",
      },
      {
        stepNumber: 3,
        title: "Reforçar a responsabilidade do cadete",
        detail:
          "Informar os estudantes de que, após receberem ou introduzirem a refeição na copa, a conservação é da sua inteira responsabilidade.",
      },
      {
        stepNumber: 4,
        title: "Auditoria do frigorífico e bancadas da copa",
        detail:
          "Inspecionar a copa: marmitas fora do frigorífico ou sem NOME e DATA devem ser descartadas imediatamente. Lancheiras sem NOME também são descartadas para evitar riscos biológicos.",
      },
      {
        stepNumber: 5,
        title: "Fiscalização do uso exclusivo da copa & 'Usou, limpou!'",
        detail:
          "Garantir que não há jogos nem computadores pessoais na copa (encaminhar para zona de descompressão ou biblioteca). Em caso de mesas sujas ou louça por lavar, aplicar TIGs e registar reincidências.",
      },
    ],
    troubleshooting: [
      {
        issue: "Cadete contesta o descarte da sua marmita?",
        solution:
          "Explique as regras oficiais da 42 Luanda: todas as marmitas deixadas fora do frigorífico ou sem NOME e DATA são descartadas por razões estritas de higiene pública e risco biológico.",
      },
      {
        issue: "Cadetes a jogar ou a programar nos computadores pessoais na copa?",
        solution:
          "Alerte imediatamente: a copa é de uso exclusivo para alimentação. Encaminhe os estudantes para a zona de descompressão ou biblioteca. A persistência acarreta marcação de TIGs.",
      },
      {
        issue: "Cadete alega que já não há refeição dentro do horário (7h30 às 18h00)?",
        solution:
          "Consulte o total de doses servidas vs. contratadas. Caso o limite da coorte tenha sido atingido, reporte à equipa de catering e registe a ocorrência.",
      },
    ],
    quickActions: [
      {
        label: "Iniciar Scanner de Refeição",
        href: "/backoffice/refeicoes",
        icon: "Camera",
        description: "Terminal quiosque",
      },
      {
        label: "Registar Bloqueio / TIG",
        href: "/backoffice/bloqueados",
        icon: "ShieldAlert",
        description: "Medidas disciplinares",
      },
      {
        label: "Ver Relatório de Refeições",
        href: "/backoffice/relatorios",
        icon: "FileText",
        description: "Totais e auditoria",
      },
    ],
    bestPractices: [
      "Faça rondas na copa após os picos de almoço para verificar se o frigorífico e as bancadas estão organizados.",
      "Descarte sem hesitação qualquer alimento deteriorado para salvaguardar a saúde da comunidade.",
      "Aplique TIGs de forma pedagógica, mas consistente, em casos de violação da regra 'Usou, limpou!'.",
    ],
  },
  {
    id: "cursos",
    moduleId: "cursos",
    title: "Cursos, Piscinas & QR Codes em Lote",
    subtitle:
      "Gestão de turmas curriculares e ferramenta de exportação de QR Codes em PDF racionalizado.",
    badge: "Pedagógico & Identificação",
    category: "Pedagogia & Cadetes",
    color: "#FFC91C",
    icon: "BookOpen",
    route: "/backoffice/cursos",
    roleRequired: "Coordenação Pedagógica / Staff",
    frequency: "Semanal / Início de Piscina ou Cursus",
    objective:
      "Permite consultar turmas ativas (Piscinas C/Python, Common Core, Especializações), auditar cadetes matriculados e, fundamentalmente, exportar em lote todos os cartões de identificação com QR Code em PDF diagramado e otimizado para impressão física e plastificação.",
    keyFeatures: [
      "Filtro dinâmico por tipo de curso (Piscina, Common Core, Especialização)",
      "Pesquisa instantânea de estudantes por login, nome ou nível",
      "Visualização e impressão individual de cartões de identificação",
      "Exportação em lote de todos os QR Codes em formato PDF profissional com aproveitamento máximo de papel A4",
    ],
    uiElements: [
      {
        name: "Abas de Filtragem de Turmas",
        description: "Seleção rápida entre turmas de piscina ativas e estudantes do tronco comum.",
        tag: "Filtro",
      },
      {
        name: "Botão 'Descarregar QR Codes (PDF)'",
        description:
          "Compila todos os estudantes visíveis e gera um ficheiro PDF em formato grelha pronto para corte.",
        tag: "Exportador",
      },
      {
        name: "Barra de Busca de Cadetes",
        description:
          "Pesquisa por login parcial ou nome completo com atualização instantânea da grelha.",
        tag: "Busca",
      },
      {
        name: "Cartão de Identificação Individual",
        description:
          "Contém foto, login em destaque, turma, nível e o código QR vetorial de alta precisão.",
        tag: "Card",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Selecionar o curso ou piscina desejada",
        detail:
          "Clique na aba correspondente à turma pretendida (ex.: 'Piscina C - Outubro 2026' ou '42 Common Core').",
      },
      {
        stepNumber: 2,
        title: "Verificar a listagem de matriculados",
        detail:
          "Confirme se todos os cadetes da coorte constam na grelha. Pode utilizar a busca para validar casos pontuais.",
        tip: "Se faltar algum estudante recém-chegado, aguarde o ciclo de sincronização da API da 42 Network.",
      },
      {
        stepNumber: 3,
        title: "Exportar todos os QR Codes em PDF",
        detail:
          "Clique no botão 'Descarregar QR Codes (PDF)'. O sistema gera um PDF profissional em folhas A4 com grelha racionalizada, margens de corte e identificação legível.",
      },
      {
        stepNumber: 4,
        title: "Impressão e plastificação física",
        detail:
          "Envie o PDF para a impressora configurando a escala em 'Tamanho Real (100%)'. Recorte pelas linhas tracejadas e plastifique os crachás para distribuição.",
      },
      {
        stepNumber: 5,
        title: "Reimpressão de cartões extraviados",
        detail:
          "Caso um cadete perca o seu crachá, procure pelo seu login e clique no botão de impressão individual no cartão correspondente.",
      },
    ],
    troubleshooting: [
      {
        issue: "O PDF gerado corta os QR codes na margem da impressora?",
        solution:
          "Nas opções de impressão da sua impressora ou Adobe Reader, selecione 'Ajustar às margens imprimíveis' ou 'Escala 100%'. As margens do gerador foram calculadas para suportar todas as impressoras A4.",
      },
      {
        issue: "O leitor de QR na cantina tem dificuldade em ler crachás plastificados?",
        solution:
          "Evite bolsas de plastificação com reflexo excessivo sob lâmpadas diretas. O material mate é o mais indicado para leitura rápida.",
      },
    ],
    quickActions: [
      {
        label: "Ir para Lista de Cursos",
        href: "/backoffice/cursos",
        icon: "BookOpen",
        description: "Ver turmas e cadetes",
      },
      {
        label: "Gestão de Pace",
        href: "/backoffice/pace",
        icon: "Gauge",
        description: "Auditar ritmo académico",
      },
    ],
    bestPractices: [
      "Gere o PDF em lote na véspera do acolhimento das Piscinas para evitar filas no primeiro dia.",
      "Mantenha um lote de crachás sobressalentes na receção para substituição imediata em caso de perda.",
    ],
  },
  {
    id: "gestao-eventos",
    moduleId: "gestao-eventos",
    title: "Gestão Operacional de Eventos & Badges",
    subtitle:
      "Criação de eventos locais, participantes externos, check-in/out e credenciais em PDF.",
    badge: "Eventos Próprios",
    category: "Operação Diária",
    color: "#14E8C4",
    icon: "ClipboardList",
    route: "/backoffice/gestao-eventos",
    roleRequired: "Staff de Eventos / Relações Públicas",
    frequency: "Por Evento",
    objective:
      "Plataforma completa para organização de iniciativas promovidas localmente pela 42 Luanda (hackathons, palestras de parceiros tecnológicos, visitas institucionais, feiras de emprego). Gere convidados externos, recolhe dados via formulários, produz crachás com QR Code e monitoriza a permanência no edifício.",
    keyFeatures: [
      "Criador de eventos locais com capa, lotação e regras personalizadas",
      "Formulários customizados de inscrição (empresa, dieta, contacto de emergência)",
      "Emissão de credenciais e convites em PDF com QR Code de entrada",
      "Painel de controlo de acessos com Check-in e Check-out na portaria",
      "Relatórios de afluência e tempo médio de permanência de convidados",
    ],
    uiElements: [
      {
        name: "Botão '+ Novo Evento'",
        description: "Abre o assistente de configuração de um novo evento no campus.",
        tag: "Criação",
      },
      {
        name: "Gestor de Formulários",
        description:
          "Permite adicionar perguntas específicas que os participantes devem preencher ao inscrever-se.",
        tag: "Campos",
      },
      {
        name: "Botão 'Gerar Badges em Lote'",
        description: "Cria as credenciais em PDF prontas para pendurar em lanyards de visitantes.",
        tag: "PDF",
      },
      {
        name: "Ecrã de Portaria (Check-in / Check-out)",
        description:
          "Regista a entrada e saída de cada participante para controlo de lotação e segurança contra incêndios.",
        tag: "Segurança",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Criar o evento no sistema",
        detail:
          "Clique em '+ Novo Evento', defina o nome, auditório/sala, número máximo de lugares e datas limite de inscrição.",
      },
      {
        stepNumber: 2,
        title: "Partilhar o link de inscrição com o público",
        detail:
          "Copie o link público gerado e divulgue nos canais oficiais (Discord, LinkedIn, e-mail corporativo).",
        tip: "Pode aprovar inscrições manualmente ou configurar aprovação automática até atingir o limite.",
      },
      {
        stepNumber: 3,
        title: "Gerar e imprimir as credenciais em PDF",
        detail:
          "No dia anterior ao evento, clique em 'Gerar Badges em Lote'. O sistema monta o ficheiro com o nome, cargo, empresa e QR Code de acesso de cada participante.",
      },
      {
        stepNumber: 4,
        title: "Operar o controlo de acessos na portaria",
        detail:
          "À chegada dos convidados, bipar a credencial no scanner. O sistema confirma a entrada e incrementa a contagem de pessoas no edifício.",
      },
      {
        stepNumber: 5,
        title: "Registar saídas no final da sessão",
        detail:
          "Ative o modo 'Check-out' na saída para registar a partida dos participantes e manter o mapa de emergência rigoroso.",
      },
    ],
    troubleshooting: [
      {
        issue: "Convidado externo chegou à porta sem ter feito inscrição prévia?",
        solution:
          "Aceda à aba 'Participantes' do evento, clique em 'Inscrição Rápida no Local', insira o nome e e-mail e bipar o crachá genérico de visitante.",
      },
      {
        issue: "A lista de presença no PDF tem dados truncados?",
        solution:
          "Ao criar o formulário, limite o tamanho dos campos de cargo e empresa a 40 caracteres para um layout perfeito nas credenciais.",
      },
    ],
    quickActions: [
      {
        label: "Criar Novo Evento",
        href: "/backoffice/gestao-eventos",
        icon: "Plus",
        description: "Iniciar assistente",
      },
      {
        label: "Ver Eventos Intra",
        href: "/backoffice/eventos",
        icon: "Calendar",
        description: "Eventos da rede 42",
      },
    ],
    bestPractices: [
      "Faça sempre o Check-out de visitantes externos para que o número de pessoas no edifício esteja sempre conforme as normas de segurança.",
      "Recolha as bolsas de plástico dos crachás no final dos eventos para reutilização sustentável.",
    ],
  },
  {
    id: "postos",
    moduleId: "postos",
    title: "Postos dos Clusters & Helpdesk SGA",
    subtitle:
      "Mapa dos clusters, parque de máquinas e resolução de avarias reportadas pelos cadetes.",
    badge: "Hardware & Helpdesk",
    category: "Infraestrutura & Suporte",
    color: "#00E5FF",
    icon: "Monitor",
    route: "/backoffice/postos",
    roleRequired: "Bocal / Suporte de TI / Administrador",
    frequency: "Contínua / Diária",
    objective:
      "Supervisão do parque informático dos clusters da 42 Luanda (iMacs, teclados, ratos, cabos e ecrãs). Permite acompanhar o estado de cada posto físico em tempo real, gerir a fila de tickets de avaria reportados pelos cadetes, priorizar máquinas com múltiplos apoios '+1' e manter a disponibilidade máxima para avaliações e exames.",
    keyFeatures: [
      "Mapa interativo dos clusters com visualização por fileira e posto (ex: c1r2p4)",
      "Código de cores do estado das máquinas (Operacional, Suspeito, Avariado, Manutenção)",
      "Fila unificada de tickets de suporte com contagem de votos '+1'",
      "Atribuição de reparações a técnicos e registo de peças substituídas",
      "Histórico de fiabilidade por computador para apoio a renovações de garantia",
    ],
    uiElements: [
      {
        name: "Mapa em Grelha dos Clusters (c1, c2, c3)",
        description: "Disposição física dos postos tal como existem no piso dos clusters.",
        tag: "Mapa",
      },
      {
        name: "Fila de Tickets SGA",
        description: "Lista de ocorrências ordenadas por gravidade e número de cadetes afetados.",
        tag: "Helpdesk",
      },
      {
        name: "Contador de Confirmações '+1'",
        description: "Indica quantas pessoas diferentes confirmaram que aquele problema persiste.",
        tag: "Prioridade",
      },
      {
        name: "Modal de Intervenção Técnica",
        description:
          "Formulário para mudar o estado para 'Em Manutenção', atribuir técnico e registar a resolução.",
        tag: "Ação",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Rever a fila de tickets no início do dia",
        detail:
          "Abra o módulo e examine os tickets pendentes. Dê prioridade imediata aos que possuem selo de emergência ou múltiplos votos '+1'.",
        tip: "Problemas de teclado e rato geralmente resolvem-se em minutos com troca direta por unidades sobressalentes.",
      },
      {
        stepNumber: 2,
        title: "Marcar posto em manutenção para proteger exames",
        detail:
          "Se uma máquina estiver com problemas intermitentes, clique no posto e mude para 'Em Manutenção' para impedir que cadetes façam login durante avaliações.",
      },
      {
        stepNumber: 3,
        title: "Intervenção física no cluster",
        detail:
          "Dirija-se ao local (ex: Cluster 1, Fileira 3, Posto 8), execute os testes de diagnóstico e efetue a substituição de cabos ou periféricos.",
      },
      {
        stepNumber: 4,
        title: "Fechar o ticket e notificar os cadetes",
        detail:
          "No painel, descreva a ação executada (ex: 'Substituído cabo de alimentação e testado arranque com sucesso') e clique em 'Concluir Reparação'. O sistema notifica os cadetes que abriram o ticket.",
      },
      {
        stepNumber: 5,
        title: "Repor o posto no estado operacional",
        detail:
          "Volte a marcar a máquina como 'Operacional' (verde) para que retorne ao mapa de lugares livres.",
      },
    ],
    troubleshooting: [
      {
        issue: "Cadete reportou avaria de teclado mas no teste o teclado funciona perfeitamente?",
        solution:
          "Teste todas as teclas em modo terminal (incluindo teclas modificadoras como Option e Command). Se estiver funcional, feche como 'Inspecionado - Sem Avaria' com nota técnica.",
      },
      {
        issue: "Múltiplas máquinas da mesma fileira perderam ligação de rede em simultâneo?",
        solution:
          "Verifique o switch de rede do respetivo rack ou a tomada do patch panel daquela fileira antes de intervir nas máquinas individualmente.",
      },
    ],
    quickActions: [
      {
        label: "Ver Mapa dos Clusters",
        href: "/backoffice/postos",
        icon: "LayoutGrid",
        description: "Grelha física de postos",
      },
      {
        label: "Fila de Tickets Abertos",
        href: "/backoffice/postos",
        icon: "LifeBuoy",
        description: "Avarias reportadas",
      },
    ],
    bestPractices: [
      "Nunca deixe periféricos defeituosos soltos no cluster; guarde-os no armário de avarias do Bocal.",
      "Após cada exame ou piscina, inspecione visualmente todos os postos para repor tampas e cabos.",
    ],
  },
  {
    id: "playstation",
    moduleId: "playstation",
    title: "PlayStation 5 Hub & Gestão de Lazer",
    subtitle:
      "Regulação de turnos de jogo, catálogo, controlo de comandos e disciplina de convivência.",
    badge: "Espaço de Lazer",
    category: "Lazer & Comunidade",
    color: "#2E75FF",
    icon: "Gamepad2",
    route: "/backoffice/playstation",
    roleRequired: "Staff de Acolhimento / Bocal",
    frequency: "Diária (Período da Tarde / Noite)",
    objective:
      "Garante a utilização pacífica, organizada e justa da sala de PlayStation 5 da 42 Luanda. Gere turnos de reserva, inspeciona o estado dos comandos DualSense entregues, sanciona faltas de comparência (no-show) e aplica suspensões temporárias em caso de atrasos na devolução ou danos no equipamento.",
    keyFeatures: [
      "Grelha de turnos diários de 45 a 60 minutos",
      "Catálogo de videojogos disponíveis com classificação etária",
      "Registo de entrega e devolução de comandos no Bocal",
      "Sanções automáticas por falta injustificada (bloqueio temporário de 7 dias)",
      "Registo disciplinar de incidentes e avarias de periféricos",
    ],
    uiElements: [
      {
        name: "Grelha de Reservas do Dia",
        description:
          "Mostra todos os turnos ocupados com login do cadete titular e colegas convidados.",
        tag: "Turnos",
      },
      {
        name: "Catálogo de Jogos",
        description:
          "Lista de títulos disponíveis (FIFA, Tekken, Gran Turismo) com botão para adicionar novos jogos.",
        tag: "Jogos",
      },
      {
        name: "Botão 'Registar Falta (No-Show)'",
        description:
          "Cancela a reserva e aplica a penalização automática caso o cadete não compareça em 10 minutos.",
        tag: "Disciplina",
      },
      {
        name: "Painel de Incidentes e Comandos",
        description: "Registo do estado dos comandos DualSense em circulação e reporte de mau uso.",
        tag: "Equipamento",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Conferir a folha de reservas do turno",
        detail:
          "Verifique no painel quem são os cadetes com sessão reservada para o período das 16h00 às 22h00.",
      },
      {
        stepNumber: 2,
        title: "Entrega presencial dos comandos DualSense",
        detail:
          "O cadete titular apresenta-se no Bocal. Confirme o login no ecrã, entregue os comandos correspondentes e clique em 'Iniciar Sessão'.",
        tip: "Apenas o titular da reserva pode levantar o equipamento.",
      },
      {
        stepNumber: 3,
        title: "Registo rigoroso de faltas de comparência",
        detail:
          "Se passarem 10 minutos do início do turno e o titular não comparecer, clique em 'Registar Falta'. O turno é libertado para outros estudantes e o faltoso fica suspenso por 7 dias.",
      },
      {
        stepNumber: 4,
        title: "Receção e vistoria na devolução",
        detail:
          "Ao final dos 45 minutos, o cadete devolve os comandos. Inspecione visualmente os analógicos, gatilhos e confirme se a consola foi colocada em repouso.",
      },
      {
        stepNumber: 5,
        title: "Registo de incidentes disciplinares",
        detail:
          "Em caso de cabos arrancados, atraso injustificado na entrega ou sujidade, abra um registo de incidente com nota descritiva para análise da coordenação.",
      },
    ],
    troubleshooting: [
      {
        issue: "Cadete suspenso tenta convencer o staff a abrir uma exceção verbal?",
        solution:
          "O sistema bloqueia novas reservas automaticamente pelo período sancionado. Mantenha a regra sem exceções informais para assegurar a igualdade entre todos.",
      },
      {
        issue: "Comando apresenta desvio ('drift') no joystick esquerdo?",
        solution:
          "No módulo PlayStation, marque o comando específico como 'Em Manutenção' e coloque a etiqueta física no comando antes de o enviar para assistência.",
      },
    ],
    quickActions: [
      {
        label: "Ver Turnos de Hoje",
        href: "/backoffice/playstation",
        icon: "Gamepad2",
        description: "Agenda de reservas",
      },
      {
        label: "Cadetes Bloqueados",
        href: "/backoffice/bloqueados",
        icon: "ShieldAlert",
        description: "Ver suspensões ativas",
      },
    ],
    bestPractices: [
      "Nunca entregue comandos a estudantes sem confirmação prévia no sistema.",
      "Assegure que os comandos ficam no carregador do Bocal durante a noite para bateria completa no dia seguinte.",
    ],
  },
  {
    id: "pace",
    moduleId: "pace",
    title: "Pace Pedagógico & Assiduidade",
    subtitle:
      "Acompanhamento da velocidade de aprendizagem e cumprimento das metas de presença física.",
    badge: "Pedagógico & Risco",
    category: "Pedagogia & Cadetes",
    color: "#8BE04E",
    icon: "Gauge",
    route: "/backoffice/pace",
    roleRequired: "Coordenação Pedagógica / Direção",
    frequency: "Semanal / Mensal",
    objective:
      "Monitoriza a progressão curricular e as horas acumuladas de presença no campus. Ajuda a equipa pedagógica a identificar com antecedência cadetes em desfasamento temporal (pace lento), risco de congelamento de matrícula ou quebras de assiduidade que impactam o direito a subsídios da cantina.",
    keyFeatures: [
      "Gráfico de distribuição de cadetes por faixas de ritmo (Avançado, No Prazo, Alerta, Crítico)",
      "Histórico de horas semanais no campus por estudante",
      "Definição de regras de tolerância e limiares de assiduidade",
      "Listas de convocação automática para reuniões de mentoria preventiva",
    ],
    uiElements: [
      {
        name: "Gráfico de Curva de Pace",
        description:
          "Compara a velocidade esperada vs. real da coorte ao longo dos círculos do Common Core.",
        tag: "Gráfico",
      },
      {
        name: "Tabela de Assiduidade e Horas",
        description:
          "Exibe horas presenciais nos últimos 7 e 30 dias com semáforo de conformidade.",
        tag: "Tabela",
      },
      {
        name: "Filtro de Cadetes em Risco Crítico",
        description:
          "Isola estudantes que estão a menos de 15 dias de ultrapassar o prazo de entrega de projetos.",
        tag: "Filtro",
      },
      {
        name: "Botão 'Exportar para Mentoria'",
        description: "Gera a folha de acompanhamento pedagógico para os tutores da 42.",
        tag: "Exportador",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Reunião pedagógica semanal",
        detail:
          "Às segundas-feiras, abra o módulo de Pace e filtre a lista pelos cadetes sinalizados na zona amarela ou vermelha.",
      },
      {
        stepNumber: 2,
        title: "Analisar o histórico de horas no cluster",
        detail:
          "Verifique se a quebra de ritmo decorre de ausência física no campus ou se o estudante está bloqueado num projeto complexo (ex: Minishell ou Philosophers).",
        tip: "Cadetes que passam muitas horas mas não progridem precisam de apoio de pares, não de penalização.",
      },
      {
        stepNumber: 3,
        title: "Convocar o estudante para check-in pedagógico",
        detail:
          "Utilize o registo do módulo para enviar um lembrete ou agendar uma conversa presencial antes de acionar qualquer suspensão.",
      },
      {
        stepNumber: 4,
        title: "Auditar a elegibilidade da cantina",
        detail:
          "O sistema atualiza as permissões de refeição consoante as regras aprovadas pela direção. Se for concedida dispensa médica, registe a exceção.",
      },
    ],
    troubleshooting: [
      {
        issue: "Cadete esteve no campus todo o fim de semana mas o registo tem 0 horas?",
        solution:
          "O registo de presença baseia-se nos logins nos iMacs dos clusters. Se o cadete apenas usou portátil pessoal sem login nas máquinas 42, a presença não é capturada automaticamente. Recomende o login regular num terminal.",
      },
    ],
    quickActions: [
      {
        label: "Ver Painel de Pace",
        href: "/backoffice/pace",
        icon: "Gauge",
        description: "Dashboard pedagógico",
      },
      {
        label: "Lista de Cadetes Bloqueados",
        href: "/backoffice/bloqueados",
        icon: "ShieldAlert",
        description: "Medidas restritivas",
      },
    ],
    bestPractices: [
      "Use as métricas de pace como ferramenta de apoio e mentoria, nunca de forma punitiva arbitrária.",
      "Cruze os dados com o histórico de peer-evaluations para identificar cadetes com dificuldade em arranjar avaliadores.",
    ],
  },
  {
    id: "bloqueados",
    moduleId: "bloqueados",
    title: "Cadetes Bloqueados & Restrições",
    subtitle:
      "Gestão de medidas restritivas de cantina, eventos e PlayStation com auditoria rigorosa.",
    badge: "Segurança & Disciplina",
    category: "Pedagogia & Cadetes",
    color: "#FF5A4D",
    icon: "ShieldAlert",
    route: "/backoffice/bloqueados",
    roleRequired: "Coordenação Pedagógica / Direção",
    frequency: "Conforme Ocorrências",
    objective:
      "Módulo de governação e aplicação de sanções disciplinares. Centraliza todas as restrições ativas na escola (perda de acesso à cantina, proibição temporária de reserva da PlayStation, suspensão de inscrição em eventos ou bloqueio integral). Assegura que nenhuma penalização é aplicada sem operador identificado, data de fim e fundamento registado.",
    keyFeatures: [
      "Visão consolidada de todas as restrições ativas no campus",
      "Formulário seguro de aplicação com escolha de âmbito (Cantina, PS5, Eventos, Total)",
      "Notificação automática no aplicativo do cadete com explicação do motivo",
      "Histórico de auditoria imutável com operador, data e parecer",
      "Levantamento manual antecipado com justificação formal",
    ],
    uiElements: [
      {
        name: "Tabela de Restrições Ativas",
        description:
          "Lista de cadetes com foto, tipo de bloqueio, motivo resumido, prazo de fim e operador.",
        tag: "Tabela",
      },
      {
        name: "Botão '+ Aplicar Bloqueio'",
        description: "Abre o modal seguro para registo de nova sanção disciplinar.",
        tag: "Criação",
      },
      {
        name: "Aba 'Histórico de Auditoria'",
        description:
          "Registo completo de todos os bloqueios aplicados, cumpridos e revogados no passado.",
        tag: "Histórico",
      },
      {
        name: "Botão 'Desbloquear'",
        description: "Ação rápida para revogar o bloqueio antecipadamente com registo do motivo.",
        tag: "Ação",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Reunir evidências antes da aplicação (Copa, PS5 ou Campus)",
        detail:
          "Certifique-se de que a infração foi documentada (ex.: desrespeito das regras da copa, comida deteriorada, abandono de louça suja, jogos/PCs na copa, recusa de TIGs, dano material na PS5 ou falta pedagógica).",
      },
      {
        stepNumber: 2,
        title: "Registar o bloqueio, TIG ou suspensão no sistema",
        detail:
          "Clique em '+ Aplicar Bloqueio', selecione o login do cadete, escolha o âmbito da restrição (Cantina, PS5, Eventos ou Total), a data de expiração e descreva detalhadamente o motivo oficial.",
        tip: "O texto inserido no motivo será visível pelo estudante no seu cartão de estado no app.",
      },
      {
        stepNumber: 3,
        title: "Aplicação de TIGs e advertências disciplinares",
        detail:
          "Para infrações na copa (não lavagem de louça, comida azeda), deve ser atribuído TIG (Trabalho de Interesse Geral) em primeira instância. A reincidência conduz à suspensão direta de acesso aos benefícios do campus.",
      },
      {
        stepNumber: 4,
        title: "Impacto imediato nos módulos periféricos",
        detail:
          "Ao salvar, os terminais da cantina e o módulo da PlayStation passam a barrar o cadete instantaneamente sem necessidade de aviso manual à equipa.",
      },
      {
        stepNumber: 5,
        title: "Levantamento antecipado ou expiração natural",
        detail:
          "O bloqueio expira sozinho na data definida. Caso a direção decida revogar antes (ex.: cumprimento exemplar de TIG), clique em 'Desbloquear' e insira a justificativa do despacho.",
      },
    ],
    troubleshooting: [
      {
        issue: "Cadete contesta o bloqueio afirmando desconhecer o motivo?",
        solution:
          "Abra a ficha do cadete no módulo para ler o motivo original e o nome do operador que registou a medida. Mostre o histórico ao estudante em reunião privada.",
      },
    ],
    quickActions: [
      {
        label: "Ver Bloqueios Ativos",
        href: "/backoffice/bloqueados",
        icon: "ShieldAlert",
        description: "Lista de restrições",
      },
      {
        label: "Auditoria de Refeições",
        href: "/backoffice/refeicoes",
        icon: "Coffee",
        description: "Validações na cantina",
      },
    ],
    bestPractices: [
      "Nunca aplique sanções permanentes sem despacho formal assinado pela Direção da 42 Luanda.",
      "Mantenha um registo de conversa presencial antes de aplicar suspensões superiores a 7 dias.",
    ],
  },
  {
    id: "42ping",
    moduleId: "42ping",
    title: "42ping & Avaliação de Parcerias",
    subtitle:
      "Métricas de satisfação de empresas parceiras, visitantes institucionais e patrocinadores.",
    badge: "Relações Externas",
    category: "Estratégia & Auditoria",
    color: "#14E8C4",
    icon: "Globe",
    route: "/backoffice/42ping",
    roleRequired: "Relações Externas / Direção",
    frequency: "Semanal / Pós-Visita",
    objective:
      "Canal de escuta ativa de empresas, recrutadores e delegações que visitam a 42 Luanda. Recolhe questionários de satisfação (CSAT/NPS), pareceres sobre o potencial dos cadetes e interesses de contratação de talentos, alimentando relatórios para o Conselho e patrocinadores.",
    keyFeatures: [
      "Formulários digitais de avaliação enviados a visitantes após visitas guiadas",
      "Métricas de satisfação institucional e impacto pedagógico",
      "Feed de comentários qualitativos e oportunidades de estágio/emprego",
      "Exportação de sumários executivos para assembleias de parceiros",
    ],
    uiElements: [
      {
        name: "Scorecard de Satisfação (NPS)",
        description:
          "Índice médio atribuído pelas empresas com segmentação de promotores e detratores.",
        tag: "Métricas",
      },
      {
        name: "Lista de Visitas Corporativas",
        description: "Registo das delegações que visitaram o campus com data e setor de atividade.",
        tag: "Empresas",
      },
      {
        name: "Comentários e Feedbacks",
        description:
          "Opiniões textuais deixadas pelos recrutadores sobre projetos e apresentação dos cadetes.",
        tag: "Feedback",
      },
      {
        name: "Botão 'Exportar Sumário de Parceiros'",
        description: "Gera o dossier em PDF pronto para partilha institucional.",
        tag: "Relatório",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Registar a visita corporativa",
        detail:
          "Após rececionar uma empresa ou delegação governamental no campus, registe a visita no módulo.",
      },
      {
        stepNumber: 2,
        title: "Enviar o link do formulário 42ping",
        detail:
          "Copie o link direto de avaliação e envie por e-mail ou WhatsApp corporativo ao representante da delegação.",
      },
      {
        stepNumber: 3,
        title: "Monitorizar o retorno e pareceres",
        detail:
          "Acompanhe as respostas recebidas. Se uma empresa sinalizar interesse imediato em contratar cadetes, encaminhe o contacto à equipa de carreiras.",
      },
      {
        stepNumber: 4,
        title: "Exportar relatórios trimestrais",
        detail:
          "Ao final do trimestre, exporte os indicadores consolidados para anexar à prestação de contas com os membros fundadores.",
      },
    ],
    troubleshooting: [
      {
        issue: "A empresa diz que o link expirou?",
        solution:
          "No módulo 42ping, regenere um token de resposta válido para a empresa e reenvie com um clique.",
      },
    ],
    quickActions: [
      {
        label: "Abrir Painel 42ping",
        href: "/backoffice/42ping",
        icon: "Globe",
        description: "Métricas de visitantes",
      },
      {
        label: "Relatórios Executivos",
        href: "/backoffice/relatorios",
        icon: "FileText",
        description: "Dados consolidados",
      },
    ],
    bestPractices: [
      "Envie o formulário nas primeiras 24 horas após a visita enquanto o impacto da experiência é mais forte.",
      "Partilhe com os cadetes os elogios genéricos recebidos para reforçar a motivação da comunidade.",
    ],
  },
  {
    id: "relatorios",
    moduleId: "relatorios",
    title: "Relatórios Operacionais & Exportação",
    subtitle:
      "Extração consolidada de auditoria, reconciliação de refeições e presenças em CSV, Excel e PDF.",
    badge: "Auditoria & Finanças",
    category: "Estratégia & Auditoria",
    color: "#EDE438",
    icon: "FileText",
    route: "/backoffice/relatorios",
    roleRequired: "Administrador / Auditoria / Contabilidade",
    frequency: "Semanal / Mensal / Fim de Turno",
    objective:
      "Módulo de extração e reconciliação documental. Permite ao staff gerar relatórios filtrados por intervalos de datas para conferência de faturas do catering, auditoria de presenças em eventos, relatórios de utilização dos postos e arquivo legal de atividade do campus.",
    keyFeatures: [
      "Exportação em múltiplos formatos: PDF oficial diagramado, Excel (.xlsx) e CSV",
      "Filtros avançados por turno, coorte, fornecedor e intervalo temporal",
      "Tabela interativa de pré-visualização de dados antes do download",
      "Totalizadores automáticos de refeições servidas, cadetes únicos e horas",
    ],
    uiElements: [
      {
        name: "Seletor de Tipo de Relatório",
        description:
          "Refeições da Cantina, Assiduidade em Eventos, Histórico de Postos ou Incidentes PS5.",
        tag: "Filtro",
      },
      {
        name: "Seletor de Intervalo de Datas",
        description: "Hoje, Últimos 7 dias, Este Mês, Trimestre ou Intervalo Customizado.",
        tag: "Datas",
      },
      {
        name: "Grelha de Pré-visualização",
        description:
          "Mostra as linhas de registo com totalizadores no rodapé para validação prévia.",
        tag: "Tabela",
      },
      {
        name: "Botões de Download (PDF / Excel / CSV)",
        description: "Gera o ficheiro pronto para contabilidade ou arquivo.",
        tag: "Exportação",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Escolher o relatório pretendingo",
        detail:
          "Selecione o tipo de relatório que necessita (ex.: 'Reconciliação de Refeições - Fornecedor').",
      },
      {
        stepNumber: 2,
        title: "Definir o período de análise",
        detail:
          "Ajuste a data de início e de fim exata da auditoria (ex.: do dia 1 ao dia 31 do mês anterior).",
      },
      {
        stepNumber: 3,
        title: "Validar os totais na pré-visualização",
        detail: "Verifique a contagem de refeições ou presenças no rodapé da tabela interativa.",
      },
      {
        stepNumber: 4,
        title: "Descarregar no formato adequado",
        detail:
          "Clique em 'Excel (.xlsx)' para enviar à contabilidade ou 'PDF Oficial' para assinatura e arquivo físico.",
      },
    ],
    troubleshooting: [
      {
        issue: "O ficheiro Excel abre sem formatação correta de caracteres com acentos?",
        solution:
          "Todos os dados são codificados em UTF-8. Ao importar ficheiros CSV, confirme que a codificação escolhida no Excel é 'UTF-8 Unicode'.",
      },
    ],
    quickActions: [
      {
        label: "Gerar Relatório de Refeições",
        href: "/backoffice/relatorios",
        icon: "Coffee",
        description: "Controlo de cantina",
      },
      // {
      //   label: "Ver Análises Visuais",
      //   href: "/backoffice/analises",
      //   icon: "BarChart3",
      //   description: "Gráficos de tendências",
      // },
    ],
    bestPractices: [
      "Guarde uma cópia digital dos relatórios mensais de cantina para efeitos de arquivo e prestação de contas.",
      "Valide as discrepâncias entre cadetes inscritos e refeições consumidas antes do envio da fatura à contabilidade.",
    ],
  },
  // {
  //   id: "analises",
  //   moduleId: "analises",
  //   title: "Análises Estatísticas & Inteligência",
  //   subtitle:
  //     "Tendências de afluência, mapas de calor dos clusters e projeções de consumo de refeições.",
  //   badge: "Data & Decisão",
  //   category: "Estratégia & Auditoria",
  //   color: "#FF6FB5",
  //   icon: "BarChart3",
  //   route: "/backoffice/analises",
  //   roleRequired: "Direção / Coordenação",
  //   frequency: "Mensal / Trimestral",
  //   objective:
  //     "Transforma os dados operacionais em inteligência estratégica. Fornece gráficos de evolução temporal, mapas de calor dos horários de pico nos clusters e projeções que permitem planear a escala de staff, a encomenda de refeições e a prevenção de sobrecargas nas instalações.",
  //   keyFeatures: [
  //     "Mapa de calor semanal de horas mais movimentadas nos clusters",
  //     "Curva de consumo diário de refeições ao longo do ano",
  //     "Taxa de assiduidade comparada entre diferentes piscinas e turmas",
  //     "Indicadores de utilização e tempo médio de permanência na PlayStation",
  //   ],
  //   uiElements: [
  //     {
  //       name: "Mapa de Calor de Frequência Horária",
  //       description: "Mostra os dias e horas com maior afluência no edifício.",
  //       tag: "Heatmap",
  //     },
  //     {
  //       name: "Gráficos de Linha de Tendência de Refeições",
  //       description:
  //         "Compara almoços e jantares ao longo dos meses para prever oscilações em época de exames.",
  //       tag: "Gráfico",
  //     },
  //     {
  //       name: "Filtros de Segmentação por Turma",
  //       description:
  //         "Isola os dados de uma Piscina específica face aos cadetes seniores do Common Core.",
  //       tag: "Segmentação",
  //     },
  //   ],
  //   steps: [
  //     {
  //       stepNumber: 1,
  //       title: "Examinar o mapa de calor de afluência",
  //       detail:
  //         "Consulte os picos semanais para ajustar o horário da equipa de bocal e limpeza do campus.",
  //     },
  //     {
  //       stepNumber: 2,
  //       title: "Ajustar encomendas de refeições",
  //       detail:
  //         "Utilize a taxa de ausência histórica para reduzir o número de refeições pedidas em dias com menor fluxo (ex: sextas-feiras à noite).",
  //     },
  //     {
  //       stepNumber: 3,
  //       title: "Apresentação em reuniões de direção",
  //       detail:
  //         "Utilize os cartões de dados para sustentar decisões de investimento em hardware, licenças de jogos ou alargamento de horário de campus.",
  //     },
  //   ],
  //   troubleshooting: [
  //     {
  //       issue: "As tendências mostram uma quebra súbita de presença numa semana?",
  //       solution:
  //         "Verifique se coincidiu com feriados nacionais, períodos de recesso entre Piscinas ou falha pontual de recolha de logs.",
  //     },
  //   ],
  //   quickActions: [
  //     {
  //       label: "Ver Gráficos do Mês",
  //       href: "/backoffice/analises",
  //       icon: "BarChart3",
  //       description: "Painel analítico",
  //     },
  //     {
  //       label: "Exportar Ficheiros",
  //       href: "/backoffice/relatorios",
  //       icon: "FileText",
  //       description: "Tabelas completas",
  //     },
  //   ],
  //   bestPractices: [
  //     "Cruze os dados de afluência com os calendários das Piscinas para prever semanas de sobrelotação.",
  //     "Partilhe as conclusões de ocupação com a equipa de facilities para otimizar o ar condicionado e iluminação.",
  //   ],
  // },
  {
    id: "notificacoes",
    moduleId: "notificacoes",
    title: "Centro de Notificações & Alertas Web Push",
    subtitle:
      "Configuração de alertas push no navegador, horário de silêncio e preferências por módulo.",
    badge: "Comunicação em Tempo Real",
    category: "Operação Diária",
    color: "#5B21C4",
    icon: "Bell",
    route: "/backoffice/conta/notificacoes",
    roleRequired: "Todos os Perfis Staff & Administradores",
    frequency: "Contínua / Configuração Inicial",
    objective:
      "Centraliza a receção de alertas em tempo real sobre incidentes na escola, novas avarias reportadas em postos, turnos da cantina e eventos iminentes. Suporta notificações nativas Web Push para alertar o staff mesmo com a janela do navegador em segundo plano.",
    keyFeatures: [
      "Sino de alertas instantâneo no cabeçalho com indicador de não lidas",
      "Suporte a Web Push no navegador (Desktop e telemóveis)",
      "Definição de Horário de Silêncio (Quiet Hours) para não incomodar de noite",
      "Silenciamento granular por categoria (Refeições, Postos, PlayStation, Bloqueios)",
      "Botão de ação rápida 'Marcar Todas como Lidas'",
    ],
    uiElements: [
      {
        name: "Sino de Notificações no Topo",
        description:
          "Menu suspenso com os alertas mais recentes e acesso direto ao detalhe da ocorrência.",
        tag: "Cabeçalho",
      },
      {
        name: "Interruptor 'Ativar Notificações Push'",
        description: "Subscreve o navegador atual aos alertas via Service Worker criptografado.",
        tag: "Push",
      },
      {
        name: "Campos de Horário de Silêncio",
        description:
          "Define a janela horária (ex.: 22h00 às 07h00) em que o som e as notificações push ficam desativados.",
        tag: "Configuração",
      },
      {
        name: "Checkboxes de Categorias de Notificação",
        description:
          "Permite escolher exatamente que tipos de eventos geram avisos sonoros e visuais.",
        tag: "Filtros",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Ativar as notificações Web Push no navegador",
        detail:
          "Aceda a `/backoffice/conta/notificacoes`, ative a opção 'Ativar Notificações Push' e clique em 'Permitir' no diálogo de permissão do navegador.",
        tip: "Assim receberá alertas sonoros e balões do sistema operativo mesmo que o CheckCadete esteja minimizado.",
      },
      {
        stepNumber: 2,
        title: "Configurar o seu Horário de Silêncio",
        detail:
          "Defina o horário em que está fora do campus para não receber notificações no telemóvel durante o seu descanso.",
      },
      {
        stepNumber: 3,
        title: "Filtrar os módulos de seu interesse",
        detail:
          "Se for técnico de TI, certifique-se de que a opção 'Postos & Helpdesk' está ligada. Se for staff de cantina, ligue 'Refeições & Cantina'.",
      },
      {
        stepNumber: 4,
        title: "Marcar alertas como lidos",
        detail:
          "Quando inspecionar as notificações no menu do sino, clique em 'Marcar Todas como Lidas' para manter a caixa limpa.",
      },
    ],
    troubleshooting: [
      {
        issue: "O botão de permissão push diz 'Bloqueado pelo Navegador'?",
        solution:
          "Clique no ícone de cadeado na barra de endereços do navegador, localize a permissão 'Notificações' e altere de 'Bloquear' para 'Permitir'. Em seguida recarregue a página.",
      },
      {
        issue: "As notificações chegam mas não tocam som?",
        solution:
          "Verifique se o modo 'Não Incomodar' ou 'Foco' do Windows/macOS/Linux está ativado no seu computador.",
      },
    ],
    quickActions: [
      {
        label: "Configurar Notificações",
        href: "/backoffice/conta/notificacoes",
        icon: "Bell",
        description: "Definições de push",
      },
      {
        label: "Voltar ao Painel",
        href: "/backoffice",
        icon: "Home",
        description: "Visão geral",
      },
    ],
    bestPractices: [
      "Mantenha o Web Push ativado em computadores de secretária da portaria para resposta imediata a emergências.",
      "Desative categorias irrelevantes à sua função para evitar sobrecarga de alertas.",
    ],
  },
  {
    id: "acesso",
    moduleId: "acesso",
    title: "Controlo de Acesso & Permissões RBAC",
    subtitle:
      "Gestão centralizada de permissões granulares por área, papéis operacionais e auditoria de alterações.",
    badge: "Exclusivo Super Admin",
    category: "Estratégia & Auditoria",
    color: "#E040FB",
    icon: "Shield",
    route: "/backoffice/acesso",
    roleRequired: "Super Admin (variável SUPER_ADMINS)",
    frequency: "Semanal / Onboarding de Staff",
    objective:
      "Módulo de governação e segurança de acesso ao painel administrativo. Permite ao super admin consultar a lista de contas autorizadas, definir com precisão o que cada membro de STAFF pode Ver ou Gerir, promover utilizadores a Administrador com acesso irrestrito e acompanhar o registo histórico de auditoria das mudanças de permissões.",
    keyFeatures: [
      "Controlo por área funcional: Estudantes, Refeições, Eventos, Gestão de Eventos, 42ping, Postos, Pace, PlayStation e Relatórios",
      "Dois níveis granulares de permissão: Ver (VIEW) e Gerir (MANAGE — inclui criar, editar e apagar)",
      "Promoção rápida de STAFF a ADMIN (acesso irrestrito) e despromoção preservando permissões anteriores",
      "Ecrã de proteção 'Sem Acessos Atribuídos' para contas staff recém-criadas sem permissões",
      "Histórico de auditoria detalhado com comparador visual de diff antes e depois de cada alteração",
    ],
    uiElements: [
      {
        name: "Separadores Principais (Equipa vs Auditoria)",
        description: "Permite alternar entre a gestão da lista de membros e o histórico de auditoria de alterações.",
        tag: "Navegação",
      },
      {
        name: "Cartões de Resumo de Acessos",
        description: "Indicadores em tempo real do total de contas com acesso, administradores e staff com ou sem permissões.",
        tag: "KPIs",
      },
      {
        name: "Barra de Pesquisa de Staff",
        description: "Filtra instantaneamente os membros da equipa por nome de exibição ou por login da Intra.",
        tag: "Filtro",
      },
      {
        name: "Modal de Edição de Permissões",
        description: "Grelha com seleção por botões ('Sem Acesso', 'Ver', 'Gerir') para cada módulo catalogado.",
        tag: "Formulário",
      },
      {
        name: "Tabela de Auditoria com Diff",
        description: "Registo cronológico com autor, alvo, acção e comparação visual campo a campo das mudanças.",
        tag: "Auditoria",
      },
    ],
    steps: [
      {
        stepNumber: 1,
        title: "Localizar o membro da equipa na lista",
        detail:
          "Aceda a `/backoffice/acesso` e use a barra de pesquisa para encontrar o membro de staff pretendido pelo seu login ou nome.",
        tip: "Contas Super Admin têm o selo 'Super Admin' e não podem ter as suas permissões alteradas na interface.",
      },
      {
        stepNumber: 2,
        title: "Atribuir permissões específicas por área",
        detail:
          "Clique em 'Permissões' na linha do utilizador. No modal, defina para cada módulo se o utilizador não tem acesso, se pode apenas Ver ou se pode Gerir.",
        tip: "Pode usar o botão 'Conceder Tudo' ou 'Limpar Tudo' para acelerar a atribuição.",
      },
      {
        stepNumber: 3,
        title: "Guardar e validar a alteração",
        detail:
          "Clique em 'Guardar Alterações'. A API atualiza os acessos com efeito imediato, sem necessidade de terminar sessão.",
      },
      {
        stepNumber: 4,
        title: "Inspecionar o registo no separador de Auditoria",
        detail:
          "Abra o separador 'Auditoria' para conferir o registo da alteração com a comparação exata entre o estado anterior e o novo.",
      },
    ],
    troubleshooting: [
      {
        issue: "Um membro do staff entra no painel mas vê a mensagem 'Ainda não tens acessos'?",
        solution:
          "Por defeito, contas STAFF recém-criadas começam sem permissões. O Super Admin precisa de aceder a `/backoffice/acesso` e conceder permissões nas áreas pretendidas.",
      },
      {
        issue: "O botão de permissões não aparece para um utilizador?",
        solution:
          "Se a conta for 'Administrador', ela já possui acesso total a tudo. Para atribuir permissões parciais, clique primeiro em 'Despromover a Staff'.",
      },
    ],
    quickActions: [
      {
        label: "Painel de Controlo de Acesso",
        href: "/backoffice/acesso",
        icon: "Shield",
        description: "Gerir equipa e permissões",
      },
      {
        label: "Relatório de Refeições",
        href: "/backoffice/relatorios",
        icon: "Coffee",
        description: "Auditoria de entregas",
      },
    ],
    bestPractices: [
      "Aplique o princípio do menor privilégio: conceda apenas nível 'Gerir' aos responsáveis diretos de cada departamento.",
      "Consulte regularmente o separador de auditoria para validar que não existem permissões concedidas indevidamente.",
    ],
  },
];
