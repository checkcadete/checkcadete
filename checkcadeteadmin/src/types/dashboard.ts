export interface CadetRecord {
  id: string;
  name: string;
  cadetId: string;
  campus: string;
  status: "Ativo" | "Pendente" | "Inativo";
  level: string;
  lastCheckIn: string;
}

export interface EventRecord {
  id: string;
  name: string;
  description: string;
  begin_at: string;
  end_at: string;
  location: string;
  nbr_subscribers: number;
  max_people: number;
  kind: string;
  cursus_ids: number[];
  rating: number;
}
