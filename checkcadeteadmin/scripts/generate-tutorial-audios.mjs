import https from "https";
import fs from "fs";
import path from "path";

const OUTPUT_DIR = path.resolve("./public/audio/tutorials");

if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

function fetchTtsChunk(text, lang = "pt") {
  return new Promise((resolve, reject) => {
    const url =
      "https://translate.google.com/translate_tts?ie=UTF-8&q=" +
      encodeURIComponent(text.trim()) +
      "&tl=" +
      lang +
      "&client=tw-ob";

    https
      .get(url, (res) => {
        if (res.statusCode !== 200) {
          return reject(new Error(`Erro TTS ${res.statusCode} ao converter texto: ${text}`));
        }
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve(Buffer.concat(chunks)));
      })
      .on("error", reject);
  });
}

// Split large texts into chunks under 180 characters for Google TTS API
function splitIntoTtsChunks(paragraphs) {
  const chunks = [];
  for (const p of paragraphs) {
    const sentences = p.split(/(?<=[.?!])\s+/);
    for (const s of sentences) {
      if (s.length <= 160) {
        if (s.trim()) chunks.push(s.trim());
      } else {
        const words = s.split(" ");
        let current = "";
        for (const w of words) {
          if ((current + " " + w).length <= 160) {
            current = current ? current + " " + w : w;
          } else {
            if (current.trim()) chunks.push(current.trim());
            current = w;
          }
        }
        if (current.trim()) chunks.push(current.trim());
      }
    }
  }
  return chunks;
}

export async function generateAudio(filename, scriptParagraphs) {
  const destPath = path.join(OUTPUT_DIR, filename);
  console.log(`\n🎙️ [Gerando Áudio em Português] ${filename}...`);

  const chunks = splitIntoTtsChunks(scriptParagraphs);
  const buffers = [];

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    try {
      const buf = await fetchTtsChunk(chunk, "pt");
      buffers.push(buf);
      // Small pause to be gentle with network
      await new Promise((r) => setTimeout(r, 200));
    } catch (err) {
      console.warn(`Aviso ao gerar chunk ${i + 1}/${chunks.length}:`, err.message);
    }
  }

  const fullAudio = Buffer.concat(buffers);
  fs.writeFileSync(destPath, fullAudio);
  console.log(
    `✅ Áudio salvo com sucesso: ${destPath} (${Math.round(fullAudio.length / 1024)} KB)`,
  );
}

export const TUTORIAL_SCRIPTS = {
  "gestao-eventos.mp3": [
    "Bem-vindo ao módulo de Gestão de Eventos do CheckCadete Admin, o centro operacional para organizar atividades presenciais na 42 Luanda.",
    "Começamos pela Visão Geral com indicadores em tempo real: total de eventos, participantes registados e taxas de presença.",
    "No separador Eventos, temos a listagem completa. Vamos criar um novo evento clicando no botão Novo Evento.",
    "Preenchemos o formulário: introduzimos o nome, como Hackathon 42 Luanda — Inovação e Inteligência Artificial, definimos a descrição e escolhemos o Auditório Principal.",
    "Ao clicar em Guardar Evento, a atividade é criada de imediato e passa a constar da lista de eventos com estado Planeado.",
    "Em seguida, acedemos ao separador Participantes para consultar a lista completa de pessoas inscritas, cadetes e convidados externos.",
    "Podemos filtrar ou pesquisar por nome. Ao clicar em Ver QR num participante, o sistema abre a sua credencial individual personalizada, com o código QR pronto para validação.",
    "Avançamos para o separador Convites. Aqui podemos gerir o envio de convites oficiais. Clicamos em Ver todos os convites para pré-visualizar o PDF timbrado da 42 Luanda, pronto para impressão ou envio por e-mail.",
    "No dia da atividade, o separador Presenças assegura o controlo de entradas e saídas na portaria, com auditoria em tempo real e exportação de relatórios oficiais.",
  ],

  "42ping.mp3": [
    "Bem-vindo ao 42Ping, o centro de recolha e inteligência de feedback de parcerias da 42 Luanda.",
    "Este módulo reúne todas as avaliações submetidas por empresas, comitivas e delegações que visitam o campus.",
    "No canto superior direito, clique em Sincronizar com 42Ping para descarregar de imediato as novas respostas deixadas no portal público.",
    "O painel calcula o Net Promoter Score geral, a classificação da infraestrutura da escola e a avaliação técnica dos cadetes.",
    "Aceda à aba Oportunidades para identificar empresas com intenção de contratar estudantes ou financiar bolsas de mérito.",
    "Com os filtros integrados, pode segmentar por setor de atividade e descarregar o relatório executivo oficial para apresentação à direção.",
  ],

  "refeicoes.mp3": [
    "Bem-vindo ao módulo de Refeições e Gestão da Cantina do CheckCadete Admin.",
    "Este módulo permite planear as ementas diárias e controlar com rigor o serviço de alimentação para todos os cadetes do campus.",
    "Primeiro, vamos registar uma nova refeição clicando no botão Nova Refeição.",
    "Preenchemos os dados: o nome do prato, por exemplo Bacalhau com Natas e Salada Fresca, selecionamos o turno Almoço e definimos a quantidade de setenta e cinco doses.",
    "Ao submeter o formulário, a nova refeição é adicionada de imediato ao menu do dia, visível na tabela com todos os detalhes e contadores atualizados.",
    "Agora clicamos na refeição para abrir a consola operacional de serviço.",
    "Aqui encontramos a lista nominal de estudantes do curso, indicando quem já levantou e quem ainda tem a refeição pendente.",
    "Para iniciar o atendimento, clicamos em Escanear QR Code. A câmara ou leitor ótico fica ativo.",
    "Simulamos agora a leitura da credencial do cadete Eduardo Malungo. A validação é instantânea, surgindo a confirmação verde em menos de quinhentos milissegundos.",
    "O contador de refeições consumidas incrementa de imediato, o estado do estudante passa para Recebido e o sistema impede automaticamente qualquer duplicação.",
    "No final do turno, o operador pode exportar o relatório oficial timbrado para conferência com a equipa de catering.",
  ],

  "playstation.mp3": [
    "Bem-vindo ao módulo PlayStation e Gestão do Espaço de Lazer.",
    "O espaço de lazer foi criado para fomentar o convívio saudável da comunidade 42 fora dos períodos letivos e de avaliação.",
    "O ecrã principal mostra o estado de cada consola PS5 em tempo real: disponível ou em jogo, com a contagem decrescente do tempo restante.",
    "Apenas cadetes com presença válida no dia e sem sanções ativas podem efetuar reservas ou levantar comandos.",
    "O staff pode agendar turnos de 45 minutos, gerir a fila de espera e registar a devolução do equipamento.",
    "Em caso de incumprimento do regulamento ou atrasos na entrega, utilize a aba de Incidentes para aplicar medidas disciplinares proporcionais com total transparência.",
  ],

  "painel.mp3": [
    "Bem-vindo ao Painel Geral do CheckCadete Admin, o posto de comando central da 42 Luanda.",
    "Esta visão consolidada oferece uma radiografia instantânea de tudo o que se passa na escola em tempo real.",
    "Os cartões KPI do topo revelam a lotação atual de cadetes no campus, o fluxo da cantina, consolas em funcionamento e eventos ativos.",
    "Acompanhe o painel de atividade recente para auditar entradas, saídas e notificações emitidas pelos diversos módulos.",
    "Pode utilizar os atalhos de acesso rápido para navegar diretamente para os setores com maior prioridade de atendimento.",
  ],

  "pace.mp3": [
    "Bem-vindo ao módulo PACE, o sistema de monitorização do ritmo de aprendizagem dos estudantes da 42 Luanda.",
    "O PACE acompanha a velocidade de entrega dos projetos ao longo dos círculos pedagógicos do currículo.",
    "A métrica central é o Black Hole, que quantifica os dias restantes de cada cadete antes do prazo limite de absorção.",
    "O quadro divide os cadetes em três faixas de acompanhamento: Verde para ritmo saudável, Amarelo para atenção e Vermelho para risco iminente.",
    "A equipa pedagógica e os tutores podem filtrar os estudantes em risco crítico para agendar sessões de mentoria e apoio entre pares antes de situações de abandono.",
  ],

  "bloqueados.mp3": [
    "Bem-vindo ao módulo de Bloqueados e Gestão de Sanções Disciplinares.",
    "Aqui são registadas e acompanhadas todas as restrições de acesso aplicadas a estudantes por motivos pedagógicos ou comportamentais.",
    "Cada medida especifica de forma clara o serviço condicionado: cantina, espaço de lazer ou entrada nas instalações.",
    "O registo inclui a data de início, o operador responsável e a justificação formal baseada no regulamento interno.",
    "Quando o período de sanção é cumprido, o administrador pode proceder ao levantamento do bloqueio com auditoria automática no histórico do sistema.",
  ],

  "relatorios.mp3": [
    "Bem-vindo ao centro de Relatórios e Auditoria Oficial do CheckCadete.",
    "Este módulo reúne os motores de consolidação documental para prestação de contas, auditoria interna e partilha com patrocinadores.",
    "Escolha a categoria do documento pretendido: contagem de refeições da cantina, listas de presenças em eventos ou assiduidade de cadetes.",
    "Defina os filtros de datas para delimitar com exatidão o período de faturação ou evento.",
    "Descarregue os ficheiros em formato PDF timbrado com assinatura digital e código de integridade, ou exporte folhas de cálculo em CSV para processamento contabilístico.",
  ],

  "analises.mp3": [
    "Bem-vindo ao módulo de Análises e Inteligência Operacional.",
    "Aqui os dados históricos do campus são processados para identificar padrões de comportamento e otimizar recursos escolares.",
    "Consulte gráficos interativos de afluência de cadetes ao longo da semana e os picos de horário de maior intensidade nos clusters e no refeitório.",
    "Os modelos preditivos ajudam a estimar a quantidade necessária de refeições para os dias seguintes, combatendo o desperdício alimentar.",
    "Gere resumos analíticos automáticos para suporte às decisões estratégicas da direção da 42 Luanda.",
  ],

  "cursos.mp3": [
    "Bem-vindo ao módulo de Cursos e Gestão Curricular da 42 Luanda.",
    "Esta área organiza os estudantes por turmas da Piscina e círculos do Common Core.",
    "Acompanhe o estado de cada cadete, projetos submetidos com sucesso e notas de avaliação de pares.",
    "Pode gerar e imprimir folhas completas de credenciais em formato A4 com QR Codes individuais prontos para corte e plastificação.",
  ],

  "eventos-intra.mp3": [
    "Bem-vindo ao módulo de Eventos Intra e Sincronização 42 Network.",
    "Este módulo mantém uma ponte direta e automatizada com o portal oficial da rede internacional da 42.",
    "Consulte conferências, workshops e apresentações agendadas no calendário oficial do campus.",
    "Faça a gestão da lista de inscritos e confirme a presença dos estudantes na sala para sincronização imediata na Intra.",
  ],
};

if (process.argv[1]?.endsWith("generate-tutorial-audios.mjs")) {
  (async () => {
    console.log(
      "🚀 Iniciando geração de ficheiros de áudio em Português para todos os tutoriais...",
    );
    for (const [file, script] of Object.entries(TUTORIAL_SCRIPTS)) {
      await generateAudio(file, script);
    }
    console.log("\n🎉 Todos os ficheiros de áudio em Português foram gerados com sucesso!");
  })().catch(console.error);
}
