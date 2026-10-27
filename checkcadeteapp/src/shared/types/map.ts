export type RoomCategory = 'cluster' | 'auditorium' | 'service' | 'recreation' | 'infrastructure';

export interface RoomZone {
  id: string;
  name: string;
  category: RoomCategory;
  x: number;
  y: number;
  width: number;
  height: number;
  labelX?: number;
  labelY?: number;
  color?: string;
  description?: string;
}

export interface DeskItem {
  id: string;
  seatCode: string;
  clusterId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  cadetLogin?: string | null;
  cadetName?: string | null;
  cadetAvatar?: string;
  lastUpdated?: number;
}

export interface ClusterZone {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  desks: DeskItem[];
}

export type MapFilterCategory = 'all' | 'clusters' | 'auditoriums' | 'services' | 'recreation';

export interface MapViewState {
  selectedRoomId?: string | null;
  selectedDeskId?: string | null;
  highlightedCadetLogin?: string | null;
  activeFilter: MapFilterCategory;
}
