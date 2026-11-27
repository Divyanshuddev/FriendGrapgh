export interface User {
  id: string;
  name: string;
  email: string;
  theme_preference: "light" | "dark";
  created_at: string;
}

export interface GroupSummary {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export interface Group extends GroupSummary {
  user_id: string;
  description: string | null;
  is_default: boolean;
  created_at: string;
  member_count: number;
  member_ids: string[];
}

export interface CustomField {
  label: string;
  value: string;
}

export interface ImportantDate {
  label: string;
  date: string;
}

export interface Person {
  id: string;
  user_id: string;
  name: string;
  nickname: string | null;
  photo_url: string | null;
  phone: string | null;
  email: string | null;
  birthday: string | null;
  gender: string | null;
  location: string | null;
  address: string | null;
  company: string | null;
  job_title: string | null;
  education: string | null;
  relationship_category: string | null;
  personal_website: string | null;
  social_links: Record<string, string>;
  important_dates: ImportantDate[];
  tags: string[];
  custom_fields: CustomField[];
  notes: string | null;
  is_deleted: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
  is_favorite: boolean;
  groups: GroupSummary[];
  connection_count: number;
  network_ids: string[];
}

export interface PersonListResponse {
  items: Person[];
  total: number;
  limit: number;
  offset: number;
}

export interface NetworkSettings {
  viewport?: { x: number; y: number; zoom: number };
  snapToGrid?: boolean;
  gridSize?: number;
  showMinimap?: boolean;
  defaultNodeShape?: NodeShape;
  backgroundVariant?: "dots" | "lines" | "cross";
  [key: string]: unknown;
}

export interface Network {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  settings: NetworkSettings;
  created_at: string;
  updated_at: string;
  node_count: number;
  connection_count: number;
}

export type NodeShape = "rounded" | "circle" | "compact" | "profile";
export type NodeSize = "sm" | "md" | "lg";

export interface NodeStyle {
  color?: string;
  shape?: NodeShape;
  size?: NodeSize;
  showDetails?: boolean;
  badgeText?: string;
  collapsed?: boolean;
}

export interface GraphNodeData {
  id: string;
  person_id: string;
  node_position_x: number;
  node_position_y: number;
  node_style: NodeStyle;
  person: Person;
}

export interface Connection {
  id: string;
  network_id: string;
  source_person_id: string;
  target_person_id: string;
  relationship_type: string;
  description: string | null;
  notes: string | null;
  is_directed: boolean;
  color: string;
  created_at: string;
}

export interface GraphResponse {
  network: Network;
  nodes: GraphNodeData[];
  edges: Connection[];
}

export interface PathStep {
  person_id: string;
  name: string;
  connection_id: string | null;
  relationship_type: string | null;
}

export interface PathResponse {
  connected: boolean;
  distance: number;
  person_ids: string[];
  connection_ids: string[];
  steps: PathStep[];
}

export interface MutualConnectionItem {
  person: Person;
  mutual_with_ids: string[];
  mutual_count: number;
}

export interface MutualConnectionsResponse {
  person_id: string;
  direct_connections: Person[];
  second_degree_suggestions: MutualConnectionItem[];
  mutual_between_pair: Person[];
}

export interface NetworkStatistics {
  network_id: string;
  total_people: number;
  total_connections: number;
  isolated_person_ids: string[];
  most_connected_person_ids: string[];
  degree_by_person: Record<string, number>;
  relationship_type_counts: Record<string, number>;
  group_counts: Record<string, number>;
}

export interface ImportPreviewRow {
  name: string;
  nickname: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  company: string | null;
  job_title: string | null;
  relationship_category: string | null;
  notes: string | null;
  is_duplicate: boolean;
  duplicate_reason: string | null;
}

export interface ImportResponse {
  dry_run: boolean;
  parsed_count: number;
  duplicate_count: number;
  imported_people_count: number;
  imported_connections_count: number;
  rows: ImportPreviewRow[];
  warnings: string[];
}

export interface SearchResults {
  people: Person[];
  groups: { id: string; name: string; color: string; icon: string }[];
  networks: Network[];
}
