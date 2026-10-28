import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const BASE_URL = "http://localhost:3002";
const OUTPUT_DIR = path.resolve("./public/videos/tutorials");

if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

async function injectGuideOverlay(page) {
  try {
    await page.addStyleTag({
      content: `
        #playwright-mouse-pointer {
          position: fixed;
          top: 0; left: 0;
          width: 24px; height: 24px;
          border: 2px solid #00E599;
          background: rgba(0, 229, 153, 0.45);
          border-radius: 50%;
          pointer-events: none;
          z-index: 9999999;
          box-shadow: 0 0 18px #00E599;
          transform: translate(-50%, -50%);
          transition: width 0.15s cubic-bezier(0.16, 1, 0.3, 1), height 0.15s, background-color 0.15s, border-color 0.15s;
        }
        #playwright-mouse-pointer.clicking {
          width: 36px; height: 36px;
          background: rgba(20, 232, 196, 0.85);
          border-color: #14E8C4;
          box-shadow: 0 0 26px #14E8C4;
        }
        #tutorial-video-banner {
          position: fixed;
          bottom: 28px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(11, 5, 26, 0.94);
          border: 1px solid rgba(20, 232, 196, 0.65);
          color: #F8FAFC;
          padding: 12px 28px;
          border-radius: 9999px;
          font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          font-size: 13.5px;
          font-weight: 600;
          letter-spacing: 0.02em;
          z-index: 9999998;
          box-shadow: 0 14px 40px rgba(0, 0, 0, 0.85), 0 0 22px rgba(20, 232, 196, 0.25);
          backdrop-filter: blur(16px);
          display: flex;
          align-items: center;
          gap: 12px;
          transition: all 0.35s cubic-bezier(0.16, 1, 0.3, 1);
          pointer-events: none;
        }
        .tutorial-highlight-ring {
          outline: 3px solid #14E8C4 !important;
          outline-offset: 4px !important;
          box-shadow: 0 0 28px rgba(20, 232, 196, 0.7) !important;
          transition: outline 0.3s ease, box-shadow 0.3s ease !important;
        }
      `,
    });

    await page.evaluate(() => {
      let pointer = document.getElementById("playwright-mouse-pointer");
      if (!pointer) {
        pointer = document.createElement("div");
        pointer.id = "playwright-mouse-pointer";
        document.body.appendChild(pointer);

        window.addEventListener("mousemove", (e) => {
          pointer.style.left = e.clientX + "px";
          pointer.style.top = e.clientY + "px";
        });

        window.addEventListener("mousedown", () => pointer.classList.add("clicking"));
        window.addEventListener("mouseup", () => pointer.classList.remove("clicking"));
      }
    });
  } catch (err) {
    console.warn("Aviso ao injetar overlay:", err.message);
  }
}

async function setCaption(page, text) {
  try {
    await page.evaluate((captionText) => {
      let banner = document.getElementById("tutorial-video-banner");
      if (!banner) {
        banner = document.createElement("div");
        banner.id = "tutorial-video-banner";
        document.body.appendChild(banner);
      }
      banner.innerHTML = `<span style="display:inline-block; width:9px; height:9px; border-radius:50%; background:#00E599; box-shadow:0 0 12px #00E599;"></span> <span>${captionText}</span>`;
    }, text);
  } catch {}
}

async function highlightElement(page, selector) {
  try {
    await page.evaluate((sel) => {
      document
        .querySelectorAll(".tutorial-highlight-ring")
        .forEach((el) => el.classList.remove("tutorial-highlight-ring"));
      const target = document.querySelector(sel);
      if (target) {
        target.classList.add("tutorial-highlight-ring");
      }
    }, selector);
  } catch {}
}

async function moveMouseSmooth(page, targetX, targetY, steps = 24) {
  try {
    await page.mouse.move(targetX, targetY, { steps });
  } catch {}
}

export async function recordTutorial(modulePath, outputFilename, scriptSteps) {
  console.log(`\n🎬 [Recording Completa] Gravando ${outputFilename} (${modulePath})...`);
  const tempDir = path.resolve(
    `./public/videos/temp_${Date.now()}_${Math.random().toString(36).substring(7)}`,
  );
  fs.mkdirSync(tempDir, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: {
      dir: tempDir,
      size: { width: 1280, height: 720 },
    },
  });

  await context.addCookies([
    {
      name: "mock_admin",
      value: "true",
      domain: "localhost",
      path: "/",
    },
  ]);

  const page = await context.newPage();
  try {
    await page.goto(`${BASE_URL}${modulePath}`, { waitUntil: "domcontentloaded", timeout: 35000 });
  } catch {
    console.warn(`Timeout ao carregar ${modulePath}, continuando gravação.`);
  }

  await page.waitForTimeout(1500);
  await injectGuideOverlay(page);

  await page.mouse.move(300, 180);
  await page.waitForTimeout(400);

  for (const step of scriptSteps) {
    if (step.caption) {
      await setCaption(page, step.caption);
    }
    if (step.highlight) {
      await highlightElement(page, step.highlight);
    }

    if (step.action === "wait") {
      await page.waitForTimeout(step.duration || 1000);
    } else if (step.action === "move") {
      await moveMouseSmooth(page, step.x, step.y, step.steps || 24);
      await page.waitForTimeout(step.pause || 400);
    } else if (step.action === "click") {
      await moveMouseSmooth(page, step.x, step.y, 20);
      await page.waitForTimeout(180);
      await page.mouse.down();
      await page.waitForTimeout(180);
      await page.mouse.up();
      await page.waitForTimeout(step.pause || 800);
    } else if (step.action === "clickSelector") {
      try {
        await page.waitForSelector(step.selector, { timeout: 3500 }).catch(() => {});
        const el = await page.$(step.selector);
        if (el) {
          const box = await el.boundingBox();
          if (box) {
            const targetX = box.x + box.width / 2;
            const targetY = box.y + box.height / 2;
            await moveMouseSmooth(page, targetX, targetY, 20);
            await page.waitForTimeout(180);
            await page.mouse.down();
            await page.waitForTimeout(180);
            await page.mouse.up();
            await page.waitForTimeout(step.pause || 800);
          } else {
            await el.click().catch(() => {});
            await page.waitForTimeout(step.pause || 800);
          }
        }
      } catch (err) {
        console.warn(`Aviso no seletor ${step.selector}:`, err.message);
      }
    } else if (step.action === "pressKey") {
      try {
        await page.keyboard.press(step.key);
        await page.waitForTimeout(step.pause || 600);
      } catch (err) {
        console.warn(`Aviso no pressKey ${step.key}:`, err.message);
      }
    } else if (step.action === "typeText") {
      try {
        await page.waitForSelector(step.selector, { timeout: 3500 }).catch(() => {});
        const el = await page.$(step.selector);
        if (el) {
          const box = await el.boundingBox();
          if (box) {
            await moveMouseSmooth(page, box.x + box.width / 2, box.y + box.height / 2, 18);
            await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
          } else {
            await el.click().catch(() => {});
          }
          await page.waitForTimeout(150);
          await el.fill("");
          await el.type(step.text, { delay: step.typeDelay || 35 });
          await page.waitForTimeout(step.pause || 600);
        }
      } catch (err) {
        console.warn(`Aviso no typeText ${step.selector}:`, err.message);
      }
    } else if (step.action === "simulateScan") {
      try {
        await page.evaluate((val) => {
          if (window.__simulateQrScan) {
            window.__simulateQrScan(val);
          }
        }, step.value);
        await page.waitForTimeout(step.pause || 2500);
      } catch (err) {
        console.warn(`Aviso no simulateScan:`, err.message);
      }
    } else if (step.action === "scroll") {
      try {
        await page.evaluate(
          (deltaY) => window.scrollBy({ top: deltaY, behavior: "smooth" }),
          step.deltaY,
        );
        await page.waitForTimeout(step.pause || 1200);
      } catch {}
    } else if (step.action === "navigate") {
      try {
        await page.goto(`${BASE_URL}${step.url}`, {
          waitUntil: "domcontentloaded",
          timeout: 25000,
        });
        await page.waitForTimeout(1200);
        await injectGuideOverlay(page);
        await page.waitForTimeout(step.pause || 800);
      } catch (err) {
        console.warn(`Aviso ao navegar para ${step.url}:`, err.message);
      }
    }
  }

  await page.waitForTimeout(1500);
  await page.close();
  await context.close();
  await browser.close();

  const files = fs.readdirSync(tempDir);
  const videoFile = files.find((f) => f.endsWith(".webm"));
  if (videoFile) {
    const finalDest = path.join(OUTPUT_DIR, outputFilename);
    fs.renameSync(path.join(tempDir, videoFile), finalDest);
    console.log(`✅ [Vídeo Completo Salvo] ${finalDest}`);
  }
  fs.rmSync(tempDir, { recursive: true, force: true });
}

export const DETAILED_MODULE_SCRIPTS = [
  {
    // ~134 seconds duration to match gestao-eventos.mp3
    route: "/backoffice/gestao-eventos",
    file: "gestao-eventos.webm",
    steps: [
      {
        caption: "Gestão de Eventos: Centro de Coordenação Operacional da 42 Luanda",
        action: "move",
        x: 400,
        y: 130,
        steps: 22,
        pause: 3500,
      },
      {
        caption: "Indicadores em Tempo Real: Total de Eventos, Participantes e Taxa de Presença",
        action: "move",
        x: 300,
        y: 220,
        steps: 22,
        pause: 4000,
      },
      {
        caption: "Monitorização de Capacidade, Lotação e Presenças Confirmadas",
        action: "move",
        x: 550,
        y: 220,
        steps: 22,
        pause: 4500,
      },
      {
        caption: "Navegação Geral: Alternar para a Lista Completa de Atividades",
        action: "clickSelector",
        selector: "button:has-text('Eventos Geridos'), button:has-text('Eventos')",
        pause: 3500,
      },
      {
        caption: "Tabela de Atividades: Workshops, Hackathons, Visitas e Palestras",
        action: "scroll",
        deltaY: 220,
        pause: 3500,
      },
      {
        caption: "Criar Novo Evento: Maratona de Inovação Técnica na 42 Luanda",
        action: "clickSelector",
        selector: "button:has-text('Novo Evento')",
        pause: 3500,
      },
      {
        caption: "Preenchimento do Nome da Atividade",
        action: "typeText",
        selector: "div:has(> label:has-text('Nome')) input, input[placeholder*='nome' i], input",
        text: "Hackathon 42 Luanda — Inovação & Web3",
        pause: 2500,
      },
      {
        caption: "Definição do Programa, Regulamento e Mentoria Técnica",
        action: "typeText",
        selector: "textarea",
        text: "Maratona intensiva de 48 horas de desenvolvimento com desafios práticos e prémios.",
        pause: 2500,
      },
      {
        caption: "Guardar Evento e Inicializar Gestão de Participantes",
        action: "clickSelector",
        selector: "button:has-text('Guardar Evento')",
        pause: 4000,
      },
      {
        caption: "Evento Criado com Sucesso! Painel Dedicado Inicializado",
        action: "move",
        x: 500,
        y: 280,
        steps: 20,
        pause: 3500,
      },
      {
        caption: "Aceder ao Separador 'Participantes' para Gestão de Credenciais",
        action: "clickSelector",
        selector: "button:has-text('Participantes')",
        pause: 4000,
      },
      {
        caption: "Lista Nominal de Participantes, Cadetes e Convidados Externos",
        action: "scroll",
        deltaY: 260,
        pause: 4000,
      },
      {
        caption: "Filtragem e Auditoria de Categorias de Participação",
        action: "move",
        x: 450,
        y: 380,
        steps: 22,
        pause: 3500,
      },
      {
        caption: "Visualizar Credencial Oficial com QR Code Integrado",
        action: "clickSelector",
        selector: "button:has-text('Ver QR')",
        pause: 4500,
      },
      {
        caption: "Credencial Individual pronta para emissão móvel ou impressão",
        action: "move",
        x: 640,
        y: 360,
        steps: 20,
        pause: 4000,
      },
      {
        caption: "Fechar Credencial Individual",
        action: "pressKey",
        key: "Escape",
        pause: 2500,
      },
      {
        caption: "Aceder ao Separador 'Convites' para Envio em Lote",
        action: "clickSelector",
        selector: "button:has-text('Convites')",
        pause: 4000,
      },
      {
        caption: "Emissão de Convites Oficiais com QR Code Exclusivo",
        action: "move",
        x: 500,
        y: 320,
        steps: 20,
        pause: 3500,
      },
      {
        caption: "Pré-visualizar Documento Oficial em PDF para Envio",
        action: "clickSelector",
        selector: "button:has-text('Ver todos os convites')",
        pause: 5000,
      },
      {
        caption: "Visualização do PDF Timbrado 42 Luanda com QR Codes dos Convidados",
        action: "move",
        x: 640,
        y: 400,
        steps: 22,
        pause: 5000,
      },
      {
        caption: "Pronto para Descarregar ou Enviar por E-mail Institucional",
        action: "move",
        x: 750,
        y: 650,
        steps: 20,
        pause: 3500,
      },
      {
        caption: "Fechar Pré-visualização de Convites",
        action: "clickSelector",
        selector: "button:has-text('Fechar')",
        pause: 2500,
      },
      {
        caption: "Aceder ao Separador 'Presenças' para Operação da Portaria",
        action: "clickSelector",
        selector: "button:has-text('Presenças'), button:has-text('Presença')",
        pause: 4000,
      },
      {
        caption: "Controlo de Entradas e Saídas com Leitura Instantânea de QR Code",
        action: "scroll",
        deltaY: 280,
        pause: 4500,
      },
      {
        caption: "Validação em Tempo Real: Status 'Presente' e Auditoria de Horários",
        action: "move",
        x: 520,
        y: 420,
        steps: 22,
        pause: 4500,
      },
      {
        caption: "Regressar ao Topo do Painel de Eventos",
        action: "scroll",
        deltaY: -500,
        pause: 2500,
      },
      {
        caption: "Retornar à Visão Geral",
        action: "clickSelector",
        selector: "button:has-text('Voltar à lista'), button:has-text('Visão Geral')",
        pause: 3500,
      },
      {
        caption: "Gestão Operacional de Eventos Concluída com Total Sucesso",
        action: "move",
        x: 400,
        y: 150,
        steps: 20,
        pause: 4000,
      },
    ],
  },
  {
    // ~125 seconds duration to match refeicoes.mp3
    route: "/backoffice/refeicoes",
    file: "refeicoes.webm",
    steps: [
      {
        caption: "Refeições & Cantina: Controlo do Serviço de Alimentação da 42 Luanda",
        action: "move",
        x: 400,
        y: 120,
        steps: 22,
        pause: 3500,
      },
      {
        caption: "Selecção do Turno: Almoço ou Jantar e Auditoria da Data",
        action: "clickSelector",
        selector: "button:has-text('Almoço')",
        pause: 3500,
      },
      {
        caption: "Contadores de Serviço em Tempo Real: Doses Autorizadas vs Consumidas",
        action: "move",
        x: 380,
        y: 280,
        steps: 22,
        pause: 4000,
      },
      {
        caption: "Registar Nova Refeição para o Serviço de Hoje",
        action: "clickSelector",
        selector: "button:has-text('Nova Refeição')",
        pause: 3500,
      },
      {
        caption: "Preenchimento do Nome da Refeição",
        action: "typeText",
        selector:
          "input[placeholder*='Frango' i], div:has(> label:has-text('Nome')) input, input[name='name']",
        text: "Bacalhau com Natas & Salada Fresca",
        pause: 2500,
      },
      {
        caption: "Definição do Limite de 75 Doses Autorizadas",
        action: "typeText",
        selector: "input[placeholder*='120' i], input[type='number']",
        text: "75",
        pause: 2500,
      },
      {
        caption: "Confirmar e Registar Refeição no Sistema da Cantina",
        action: "clickSelector",
        selector: "button[type='submit'][form='meal-form'], button:has-text('Criar Refeição')",
        pause: 4000,
      },
      {
        caption: "Refeição Criada com Sucesso: Adicionada à Ementa do Dia!",
        action: "move",
        x: 500,
        y: 330,
        steps: 20,
        pause: 4000,
      },
      {
        caption: "Tabela Atualizada: Bacalhau com Natas com 75 Doses Disponíveis",
        action: "scroll",
        deltaY: 180,
        pause: 3500,
      },
      {
        caption: "Aceder ao Ecrã Operacional de Atendimento do Turno",
        action: "clickSelector",
        selector:
          "a[href*='/backoffice/refeicoes/']:has-text('Ver'), tr:has-text('Bacalhau com Natas') button:has-text('Ver'), tr:has-text('Arroz de Marisco') button:has-text('Ver')",
        pause: 4500,
      },
      {
        caption: "Consola de Atendimento: Lista Nominal de Estudantes Autorizados",
        action: "scroll",
        deltaY: 240,
        pause: 4000,
      },
      {
        caption: "Fila de Espera em Tempo Real: Badges 'Por levantar' e 'Recebido'",
        action: "move",
        x: 500,
        y: 360,
        steps: 22,
        pause: 4000,
      },
      {
        caption: "Ativar Scanner Ótico para Leitura da Credencial do Cadete",
        action: "clickSelector",
        selector: "button:has-text('Escanear QR Code')",
        pause: 3500,
      },
      {
        caption: "Aguardando Leitura da Credencial Digital (<500ms)...",
        action: "move",
        x: 640,
        y: 360,
        steps: 20,
        pause: 3000,
      },
      {
        caption: "QR Code Lido Instantaneamente: Validação de Eduardo Malungo!",
        action: "simulateScan",
        value:
          "cc42user1001#emalungo#Eduardo Malungo#21#68#https://cdn.intra.42.fr/users/emalungo.jpg",
        pause: 5000,
      },
      {
        caption: "Cartão Verde de Confirmação: Refeição 1/1 Creditada com Sucesso",
        action: "move",
        x: 640,
        y: 340,
        steps: 18,
        pause: 4000,
      },
      {
        caption: "Proteção Anti-Duplicação Ativa: Impede Segundo Levantamento no Turno",
        action: "move",
        x: 640,
        y: 420,
        steps: 20,
        pause: 3500,
      },
      {
        caption: "Continuar Atendimento e Regressar à Consola",
        action: "clickSelector",
        selector: "button:has-text('Continuar a escanear'), button:has-text('Fechar')",
        pause: 3000,
      },
      {
        caption: "Lista de Alunos Atualizada em Tempo Real com Status 'Recebido'",
        action: "scroll",
        deltaY: 260,
        pause: 4500,
      },
      {
        caption: "Auditoria Completa com Hora Exata do Levantamento",
        action: "move",
        x: 600,
        y: 400,
        steps: 22,
        pause: 4000,
      },
      {
        caption: "Regressar ao Topo do Serviço da Refeição",
        action: "scroll",
        deltaY: -500,
        pause: 3000,
      },
      {
        caption: "Exportar Recibo Timbrado Oficial para a Equipa de Catering",
        action: "move",
        x: 880,
        y: 130,
        steps: 20,
        pause: 4000,
      },
      {
        caption: "Operação da Cantina e Refeições Finalizada com Eficiência e Rigor",
        action: "move",
        x: 500,
        y: 180,
        steps: 20,
        pause: 4000,
      },
    ],
  },
  {
    // ~71 seconds duration to match 42ping.mp3
    route: "/backoffice/42ping",
    file: "42ping.webm",
    steps: [
      {
        caption: "42Ping: Inteligência de Feedback de Parcerias e Empresas",
        action: "move",
        x: 400,
        y: 120,
        steps: 22,
        pause: 3500,
      },
      {
        caption: "Sincronizar com 42Ping para recolher novas avaliações em tempo real",
        action: "clickSelector",
        selector: "button:has-text('Sincronizar com 42Ping')",
        pause: 4500,
      },
      {
        caption: "Métricas Globais: Net Promoter Score (NPS) e Satisfação Geral",
        action: "move",
        x: 380,
        y: 310,
        steps: 22,
        pause: 5000,
      },
      {
        caption: "Classificação da infraestrutura, laboratórios e cadetes",
        action: "move",
        x: 680,
        y: 310,
        steps: 22,
        pause: 5000,
      },
      {
        caption: "Aceder a 'Feedback de Visitas' com comentários executivos",
        action: "clickSelector",
        selector: "button:has-text('Feedback de Visitas')",
        pause: 4500,
      },
      {
        caption: "Respostas detalhadas de comitivas: Sonangol, Unitel, BAI",
        action: "scroll",
        deltaY: 300,
        pause: 6000,
      },
      {
        caption: "Identificação de Oportunidades: Vagas de estágio e patrocínios",
        action: "move",
        x: 500,
        y: 380,
        steps: 22,
        pause: 6000,
      },
      {
        caption: "Filtragem por setor (Banca, Telecomunicações, Energia)",
        action: "scroll",
        deltaY: -300,
        pause: 4500,
      },
      {
        caption: "Exportação do Relatório Executivo em PDF para a Direção",
        action: "move",
        x: 860,
        y: 220,
        steps: 20,
        pause: 5000,
      },
      {
        caption: "Inteligência de parcerias concluída com sucesso",
        action: "move",
        x: 400,
        y: 140,
        steps: 20,
        pause: 4500,
      },
    ],
  },
  {
    // ~68 seconds duration to match playstation.mp3
    route: "/backoffice/playstation",
    file: "playstation.webm",
    steps: [
      {
        caption: "PlayStation & Espaço de Lazer: Convivência Comunitária",
        action: "move",
        x: 400,
        y: 120,
        steps: 22,
        pause: 3500,
      },
      {
        caption: "Estado das Consolas PS5 em Tempo Real (Disponível / Em Jogo)",
        action: "move",
        x: 480,
        y: 240,
        steps: 22,
        pause: 4500,
      },
      {
        caption: "Temporizador de sessão: contagem decrescente do tempo de jogo",
        action: "move",
        x: 750,
        y: 240,
        steps: 22,
        pause: 5000,
      },
      {
        caption: "Apenas cadetes com presença válida e sem sanções podem jogar",
        action: "scroll",
        deltaY: 280,
        pause: 5500,
      },
      {
        caption: "Gestão da Fila de Espera e atribuição de comandos de jogo",
        action: "move",
        x: 480,
        y: 380,
        steps: 22,
        pause: 5500,
      },
      {
        caption: "Aceder ao separador de Incidentes e Medidas Disciplinares",
        action: "clickSelector",
        selector: "button:has-text('Incidentes')",
        pause: 5000,
      },
      {
        caption: "Registo formal de mau uso, ruído ou atrasos na entrega",
        action: "scroll",
        deltaY: 260,
        pause: 5500,
      },
      {
        caption: "Aplicação de medidas educativas com histórico auditável",
        action: "scroll",
        deltaY: -540,
        pause: 4500,
      },
      {
        caption: "Gestão de lazer concluída com sucesso",
        action: "move",
        x: 400,
        y: 140,
        steps: 20,
        pause: 4500,
      },
    ],
  },
  {
    // ~60 seconds duration to match pace.mp3
    route: "/backoffice/pace",
    file: "pace.webm",
    steps: [
      {
        caption: "PACE: Acompanhamento da Velocidade Pedagógica na 42",
        action: "move",
        x: 400,
        y: 120,
        steps: 22,
        pause: 3500,
      },
      {
        caption: "Métrica Central: Dias restantes para absorção no Black Hole",
        action: "move",
        x: 480,
        y: 230,
        steps: 22,
        pause: 4500,
      },
      {
        caption: "Classificação em Zonas: Verde (Seguro), Amarelo e Vermelho (Risco)",
        action: "scroll",
        deltaY: 280,
        pause: 5000,
      },
      {
        caption: "Tabela de Regras Ativas: Common Core e Piscinas Curriculares",
        action: "move",
        x: 520,
        y: 360,
        steps: 22,
        pause: 5500,
      },
      {
        caption: "Filtros rápidos por turma da Piscina ou círculo curricular",
        action: "move",
        x: 750,
        y: 260,
        steps: 22,
        pause: 5000,
      },
      {
        caption: "Identificação de estudantes prioritários para mentoria pedagógica",
        action: "scroll",
        deltaY: 300,
        pause: 5500,
      },
      {
        caption: "Agendamento de apoio pedagógico e prevenção de abandono",
        action: "scroll",
        deltaY: -580,
        pause: 4500,
      },
      {
        caption: "Relatório de monitorização concluído",
        action: "move",
        x: 400,
        y: 140,
        steps: 20,
        pause: 4000,
      },
    ],
  },
  {
    // ~58 seconds duration to match relatorios.mp3
    route: "/backoffice/relatorios",
    file: "relatorios.webm",
    steps: [
      {
        caption: "Relatórios Oficiais & Auditoria Operacional do Campus",
        action: "move",
        x: 400,
        y: 120,
        steps: 22,
        pause: 3500,
      },
      {
        caption: "Seleção do Domínio: Refeições da cantina, eventos ou cadetes",
        action: "move",
        x: 480,
        y: 230,
        steps: 22,
        pause: 4500,
      },
      {
        caption: "Definição do Intervalo Temporal: Diário, semanal ou mensal",
        action: "move",
        x: 740,
        y: 230,
        steps: 22,
        pause: 4500,
      },
      {
        caption: "Exportação em PDF Timbrado com assinatura digital e código hash",
        action: "scroll",
        deltaY: 280,
        pause: 5000,
      },
      {
        caption: "Descarregar folhas de cálculo em CSV para faturação e contabilidade",
        action: "move",
        x: 500,
        y: 360,
        steps: 22,
        pause: 5000,
      },
      {
        caption: "Garantia de conformidade com parceiros e auditorias externas",
        action: "scroll",
        deltaY: -280,
        pause: 4500,
      },
      {
        caption: "Relatório consolidado pronto para emissão",
        action: "move",
        x: 400,
        y: 140,
        steps: 20,
        pause: 4000,
      },
    ],
  },
  {
    // ~56 seconds duration to match painel.mp3
    route: "/backoffice",
    file: "painel.webm",
    steps: [
      {
        caption: "Painel Geral: Centro de Comando em Tempo Real da 42 Luanda",
        action: "move",
        x: 400,
        y: 120,
        steps: 22,
        pause: 3500,
      },
      {
        caption: "Cartões KPI: Cadetes no campus, cantina e eventos do dia",
        action: "move",
        x: 480,
        y: 230,
        steps: 22,
        pause: 4500,
      },
      {
        caption: "Monitorização de densidade e lotação dos clusters",
        action: "move",
        x: 780,
        y: 230,
        steps: 22,
        pause: 4500,
      },
      {
        caption: "Feed de Atividade Recente: Entradas, saídas e alertas do sistema",
        action: "scroll",
        deltaY: 300,
        pause: 5000,
      },
      {
        caption: "Atalhos de Acesso Rápido para os módulos operacionais",
        action: "move",
        x: 220,
        y: 350,
        steps: 22,
        pause: 5000,
      },
      {
        caption: "Acompanhamento geral concluído com sucesso",
        action: "scroll",
        deltaY: -300,
        pause: 4000,
      },
    ],
  },
  {
    // ~54 seconds duration to match bloqueados.mp3
    route: "/backoffice/bloqueados",
    file: "bloqueados.webm",
    steps: [
      {
        caption: "Bloqueados & Sanções: Gestão de Restrições Disciplinares",
        action: "move",
        x: 400,
        y: 120,
        steps: 22,
        pause: 3500,
      },
      {
        caption: "Tabela de Impedimentos: Cantina, consolas e acesso às instalações",
        action: "move",
        x: 480,
        y: 230,
        steps: 22,
        pause: 4500,
      },
      {
        caption: "Motivo Regulamentar, Operador Responsável e Data de Validade",
        action: "scroll",
        deltaY: 280,
        pause: 5000,
      },
      {
        caption: "Botão de Desbloqueio com registo automático de auditoria",
        action: "move",
        x: 800,
        y: 360,
        steps: 22,
        pause: 5000,
      },
      {
        caption: "Total transparência e conformidade com o regulamento interno",
        action: "scroll",
        deltaY: -280,
        pause: 4000,
      },
    ],
  },
  // {
  //   // ~52 seconds duration to match analises.mp3
  //   route: "/backoffice/analises",
  //   file: "analises.webm",
  //   steps: [
  //     {
  //       caption: "Análises & Métricas: Padrões de Frequência e Inteligência",
  //       action: "move",
  //       x: 400,
  //       y: 120,
  //       steps: 22,
  //       pause: 3500,
  //     },
  //     {
  //       caption: "Gráficos de assiduidade por dia da semana e picos de horário",
  //       action: "move",
  //       x: 520,
  //       y: 260,
  //       steps: 22,
  //       pause: 4500,
  //     },
  //     {
  //       caption: "Projeções preditivas para dimensionamento de refeições na cantina",
  //       action: "scroll",
  //       deltaY: 300,
  //       pause: 5000,
  //     },
  //     {
  //       caption: "Resumo executivo automático com taxa de engajamento de 84%",
  //       action: "move",
  //       x: 500,
  //       y: 380,
  //       steps: 22,
  //       pause: 5000,
  //     },
  //     {
  //       caption: "Otimização de recursos escolares concluída",
  //       action: "scroll",
  //       deltaY: -300,
  //       pause: 4000,
  //     },
  //   ],
  // },
  {
    // ~38 seconds duration to match eventos-intra.mp3
    route: "/backoffice/eventos",
    file: "eventos-intra.webm",
    steps: [
      {
        caption: "Eventos Intra: Sincronização Oficial com a 42 Network",
        action: "move",
        x: 400,
        y: 120,
        steps: 22,
        pause: 3500,
      },
      {
        caption: "Palestras, workshops e conferências do calendário internacional",
        action: "move",
        x: 500,
        y: 250,
        steps: 22,
        pause: 4500,
      },
      {
        caption: "Listagem de inscritos e confirmação de presenças nas salas",
        action: "scroll",
        deltaY: 280,
        pause: 5000,
      },
      {
        caption: "Atualização bidirecional em tempo real com a Intra 42",
        action: "scroll",
        deltaY: -280,
        pause: 4000,
      },
    ],
  },
  {
    // ~37 seconds duration to match cursos.mp3
    route: "/backoffice/cursos",
    file: "cursos.webm",
    steps: [
      {
        caption: "Cursos & Currículo: Turmas da Piscina e Common Core",
        action: "move",
        x: 400,
        y: 120,
        steps: 22,
        pause: 3500,
      },
      {
        caption: "Progresso individual por círculos, projetos e notas de avaliação",
        action: "move",
        x: 520,
        y: 260,
        steps: 22,
        pause: 4500,
      },
      {
        caption: "Emissão de QR Codes e credenciais em lote (folhas A4 prontas)",
        action: "scroll",
        deltaY: 280,
        pause: 5000,
      },
      {
        caption: "Gestão pedagógica concluída com sucesso",
        action: "scroll",
        deltaY: -280,
        pause: 4000,
      },
    ],
  },
];

async function warmUpRoutes() {
  console.log("🔥 Pré-aquecendo rotas no Next.js...");
  const routes = [
    "/backoffice/gestao-eventos",
    "/backoffice/refeicoes",
    "/backoffice/refeicoes/m1",
    "/backoffice/42ping",
    "/backoffice/playstation",
    "/backoffice/pace",
    "/backoffice/relatorios",
    "/backoffice",
    "/backoffice/bloqueados",
    // "/backoffice/analises",
    "/backoffice/eventos",
    "/backoffice/cursos",
  ];
  for (const r of routes) {
    try {
      await fetch(`${BASE_URL}${r}`, {
        headers: { Cookie: "mock_admin=true" },
      });
    } catch {}
  }
  console.log("✅ Rotas pré-aquecidas com sucesso!");
}

if (process.argv[1]?.endsWith("record-tutorials.mjs")) {
  (async () => {
    await warmUpRoutes();
    const targetFilter = process.argv[2];
    const scriptsToRun = targetFilter
      ? DETAILED_MODULE_SCRIPTS.filter(
          (m) => m.file.includes(targetFilter) || m.route.includes(targetFilter),
        )
      : DETAILED_MODULE_SCRIPTS;

    console.log(
      `🚀 Gravando ${scriptsToRun.length} vídeos completos sincronizados com as locuções em Português...`,
    );
    for (const mod of scriptsToRun) {
      try {
        await recordTutorial(mod.route, mod.file, mod.steps);
      } catch (err) {
        console.error(`Erro ao gravar ${mod.file}:`, err.message);
      }
    }
    console.log("🎉 Todas as gravações completas foram salvas em public/videos/tutorials/!");
  })().catch(console.error);
}
