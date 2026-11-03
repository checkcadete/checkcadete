export interface CadetStep {
  step: number;
  title: string;
  desc: string;
  tip?: string;
}

export interface CadetFaq {
  q: string;
  a: string;
}

export interface CadetSessionGuide {
  id: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  icon: string;
  color: string;
  badge: string;
  route: string;
  objective: string;
  howItWorks: CadetStep[];
  rules: string[];
  faqs: CadetFaq[];
  quickActionText: string;
}

export const CADET_GUIDES: CadetSessionGuide[] = [
  {
    id: "qrcode",
    title: "Cartão QR & Identificação Digital",
    shortTitle: "Cartão QR",
    subtitle: "A tua credencial oficial para validação de refeições, presença em eventos e controlo de acessos.",
    icon: "QrCode",
    color: "#14E8C4",
    badge: "Identificação Pessoal",
    route: "/cadet/qrcode",
    objective:
      "O Cartão QR Digital é a tua chave de identificação diária na 42 Luanda. É através dele que confirmas a tua presença no refeitório, validas inscrições em conferências e comprovas a tua matrícula no campus.",
    howItWorks: [
      {
        step: 1,
        title: "Aceder ao Cartão QR",
        desc: "No menu inferior do telemóvel, clica no botão central 'QR' ou seleciona 'Cartão QR' no menu lateral.",
        tip: "O teu QR Code é gerado dinamicamente com base no teu login seguro.",
      },
      {
        step: 2,
        title: "Ajustar o brilho do ecrã",
        desc: "Para uma leitura instantânea pelos leitores de câmara do staff, assegura-te de que o brilho do teu telemóvel está no nível médio ou alto.",
      },
      {
        step: 3,
        title: "Apresentar ao leitor",
        desc: "Posiciona o ecrã a cerca de 15 a 20 cm da câmara do tablet no balcão da cantina ou na portaria de eventos.",
        tip: "Um som de confirmação e um sinal verde no ecrã do staff confirmam a validação.",
      },
      {
        step: 4,
        title: "Utilização em modo offline",
        desc: "Se a tua internet móvel falhar no refeitório, o cartão continua visível caso tenhas aberto a aplicação previamente.",
      },
    ],
    rules: [
      "O teu Cartão QR é pessoal e intransmissível. É estritamente proibido partilhar prints do QR com colegas.",
      "A tentativa de validação de refeições para terceiros resulta em bloqueio disciplinar imediato.",
      "Se perderes o acesso à tua conta Intra, dirige-te ao Bocal para emissão de credencial temporária.",
    ],
    faqs: [
      {
        q: "O meu ecrã está rachado e o scanner não lê o código?",
        a: "Informa o staff do teu login. O operador pode validar a tua refeição ou presença manualmente pesquisando pela tua fotografia de perfil.",
      },
      {
        q: "Posso imprimir o meu QR Code em papel?",
        a: "Sim. A coordenação pedagógica pode emitir um crachá físico plastificado caso tenhas limitações com o teu telemóvel.",
      },
    ],
    quickActionText: "Abrir Meu Cartão QR",
  },
  {
    id: "meals",
    title: "Cantina & Copa 42 (Refeições, Horários & Regras)",
    shortTitle: "Refeições & Copa",
    subtitle: "Pequeno-almoço, Lanche da manhã, Almoço, Lanche da tarde e Jantar (7h30 às 18h00). Regras de armazenamento, uso da copa e responsabilidade individual.",
    icon: "UtensilsCrossed",
    color: "#F4763C",
    badge: "Alimentação, Copa & Higiene",
    route: "/cadet/meals",
    objective:
      "A 42 Luanda disponibiliza 5 tipos de refeições diárias: Pequeno-almoço, Lanche da manhã, Almoço, Lanche da tarde e Jantar, com período de funcionamento das 7h30 às 18h00. ATENÇÃO: A partir do momento em que as refeições entram no campus, a sua guarda, conservação e acondicionamento são da inteira responsabilidade do cadete. A copa e o refeitório são espaços comuns regidos por normas sanitárias rigorosas, sob pena de TIGs, suspensões e dedução de pontos coletivos.",
    howItWorks: [
      {
        step: 1,
        title: "Os 5 Tipos de Refeição & Horários",
        desc: "O serviço contempla Pequeno-almoço, Lanche da manhã, Almoço, Lanche da tarde e Jantar, operando no período contínuo das 7h30 às 18h00. Consulta a ementa matinal no app para conferir os pratos do dia.",
        tip: "A pontualidade é essencial: planeia as tuas pausas de código respeitando o intervalo das 7h30 às 18h00.",
      },
      {
        step: 2,
        title: "Responsabilidade Individual do Cadete",
        desc: "Depois de entrar a refeição no refeitório/copa, o cuidado com a mesma é exclusivamente teu. Não deixes comida exposta nem abandones alimentos em bancadas.",
      },
      {
        step: 3,
        title: "Armazenamento Correto no Frigorífico da Copa",
        desc: "Marmitas devem ser guardadas obrigatoriamente dentro do frigorífico com NOME do(a) cadete e DATA visíveis. Lancheiras devem ter NOME legível. Alimentos fora do frigorífico ou sem identificação são descartados de imediato.",
        tip: "Marmitas azedas ou estragadas representam risco biológico e sanitário para toda a comunidade 42.",
      },
      {
        step: 4,
        title: "Apresentação do Cartão QR na Linha de Servir",
        desc: "Apresenta o teu Cartão QR no tablet do staff na bancada da cantina para confirmar a tua dose e evitar duplicações.",
      },
      {
        step: 5,
        title: "Regra de Ouro: 'Usou, Limpou!'",
        desc: "Lava adequadamente copos, pratos, talheres e bases após o uso. Limpa a bancada e a mesa antes de saíres. A copa é exclusivamente para refeições.",
      },
    ],
    rules: [
      "Horário Operacional: O período de refeições decorre a partir das 7h30 até às 18h00 (Pequeno-almoço, Lanche da manhã, Almoço, Lanche da tarde e Jantar).",
      "Responsabilidade: Depois de entrar a refeição, a guarda e conservação é da inteira responsabilidade do cadete.",
      "Marmitas na Copa: Obrigatoriamente dentro do frigorífico, identificadas com NOME e DATA. Marmitas deixadas fora do frigorífico são descartadas sem aviso prévio.",
      "Lancheiras: Devem estar obrigatoriamente identificadas com o NOME do(a) cadete. Lancheiras sem identificação serão descartadas.",
      "Proibição de Alimentos Deteriorados: Comida azeda ou estragada é risco biológico. O frigorífico é inspecionado diariamente pelo staff.",
      "Uso Exclusivo da Copa: A copa destina-se exclusivamente a refeições. É expressamente PROIBIDO jogar ou usar computadores pessoais na copa.",
      "Onde Jogar ou Usar Portátil: Jogos e utilização de computadores pessoais devem ser feitos na zona de descompressão ou na biblioteca.",
      "Regra 'Usou, Limpou!': Antes de sair da copa ou refeitório, limpa a mesa e bancada. Lava logo os utensílios (copos, pratos, talheres e bases).",
      "Convivência sem Ruído: O refeitório é um espaço de refeição e convívio ordeiro. Evita ruído excessivo para respeitar os colegas.",
      "Sanções Disciplinares: O incumprimento resulta na aplicação de TIGs (Trabalho de Interesse Geral) e, em reincidência, suspensões.",
      "Penalização Coletiva: Sempre que houver violação das normas de higiene da copa, serão deduzidos pontos na avaliação de todos.",
    ],
    faqs: [
      {
        q: "Quais são as regras para guardar marmitas no frigorífico da copa?",
        a: "As marmitas têm de estar obrigatoriamente dentro do frigorífico e identificadas com o teu NOME e a DATA. Se deixares a marmita fora do frigorífico ou sem identificação, ela será imediatamente descartada pelo staff.",
      },
      {
        q: "Posso usar o computador pessoal ou jogar cartas/jogos na copa enquanto almoço?",
        a: "Não. A copa é um espaço exclusivamente destinado a refeições. Atividades como jogos ou utilização de computadores pessoais devem ser realizadas exclusivamente na zona de descompressão ou na biblioteca.",
      },
      {
        q: "Quais são os 5 tipos de refeições e o horário?",
        a: "A 42 Luanda disponibiliza Pequeno-almoço, Lanche da manhã, Almoço, Lanche da tarde e Jantar, num período das 7h30 às 18h00. Lembra-te: após a entrada da refeição, a responsabilidade é tua.",
      },
      {
        q: "O que acontece se alguém deixar louça suja ou comida estragada na copa?",
        a: "Serão aplicados TIGs (Trabalho de Interesse Geral) aos infratores e suspensões em caso de reincidência. Além disso, violações graves das normas de higiene da copa resultam na dedução de pontos na avaliação coletiva de todos os cadetes.",
      },
      {
        q: "O que devo fazer com os utensílios após comer?",
        a: "Lava de imediato copos, pratos, talheres e bases, enxagua e seca, deixando a bancada limpa e desimpedida para o colega seguinte. A regra é simples: Usou, limpou!",
      },
    ],
    quickActionText: "Ver Ementa & Regras da Cantina",
  },
  {
    id: "events",
    title: "Eventos & Atividades do Campus",
    shortTitle: "Eventos",
    subtitle: "Inscrição em workshops técnicos, conferências com empresas parceiras, hackathons e piscinas.",
    icon: "Calendar",
    color: "#1BA0DC",
    badge: "Desenvolvimento & Networking",
    route: "/cadet/events",
    objective:
      "A 42 Luanda promove regularmente palestras com líderes da indústria tecnológica, workshops de soft skills, hackathons e sessões de acolhimento. Podes consultar o calendário, inscrever-te com 1 toque e confirmar presença.",
    howItWorks: [
      {
        step: 1,
        title: "Explorar a agenda de eventos",
        desc: "Acede à secção de Eventos para ver as atividades agendadas, número de vagas disponíveis e pré-requisitos.",
      },
      {
        step: 2,
        title: "Garantir a tua inscrição",
        desc: "Clica em 'Inscrever-se' no evento desejado. Caso as vagas estejam esgotadas, podes entrar na lista de espera.",
        tip: "Receberás um lembrete antes do evento se tiveres as notificações ativadas.",
      },
      {
        step: 3,
        title: "Presença no auditório",
        desc: "Chega 10 minutos antes e apresenta o teu Cartão QR na entrada da sala para validação do check-in.",
      },
      {
        step: 4,
        title: "Avaliação da atividade",
        desc: "No final, deixa a tua nota sobre o orador e conteúdo para nos ajudar a escolher os próximos temas.",
      },
    ],
    rules: [
      "Se não puderes comparecer, cancela a tua inscrição com pelo menos 2 horas de antecedência para ceder a vaga a um colega.",
      "Faltas não justificadas a eventos com inscrições limitadas podem resultar em suspensão temporária de inscrições futuras.",
      "É obrigatório manter os telemóveis em silêncio durante palestras no auditório.",
    ],
    faqs: [
      {
        q: "Os eventos contam horas para o pace?",
        a: "Workshops oficiais e palestras técnicas no campus são contabilizados para as tuas atividades curriculares.",
      },
      {
        q: "Posso convidar amigos de fora da 42?",
        a: "Apenas em eventos com a indicação 'Aberto ao Público' através do módulo de convidados externos.",
      },
    ],
    quickActionText: "Explorar Eventos Disponíveis",
  },
  {
    id: "playstation",
    title: "PlayStation 5 Hub (Lazer & Comunidade)",
    shortTitle: "PlayStation",
    subtitle: "Reserva de sessões de jogos, convite de colegas de equipa e regulação do espaço de lazer.",
    icon: "Gamepad2",
    color: "#2E75FF",
    badge: "Descompressão & Lazer",
    route: "/cadet/playstation",
    objective:
      "O espaço PlayStation 5 foi criado para momentos de descontração e convívio saudável entre cadetes após horas de código intenso. Podes reservar turnos de 45 minutos e jogar títulos como EA Sports FC, Tekken, Gran Turismo e muito mais.",
    howItWorks: [
      {
        step: 1,
        title: "Consultar a grelha de turnos",
        desc: "Abre a secção da PlayStation para verificar os horários livres no período das 16h00 às 22h00.",
      },
      {
        step: 2,
        title: "Efetuar a reserva e convidar colegas",
        desc: "Escolhe o turno pretendido e adiciona os logins dos teus colegas de partida (até 4 jogadores em simultâneo).",
        tip: "Apenas cadetes com ritmo curricular regular (sem bloqueio) podem efetuar reservas.",
      },
      {
        step: 3,
        title: "Levantar os comandos no Bocal",
        desc: "O titular da reserva dirige-se ao Bocal na hora marcada, apresenta-se e levanta os comandos DualSense.",
      },
      {
        step: 4,
        title: "Devolução obrigatória no final",
        desc: "Ao término dos 45 minutos, desliga a consola e entrega os comandos em perfeitas condições ao staff de serviço.",
      },
    ],
    rules: [
      "Tolerância de comparência: Se não levantares os comandos nos primeiros 10 minutos, a reserva é cancelada e ficas suspenso por 7 dias por No-Show.",
      "Proibido comer, beber ou fumar na sala de jogos da PlayStation.",
      "O titular da reserva é responsável pela integridade física dos comandos durante o seu turno.",
      "Respeita os colegas do turno seguinte: termina o jogo pontualmente quando o alarme tocar.",
    ],
    faqs: [
      {
        q: "Posso reservar dois turnos seguidos?",
        a: "Não. Para permitir que todos os colegas joguem, cada cadete só pode ser titular de 1 reserva por dia.",
      },
      {
        q: "O que acontece se um comando cair e partir?",
        a: "Comunica imediatamente o incidente ao Bocal. Danos negligentes deliberados são encaminhados para processo disciplinar.",
      },
    ],
    quickActionText: "Reservar Turno na PS5",
  },
  {
    id: "location",
    title: "Cluster Map & Ocupação de Lugares",
    shortTitle: "Cluster Map",
    subtitle: "Mapa dos postos nos Clusters 1, 2 e 3 para encontrares computadores livres e colegas de estudo.",
    icon: "MapPin",
    color: "#A9A4FF",
    badge: "Espaço Físico",
    route: "/cadet/location",
    objective:
      "Permite localizar postos de trabalho livres antes de entrares no piso dos clusters, encontrar onde os teus pares de projeto estão sentados e verificar o estado de cada computador (operacional, ocupado ou em manutenção).",
    howItWorks: [
      {
        step: 1,
        title: "Abrir o Cluster Map",
        desc: "Clica em 'Cluster Map' no menu lateral ou inferior para ver a disposição dos Clusters 1, 2 e 3.",
      },
      {
        step: 2,
        title: "Interpretar as cores dos postos",
        desc: "Verde indica máquina livre e 100% funcional. Roxo indica posto ocupado por um cadete. Cinza indica posto em manutenção pelo Bocal.",
      },
      {
        step: 3,
        title: "Localizar colegas de projeto",
        desc: "Usa a pesquisa por login para saber em que fileira e posto o teu parceiro de peer-evaluation está sentado.",
      },
    ],
    rules: [
      "Política de Mesa Limpa: É estritamente proibido deixar papéis, garrafas vazias ou lixo no posto de trabalho.",
      "Não reserves postos colocando casacos ou mochilas em cadeiras enquanto sais do campus.",
      "Respeita a zona de silêncio: utiliza auriculares nos clusters e faz chamadas telefónicas no átrio exterior.",
    ],
    faqs: [
      {
        q: "Posso mudar periféricos de um computador para outro?",
        a: "Não. Nunca troques teclados, ratos ou cabos entre máquinas por iniciativa própria. Reporta ao Helpdesk se precisares de assistência.",
      },
    ],
    quickActionText: "Ver Mapa dos Clusters",
  },
  {
    id: "helpdesk",
    title: "Helpdesk SGA (Reportar Avarias de Postos)",
    shortTitle: "Helpdesk",
    subtitle: "Comunicação rápida de avarias em computadores e periféricos com sistema de apoio coletivo '+1'.",
    icon: "LifeBuoy",
    color: "#00E5FF",
    badge: "Suporte Técnico",
    route: "/cadet/helpdesk",
    objective:
      "Mantém o parque informático da 42 Luanda em estado exemplar. Se encontrares um computador com falha de arranque, teclado com tecla em falta, rato que não responde ou ecrã com linhas, abre um ticket para que a equipa de TI intervenha rapidamente.",
    howItWorks: [
      {
        step: 1,
        title: "Identificar o posto com problema",
        desc: "Localiza a etiqueta colada na mesa (ex: c1r3p5 = Cluster 1, Fileira 3, Posto 5) ou lê o QR Code do computador.",
      },
      {
        step: 2,
        title: "Submeter o relatório de avaria",
        desc: "Acede ao Helpdesk, escolhe o posto, seleciona o componente afetado (Ecrã, Teclado, Rato, Login, Rede) e descreve o sintoma.",
        tip: "Uma descrição clara (ex: 'tecla Enter não sobe') acelera a troca da peça.",
      },
      {
        step: 3,
        title: "Apoiar tickets existentes com '+1'",
        desc: "Se outro colega já tiver reportado a mesma falha, clica no botão '+1' do ticket. Isso aumenta a prioridade na fila do suporte.",
      },
      {
        step: 4,
        title: "Acompanhar a resolução",
        desc: "Receberás uma notificação quando o técnico de TI substituir a peça e marcar o ticket como resolvido.",
      },
    ],
    rules: [
      "Reporta apenas problemas reais e verificados fisicamente.",
      "Não tentes desmontar nem forçar caixas, ecrãs ou cabos de alimentação.",
      "Se derramares líquido acidentalmente num teclado, avisa o Bocal no mesmo instante para corte de energia preventivo.",
    ],
    faqs: [
      {
        q: "Quanto tempo demora a equipa de TI a reparar uma máquina?",
        a: "Periféricos simples (rato/teclado) são trocados no mesmo turno. Problemas de sistema operativo ou ecrã são resolvidos em até 24 horas úteis.",
      },
    ],
    quickActionText: "Reportar Problema em Posto",
  },
  {
    id: "cursus",
    title: "Cursus 42, Holy Graph & Pace",
    shortTitle: "Cursus & Pace",
    subtitle: "Acompanhamento do teu progresso curricular, horas no campus e semáforo de conformidade.",
    icon: "GraduationCap",
    color: "#8BE04E",
    badge: "Progresso Académico",
    route: "/cadet/cursus",
    objective:
      "Mostra a tua trajetória pedagógica na 42: nível alcançado, projetos concluídos do Common Core, horas semanais acumuladas no campus e a tua posição na curva de pace recomendada pela escola.",
    howItWorks: [
      {
        step: 1,
        title: "Verificar o teu nível e projetos",
        desc: "Abre o Cursus para ver o teu círculo atual no Holy Graph e os projetos disponíveis para inscrição.",
      },
      {
        step: 2,
        title: "Acompanhar as tuas horas semanais",
        desc: "O sistema contabiliza automaticamente as horas em que estás logado nas máquinas do campus.",
        tip: "Faz login regular nos iMacs para que as tuas horas sejam registadas no sistema com precisão.",
      },
      {
        step: 3,
        title: "Interpretar o indicador de Pace",
        desc: "Verde = No Prazo; Amarelo = Atenção (recomenda-se aumentar presença no campus); Vermelho = Risco Crítico de desfasamento.",
      },
    ],
    rules: [
      "O cumprimento das metas de presença é indispensável para a manutenção do estatuto de cadete ativo e direito a benefícios do campus.",
      "Se tiveres imprevistos de saúde ou trabalho que impeçam a tua presença física, contacta a coordenação pedagógica com antecedência.",
    ],
    faqs: [
      {
        q: "As horas que estudo em casa contam para o registo semanal?",
        a: "A pedagogia da 42 baseia-se na entreajuda presencial (peer-to-peer). Por isso, as horas oficiais de presença são validadas nos clusters do campus.",
      },
    ],
    quickActionText: "Ver Meu Cursus & Pace",
  },
  {
    id: "peers",
    title: "Colegas & Rede da Comunidade",
    shortTitle: "Colegas",
    subtitle: "Diretório de estudantes para encontrares parceiros de projeto e avaliadores de código.",
    icon: "Users",
    color: "#FF6FB5",
    badge: "Peer-to-Peer",
    route: "/cadet/peers",
    objective:
      "A aprendizagem na 42 assenta na colaboração. O diretório de colegas permite-te procurar outros estudantes por login ou nome, ver em que projeto estão a trabalhar e encontrar parceiros ideais para discussões de arquitetura e peer-evaluations.",
    howItWorks: [
      {
        step: 1,
        title: "Pesquisar um colega",
        desc: "Digita o login ou primeiro nome na barra de pesquisa para aceder ao perfil resumido do estudante.",
      },
      {
        step: 2,
        title: "Ver projetos em comum",
        desc: "Descobre quem já concluiu o projeto em que estás a trabalhar para pedir orientações conceituais (sem partilha de código).",
      },
      {
        step: 3,
        title: "Combinar peer-evaluations",
        desc: "Usa o diretório para encontrar o teu avaliador no campus quando receberes a notificação da Intra 42.",
      },
    ],
    rules: [
      "Respeita a privacidade e o espaço de estudo dos teus colegas: não incomodes cadetes em exames.",
      "Pratica o peer-learning com generosidade e espírito de equipa, característico da cultura 42.",
    ],
    faqs: [
      {
        q: "Posso avaliar o código de um colega sem ser atribuído pela Intra?",
        a: "Podes fazer revisões informais e mentorias de pares, mas a nota oficial depende do sorteio de peer-evaluations da Intra.",
      },
    ],
    quickActionText: "Explorar Colegas",
  },
  {
    id: "notificacoes",
    title: "Notificações & Alertas Web Push",
    shortTitle: "Notificações",
    subtitle: "Ativação de alertas push no telemóvel para estares sempre a par das novidades da cantina e tickets.",
    icon: "Bell",
    color: "#5B21C4",
    badge: "Tempo Real",
    route: "/cadet/definicoes/notificacoes",
    objective:
      "Recebe avisos cruciais em tempo real no teu telemóvel ou computador: anúncio de almoço servido, lembretes de turno na PlayStation, resolução de tickets de Helpdesk e avisos da coordenação pedagógica.",
    howItWorks: [
      {
        step: 1,
        title: "Ativar as Notificações Web Push",
        desc: "Acede a Definições > Notificações e clica em 'Ativar Notificações Push'.",
      },
      {
        step: 2,
        title: "Conceder permissão no navegador",
        desc: "No diálogo do browser (Chrome, Safari ou Edge), clica em 'Permitir' para autorizar os alertas nativos.",
        tip: "No telemóvel, podes instalar a aplicação como PWA (Adicionar ao Ecrã Principal) para melhor experiência push.",
      },
      {
        step: 3,
        title: "Configurar o Horário de Silêncio",
        desc: "Define o teu período de descanso (ex.: 23h00 às 08h00) para que o telemóvel não vibre durante a noite.",
      },
    ],
    rules: [
      "Mantém as notificações ativas para não perderes chamadas urgentes de Bocal ou cancelamento de eventos.",
    ],
    faqs: [
      {
        q: "As notificações funcionam se eu fechar o navegador?",
        a: "Sim! Com a tecnologia Web Push, as mensagens são entregues pelo sistema operativo mesmo que a aba esteja fechada.",
      },
    ],
    quickActionText: "Configurar Notificações",
  },
];
