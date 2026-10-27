import { RoomZone, ClusterZone, DeskItem } from "@/shared/types/map";

export const MOCK_ROOMS: RoomZone[] = [
  {
    id: "formal_auditorium",
    name: "Auditório Formal",
    category: "auditorium",
    x: 50,
    y: 80,
    width: 170,
    height: 130,
    description: "Espaço principal para palestras, graduações e apresentações formais da 42 Luanda.",
  },
  {
    id: "direction",
    name: "Direção",
    category: "service",
    x: 50,
    y: 210,
    width: 170,
    height: 90,
    description: "Gabinete da direção administrativa e pedagógica.",
  },
  {
    id: "reception",
    name: "Recepção",
    category: "service",
    x: 50,
    y: 300,
    width: 170,
    height: 90,
    description: "Atendimento ao visitante e check-in presencial de cadetes.",
  },
  {
    id: "copa",
    name: "Copa / Refeitório",
    category: "recreation",
    x: 220,
    y: 80,
    width: 180,
    height: 130,
    description: "Área de refeições, microondas e descompressão alimentar.",
  },
  {
    id: "informal_auditorium",
    name: "Auditório Informal",
    category: "auditorium",
    x: 400,
    y: 80,
    width: 180,
    height: 130,
    description: "Espaço aberto para workshops, hackathons e apresentações de projetos.",
  },
  {
    id: "server_room",
    name: "Servidores",
    category: "infrastructure",
    x: 580,
    y: 80,
    width: 100,
    height: 130,
    description: "Data center e infraestrutura de rede da 42 Luanda.",
  },
  {
    id: "wc",
    name: "Instalações Sanitárias (WC)",
    category: "service",
    x: 50,
    y: 440,
    width: 170,
    height: 80,
    description: "Casas de banho masculinas e femininas.",
  },
  {
    id: "bocal",
    name: "Bocal",
    category: "service",
    x: 680,
    y: 480,
    width: 120,
    height: 80,
    description: "Posto de apoio da equipa pedagógica e tutores.",
  },
  {
    id: "libriary",
    name: "Biblioteca",
    category: "recreation",
    x: 680,
    y: 560,
    width: 120,
    height: 100,
    description: "Zona silenciosa para estudo, leitura e documentação.",
  },
  {
    id: "decompression_zone",
    name: "Zona de Descompressão",
    category: "recreation",
    x: 800,
    y: 560,
    width: 120,
    height: 100,
    description: "Espaço de lazer com jogos, sofás e descontracção.",
  },
];

// Helper generator for Cluster Desks
const createClusterDesks = (
  clusterId: string,
  prefix: string,
  startX: number,
  startY: number,
  rows: number,
  cols: number,
  occupiedLogins: Record<string, string> = {}
): DeskItem[] => {
  const desks: DeskItem[] = [];
  const deskW = 20;
  const deskH = 14;
  const gapX = 6;
  const gapY = 16;

  let index = 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const code = `${prefix}R${r + 1}P${c + 1}`;
      const cadet = occupiedLogins[code] || null;
      desks.push({
        id: `${clusterId}-desk-${index}`,
        seatCode: code,
        clusterId,
        x: startX + c * (deskW + gapX),
        y: startY + r * (deskH + gapY),
        width: deskW,
        height: deskH,
        cadetLogin: cadet,
        cadetName: cadet ? `Cadete @${cadet}` : null,
      });
      index++;
    }
  }
  return desks;
};

export const MOCK_CLUSTERS: ClusterZone[] = [
  {
    id: "cluster_1",
    name: "Cluster 1",
    x: 230,
    y: 270,
    width: 270,
    height: 110,
    desks: createClusterDesks("cluster_1", "E1", 242, 305, 2, 9, {
      E1R1P2: "marvin",
      E1R1P5: "asampaio",
      E1R2P3: "jdoe",
      E1R2P8: "afonso",
    }),
  },
  {
    id: "cluster_2",
    name: "Cluster 2",
    x: 530,
    y: 270,
    width: 270,
    height: 110,
    desks: createClusterDesks("cluster_2", "E2", 542, 305, 2, 9, {
      E2R1P1: "pedro",
      E2R1P4: "mariana",
      E2R2P7: "lucas",
    }),
  },
  {
    id: "cluster_3",
    name: "Cluster 3",
    x: 690,
    y: 390,
    width: 120,
    height: 85,
    desks: createClusterDesks("cluster_3", "E3", 698, 425, 1, 4, {
      E3R1P2: "beatriz",
    }),
  },
];
