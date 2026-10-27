export interface IntraTokenResponse {
  // resposta do Intra ao trocar o código de autorização por um token de acesso
  access_token: string;
  token_type: string;
  expires_in: number; // tempo em segundos até o token expirar
  refresh_token?: string;
  scope: string;
  created_at: number;
  secret_valid_until: number; // timestamp indicando até quando o token é válido
}

export interface IntraImageVersions {
  // versões da imagem do usuário em diferentes tamanhos
  large: string;
  medium: string;
  small: string;
  micro: string;
}

export interface IntraUserImage {
  // informações sobre a imagem do usuário
  link: string;
  versions: IntraImageVersions;
}

export interface IntraSkill {
  // informações sobre uma habilidade do usuário
  id: number;
  name: string;
  level: number;
}

export interface IntraCursusDetails {
  // informações detalhadas sobre o cursus do usuário
  id: number;
  created_at: string;
  name: string;
  slug: string;
  kind?: string;
}

export interface IntraCursusUser {
  // informações sobre o cursus do usuário
  id: number;
  begin_at: string;
  end_at: string | null;
  grade: string | null;
  level: number;
  skills: IntraSkill[];
  cursus_id: number;
  has_coalition: boolean;
  created_at?: string;
  updated_at?: string;
  user?: IntraUserProfile;
  cursus: IntraCursusDetails;
}

export interface IntraProjectInfo {
  // informações sobre um projecto do usuário
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
}

export interface IntraProjectUser {
  // informações sobre a participação do usuário em um projecto
  id: number;
  occurrence: number;
  final_mark: number;
  status: string;
  'validated?': boolean;
  current_team_id: number;
  project: IntraProjectInfo;
  cursus_ids: number[];
  marked_at: string;
  marked: boolean;
  retriable_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface IntraLanguageUser {
  // informações sobre a proficiência do usuário em um idioma
  id: number;
  language_id: number;
  user_id: number;
  position: number;
  created_at: string;
}

export interface IntraExpertiseUser {
  // informações sobre a proficiência do usuário em uma especialidade
  id: number;
  expertise_id: number;
  interested: boolean;
  value: number;
  contact_me: boolean;
  created_at: string;
  user_id: number;
}

export interface IntraCampusLanguage {
  // informações sobre o idioma do campus
  id: number;
  name: string;
  identifier: string;
  created_at: string;
  updated_at: string;
}

export interface IntraCampus {
  // informações sobre o campus
  id: number;
  name: string;
  time_zone: string;
  language: IntraCampusLanguage;
  users_count: number;
  vogsphere_id: number;
  country: string;
  address: string;
  zip: string;
  city: string;
  website: string;
  facebook: string;
  twitter: string;
  active: boolean;
  public: boolean;
  email_extension: string;
  default_hidden_phone: boolean;
}

export interface IntraCampusUser {
  // informações sobre a associação do usuário com o campus
  id: number;
  user_id: number;
  campus_id: number;
  is_primary: boolean;
  created_at: string;
  updated_at: string;
}

export interface IntraUserProfile {
  // informações detalhadas sobre o perfil do usuário
  id: number;
  email: string;
  login: string;
  first_name: string;
  last_name: string;
  usual_full_name: string;
  usual_first_name: string;
  url: string;
  phone: string;
  displayname: string;
  kind: string; // tipo de usuário (ex: student, staff)
  image: IntraUserImage;
  'staff?': boolean; // indica se o usuário é um membro da equipe
  correction_point: number;
  pool_month: string;
  pool_year: string;
  location: string | null;
  wallet: number;
  anonymize_date: string;
  data_erasure_date: string;
  created_at: string;
  updated_at: string;
  alumnized_at: string | null;
  'alumni?': boolean;
  'active?': boolean;
  groups: any[];
  cursus_users: IntraCursusUser[];
  projects_users: IntraProjectUser[];
  languages_users: IntraLanguageUser[];
  achievements: any[];
  titles: any[];
  titles_users: any[];
  partnerships: any[];
  patroned: any[];
  patroning: any[];
  expertises_users: IntraExpertiseUser[];
  roles: any[];
  campus: IntraCampus[];
  campus_users: IntraCampusUser[];
}

export interface IntraUser {
  // informações sobre um usuário do Intra
  id: number;
  email: string;
  login: string;
  first_name: string;
  last_name: string;
  usual_full_name: string;
  usual_first_name: string;
  url: string;
  phone: string;
  displayname: string;
  kind: string;
  image: IntraUserImage;
  'staff?': boolean;
}

export interface IntraEvent {
  // informações sobre um evento do Intra
  id: number;
  name: string;
  description: string;
  location: string;
  kind: string;
  max_people: number;
  nbr_subscribers: number;
  begin_at: string;
  end_at: string;
  cursus_ids: number[];
  campus_ids: number[];
}

export interface IntraPaginatedResponse<T> {
  data: T;
  headers: Record<string, unknown>;
}
