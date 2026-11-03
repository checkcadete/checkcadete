/*
 * Planta do piso da 42 Luanda, para a vista "Planta" do mapa dos clusters.
 *
 * As coordenadas seguem a planta da escola (unidades do desenho, não pixels do ecrã).
 * Este ficheiro é igual no checkcadeteadmin e no checkcadeteapp: ao alterar um, alterar o outro.
 *
 * Posição de cada posto:
 *   1. posX/posY (% dentro da área do cluster), se o staff os tiver definido;
 *   2. senão, a fila e o lugar do host (c1r5s7 → fila 5, lugar 7), na grelha do cluster
 *      (filas, lugares e corredores como nos mapas da Intra, rodados para a planta);
 *   3. postos sem fila/lugar ficam numa linha extra no fim.
 */

export interface PlanRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PlanClusterZone {
  key: string;
  /** Identificação do cluster da API: pelo slug ou, em alternativa, pelo prefixo dos hosts */
  slug: string;
  hostPrefix: string;
  /** Sala onde fica o cluster */
  room: PlanRect;
  /** Área onde os postos são desenhados (dentro da sala) */
  area: PlanRect;
  /** "x": cada fila é uma coluna; "y": cada fila é uma linha */
  rowAxis: "x" | "y";
  /** Filas e lugares por fila, como na Intra (se os dados tiverem mais, a grelha cresce) */
  rows: number;
  seats: number;
  /** Corredores entre lugares (ex.: [6] → espaço entre o lugar 6 e o 7) */
  seatAisles?: number[];
  /** Espaços entre filas (ex.: [1] → espaço entre a fila 1 e a 2) */
  rowGaps?: number[];
  /** Fila 1 à direita (rowAxis "x") ou em baixo (rowAxis "y") */
  reverseRows?: boolean;
  /** Lugar 1 em baixo (rowAxis "x") ou à direita (rowAxis "y") */
  reverseSeats?: boolean;
  /** Centro da etiqueta com o nome do cluster */
  label: { x: number; y: number };
}

export interface PlanRoom {
  key: string;
  rect: PlanRect;
  name?: string;
  kind: "room" | "auditorium" | "meeting" | "stairs" | "elevator" | "wc";
}

export interface PlanWall {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface PlanPoint {
  x: number;
  y: number;
}

export const PLAN_VIEWBOX: PlanRect = { x: 20, y: 180, width: 1000, height: 805 };

// Contorno exterior do edifício
export const PLAN_OUTLINE =
  "M 40 200 H 935 V 970 H 700 V 600 H 335 V 740 H 65 V 600 H 40 Z";

// Ala exterior do lado direito (escada e zona de descompressão)
export const PLAN_ANNEX: PlanRect = { x: 935, y: 305, width: 70, height: 540 };

// Corredores (chão mais claro)
export const PLAN_CORRIDORS: PlanRect[] = [
  { x: 190, y: 380, width: 745, height: 50 },
  { x: 115, y: 380, width: 75, height: 30 },
  { x: 290, y: 375, width: 645, height: 5 },
  // Liga o corredor principal à escada de saída, ao lado dos WC
  { x: 190, y: 430, width: 50, height: 310 },
  { x: 700, y: 600, width: 15, height: 110 },
  // Passagem da zona de descompressão para a porta da Baía de Luanda
  { x: 790, y: 795, width: 145, height: 45 },
];

export const PLAN_ROOMS: PlanRoom[] = [
  { key: "auditorio-formal", rect: { x: 40, y: 200, width: 250, height: 180 }, name: "Auditório Formal", kind: "auditorium" },
  { key: "sala-tecnica", rect: { x: 290, y: 200, width: 45, height: 140 }, kind: "room" },
  { key: "refeitorio", rect: { x: 335, y: 200, width: 260, height: 175 }, name: "Refeitório", kind: "meeting" },
  { key: "auditorio-informal", rect: { x: 595, y: 200, width: 250, height: 175 }, name: "Auditório Informal", kind: "room" },
  { key: "servidores", rect: { x: 845, y: 200, width: 90, height: 100 }, name: "Servidores", kind: "room" },
  { key: "elevador-norte", rect: { x: 870, y: 300, width: 65, height: 75 }, kind: "elevator" },
  // A Direcção ocupa as duas salas de cima (abertas entre si)
  { key: "direccao", rect: { x: 40, y: 380, width: 75, height: 90 }, name: "Direcção", kind: "room" },
  { key: "direccao-gabinete", rect: { x: 115, y: 410, width: 75, height: 60 }, kind: "room" },
  { key: "sala-reuniao", rect: { x: 40, y: 470, width: 70, height: 130 }, name: "Sala de Reunião", kind: "room" },
  { key: "recepcao", rect: { x: 110, y: 470, width: 80, height: 130 }, name: "Recepção", kind: "room" },
  { key: "wc", rect: { x: 65, y: 600, width: 125, height: 140 }, name: "WC", kind: "wc" },
  { key: "elevadores", rect: { x: 240, y: 605, width: 50, height: 85 }, kind: "elevator" },
  { key: "escadas-oeste", rect: { x: 240, y: 690, width: 95, height: 50 }, kind: "stairs" },
  { key: "bocal", rect: { x: 700, y: 710, width: 90, height: 130 }, name: "Bocal", kind: "room" },
  { key: "escadas-sul", rect: { x: 790, y: 710, width: 145, height: 85 }, kind: "stairs" },
  { key: "escadas-este", rect: { x: 935, y: 305, width: 70, height: 75 }, kind: "stairs" },
  { key: "descompressao", rect: { x: 935, y: 430, width: 70, height: 410 }, name: "Zona de Descompressão", kind: "room" },
];

// Paredes interiores que não são o contorno de uma sala (ex.: divisória entre os dois clusters do salão,
// com passagem à altura do corredor entre os lugares 6 e 7)
export const PLAN_WALLS: PlanWall[] = [
  { x1: 600, y1: 440, x2: 600, y2: 500 },
  { x1: 600, y1: 522, x2: 600, y2: 590 },
];

// Portas: aberturas nas paredes, desenhadas por cima delas
export const PLAN_DOORS: PlanWall[] = [
  { x1: 195, y1: 380, x2: 220, y2: 380 },
  // Direcção: porta larga no fim do corredor e as duas salas abertas entre si
  { x1: 115, y1: 381, x2: 115, y2: 409 },
  { x1: 115, y1: 412, x2: 115, y2: 468 },
  { x1: 60, y1: 470, x2: 82, y2: 470 },
  { x1: 110, y1: 520, x2: 110, y2: 545 },
  { x1: 395, y1: 375, x2: 420, y2: 375 },
  { x1: 680, y1: 375, x2: 705, y2: 375 },
  { x1: 790, y1: 375, x2: 812, y2: 375 },
  // Salão: portas para o corredor (Angola Norte na fila 2, Angola Sul nas filas 3 e 8–9)
  { x1: 292, y1: 430, x2: 316, y2: 430 },
  { x1: 500, y1: 430, x2: 525, y2: 430 },
  { x1: 680, y1: 430, x2: 705, y2: 430 },
  { x1: 828, y1: 430, x2: 852, y2: 430 },
  { x1: 240, y1: 540, x2: 240, y2: 565 },
  { x1: 190, y1: 500, x2: 190, y2: 525 },
  { x1: 190, y1: 640, x2: 190, y2: 662 },
  { x1: 240, y1: 630, x2: 240, y2: 655 },
  { x1: 240, y1: 702, x2: 240, y2: 727 },
  { x1: 935, y1: 520, x2: 935, y2: 545 },
  { x1: 935, y1: 650, x2: 935, y2: 675 },
  { x1: 935, y1: 800, x2: 935, y2: 835 },
  { x1: 740, y1: 710, x2: 765, y2: 710 },
  { x1: 850, y1: 840, x2: 880, y2: 840 },
  { x1: 740, y1: 840, x2: 765, y2: 840 },
];

/*
 * Grelha de cada cluster, a partir dos mapas da Intra:
 *  - Angola Norte e Angola Sul: 11 filas (R1 à esquerda), lugares 1–6 | corredor | 7–10,
 *    lugar 1 do lado das janelas (em baixo) e 10 do lado do corredor;
 *  - Luanda: 6 filas (R1 junto ao bocal, à esquerda), lugares 1–4 | corredor | 5–8, lugar 1 em baixo;
 *  - Baía de Luanda: 3 filas (R1 junto ao bocal, em cima), lugares 1–4 | 5–8 | 9–12 (lugar 1 à esquerda).
 */
export const PLAN_CLUSTER_ZONES: PlanClusterZone[] = [
  {
    key: "angola-norte",
    slug: "angola-norte",
    hostPrefix: "c1",
    room: { x: 240, y: 430, width: 360, height: 170 },
    area: { x: 258, y: 456, width: 330, height: 136 },
    rowAxis: "x",
    rows: 11,
    seats: 10,
    seatAisles: [6],
    reverseSeats: true,
    label: { x: 420, y: 443 },
  },
  {
    key: "angola-sul",
    slug: "angola-sul",
    hostPrefix: "c2",
    room: { x: 600, y: 430, width: 335, height: 170 },
    area: { x: 612, y: 456, width: 312, height: 136 },
    rowAxis: "x",
    rows: 11,
    seats: 10,
    seatAisles: [6],
    reverseSeats: true,
    label: { x: 768, y: 443 },
  },
  {
    key: "luanda",
    slug: "luanda",
    hostPrefix: "c3",
    room: { x: 715, y: 600, width: 220, height: 110 },
    area: { x: 724, y: 619, width: 202, height: 86 },
    rowAxis: "x",
    rows: 6,
    seats: 8,
    seatAisles: [4],
    rowGaps: [1],
    reverseSeats: true,
    label: { x: 825, y: 611 },
  },
  {
    key: "baia-de-luanda",
    slug: "baia-de-luanda",
    hostPrefix: "c4",
    room: { x: 700, y: 840, width: 235, height: 130 },
    area: { x: 712, y: 866, width: 211, height: 94 },
    rowAxis: "y",
    rows: 3,
    seats: 12,
    seatAisles: [4, 8],
    label: { x: 817, y: 853 },
  },
];

export function findClusterZone(cluster: {
  slug?: string | null;
  hostPrefix?: string | null;
}): PlanClusterZone | undefined {
  return (
    PLAN_CLUSTER_ZONES.find((zone) => cluster.slug && zone.slug === cluster.slug) ??
    PLAN_CLUSTER_ZONES.find(
      (zone) => cluster.hostPrefix && zone.hostPrefix === cluster.hostPrefix.toLowerCase(),
    )
  );
}

export interface PlanRoomLabel {
  lines: string[];
  fontSize: number;
  /** Texto na vertical (salas estreitas e altas) */
  vertical: boolean;
}

const LABEL_MAX_FONT = 11;
const LABEL_MIN_FONT = 6;
// Largura aproximada de um carácter (mono, maiúsculas, tracking largo) em relação ao tamanho da letra
const LABEL_CHAR_WIDTH = 0.78;

// Nome da sala ajustado ao espaço: parte em linhas, roda nas salas estreitas e reduz a letra se preciso
export function roomLabelLayout(room: PlanRoom): PlanRoomLabel | null {
  if (!room.name) return null;
  const { width, height } = room.rect;
  const vertical = height > width * 1.8;
  const along = (vertical ? height : width) - 12;
  const across = (vertical ? width : height) - 12;

  const words = room.name.split(" ");
  let best: PlanRoomLabel = { lines: [room.name], fontSize: LABEL_MIN_FONT, vertical };

  for (let lineCount = 1; lineCount <= Math.min(words.length, 3); lineCount++) {
    const lines = splitWords(words, lineCount);
    const longest = Math.max(...lines.map((l) => l.length));
    const fontSize = Math.min(
      LABEL_MAX_FONT,
      along / (longest * LABEL_CHAR_WIDTH),
      across / (lineCount * 1.25),
    );
    if (fontSize > best.fontSize + 0.5) best = { lines, fontSize, vertical };
    if (fontSize >= LABEL_MAX_FONT) break;
  }

  return { ...best, fontSize: Math.max(LABEL_MIN_FONT, best.fontSize) };
}

// Divide as palavras em `count` linhas com comprimentos parecidos
function splitWords(words: string[], count: number): string[] {
  const target = words.join(" ").length / count;
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (current && next.length > target && lines.length < count - 1) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  lines.push(current);
  return lines;
}

export interface PlanStationInput {
  id: string;
  row?: number | null;
  seat?: number | null;
  posX?: number | null;
  posY?: number | null;
}

export interface PlacedStation extends PlanRect {
  id: string;
}

const MAX_DESK_LONG = 24;
const MAX_DESK_SHORT = 13;
const AISLE = 10;

// Posição (em unidades da planta) de cada posto dentro da área do cluster
export function layoutStations(
  zone: PlanClusterZone,
  stations: PlanStationInput[],
): PlacedStation[] {
  const placed: PlacedStation[] = [];
  const gridStations = stations.filter((s) => s.posX == null || s.posY == null);

  const onGrid = (s: PlanStationInput) =>
    s.row != null && s.seat != null && s.row >= 1 && s.seat >= 1;
  const seated = gridStations.filter(onGrid);
  const loose = gridStations.filter((s) => !onGrid(s));

  const rowCount =
    Math.max(zone.rows, ...seated.map((s) => s.row!)) + (loose.length > 0 ? 1 : 0);
  const seatCount = Math.max(zone.seats, loose.length, ...seated.map((s) => s.seat!));

  const rowGaps = (zone.rowGaps ?? []).filter((g) => g < rowCount);
  const seatAisles = (zone.seatAisles ?? []).filter((a) => a < seatCount);

  const { area } = zone;
  const rowSpan = zone.rowAxis === "x" ? area.width : area.height;
  const seatSpan = zone.rowAxis === "x" ? area.height : area.width;
  const rowCell = (rowSpan - rowGaps.length * AISLE) / rowCount;
  const seatCell = (seatSpan - seatAisles.length * AISLE) / seatCount;

  // Secretária: o lado comprido acompanha os lugares quando a fila é uma linha
  const deskRow = Math.min(rowCell * 0.72, zone.rowAxis === "x" ? MAX_DESK_LONG : MAX_DESK_SHORT);
  const deskSeat = Math.min(seatCell * 0.8, zone.rowAxis === "x" ? MAX_DESK_SHORT : MAX_DESK_LONG);

  // Centro de uma fila/lugar (índice a partir de 0) ao longo do seu eixo, com os corredores
  const center = (index: number, cell: number, gaps: number[], span: number, reverse?: boolean) => {
    const c = index * cell + cell / 2 + gaps.filter((g) => index >= g).length * AISLE;
    return reverse ? span - c : c;
  };

  const place = (id: string, rowIndex: number, seatIndex: number) => {
    const rowCenter = center(rowIndex, rowCell, rowGaps, rowSpan, zone.reverseRows);
    const seatCenter = center(seatIndex, seatCell, seatAisles, seatSpan, zone.reverseSeats);

    if (zone.rowAxis === "x") {
      placed.push({
        id,
        x: area.x + rowCenter - deskRow / 2,
        y: area.y + seatCenter - deskSeat / 2,
        width: deskRow,
        height: deskSeat,
      });
    } else {
      placed.push({
        id,
        x: area.x + seatCenter - deskSeat / 2,
        y: area.y + rowCenter - deskRow / 2,
        width: deskSeat,
        height: deskRow,
      });
    }
  };

  for (const station of seated) place(station.id, station.row! - 1, station.seat! - 1);
  loose.forEach((station, index) => place(station.id, rowCount - 1, index));

  // Posição livre definida pelo staff (% da área do cluster)
  const freeWidth = zone.rowAxis === "x" ? deskRow : deskSeat;
  const freeHeight = zone.rowAxis === "x" ? deskSeat : deskRow;
  for (const station of stations) {
    if (station.posX != null && station.posY != null) {
      placed.push({
        id: station.id,
        x: area.x + (station.posX / 100) * area.width - freeWidth / 2,
        y: area.y + (station.posY / 100) * area.height - freeHeight / 2,
        width: freeWidth,
        height: freeHeight,
      });
    }
  }

  return placed;
}
