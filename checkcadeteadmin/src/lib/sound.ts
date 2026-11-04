"use client";

/**
 * Sinais sonoros curtos para o scanner de QR Code. Quem está a ler credenciais
 * olha para a câmara e para o cadete, não para o ecrã — o som é o retorno que
 * diz se pode deixar avançar a pessoa seguinte.
 *
 * Os tons de resultado são gerados com a Web Audio API (sem ficheiros). O bip
 * de leitura vem de /beep.mp3, tocado pelo mesmo contexto de áudio para não
 * ter o atraso de um <audio> — e, se o ficheiro faltar, cai no tom sintetizado.
 */

let audioContext: AudioContext | null = null;

type AudioContextConstructor = new () => AudioContext;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;

  const Constructor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext;

  if (!Constructor) return null;

  try {
    // Um único contexto para toda a sessão: criar um por bip esgota o limite
    // do browser (tipicamente 6) e deixa de haver som.
    audioContext ??= new Constructor();
    // Os browsers criam o contexto suspenso até haver interacção do utilizador;
    // abrir o scanner é um clique, por isso a retoma é autorizada.
    if (audioContext.state === "suspended") void audioContext.resume();
    return audioContext;
  } catch {
    return null;
  }
}

interface ToneStep {
  frequency: number;
  durationMs: number;
}

/** Toca uma sequência de tons. Falha em silêncio se o áudio não estiver disponível. */
function playTones(steps: ToneStep[], volume: number): void {
  const context = getAudioContext();
  if (!context) return;

  try {
    let startAt = context.currentTime;

    for (const step of steps) {
      const duration = step.durationMs / 1000;
      const oscillator = context.createOscillator();
      const gain = context.createGain();

      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(step.frequency, startAt);

      // Envelope curto: sem a subida e a descida ouve-se um "clique" nas
      // extremidades em vez de um bip limpo.
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(startAt);
      oscillator.stop(startAt + duration);

      startAt += duration;
    }
  } catch {
    // Som é acessório: nunca deve partir o registo da recepção.
  }
}

/** Bip curto e agudo: leitura aceite. */
export function playSuccessBeep(): void {
  playTones([{ frequency: 880, durationMs: 120 }], 0.18);
}

const SCAN_BEEP_URL = "/beep.mp3";

// Descodificado uma vez por sessão. Se o ficheiro não existir fica null e o
// bip de leitura passa a ser o tom sintetizado, sem voltar a pedi-lo.
let scanBeepBuffer: Promise<AudioBuffer | null> | null = null;

function loadScanBeep(context: AudioContext): Promise<AudioBuffer | null> {
  scanBeepBuffer ??= fetch(SCAN_BEEP_URL)
    .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject()))
    .then((data) => context.decodeAudioData(data))
    .catch(() => null);
  return scanBeepBuffer;
}

/**
 * Desbloqueia o áudio e descarrega o bip antes da primeira leitura. Chamar
 * num gesto do utilizador (abrir o scanner, tocar no ecrã): o iOS só deixa
 * retomar o contexto de áudio dentro de um gesto.
 */
export function primeScanBeep(): void {
  const context = getAudioContext();
  if (context) void loadScanBeep(context);
}

/** Bip de leitura: o QR Code foi lido e está a ser validado. */
export function playScanBeep(): void {
  const context = getAudioContext();
  if (!context) return;

  void loadScanBeep(context).then((buffer) => {
    if (!buffer) {
      playSuccessBeep();
      return;
    }
    try {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.start();
    } catch {
      // Som é acessório.
    }
  });
}

/**
 * Dois tons graves: leitura recusada (bloqueado, repetido, inválido).
 * Tem de ser inconfundível face ao bip de sucesso — sem isto, o silêncio de
 * uma falha confunde-se com "ainda não leu" e o cadete passava à mesma.
 */
export function playErrorBeep(): void {
  playTones(
    [
      { frequency: 220, durationMs: 160 },
      { frequency: 165, durationMs: 240 },
    ],
    0.22,
  );
}

/** Tom suave de dois passos para nova notificação no centro de notificações. */
export function playNotificationTone(): void {
  playTones(
    [
      { frequency: 587.33, durationMs: 80 },
      { frequency: 880, durationMs: 120 },
    ],
    0.12,
  );
}
