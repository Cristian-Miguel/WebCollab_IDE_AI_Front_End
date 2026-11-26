export interface CreateSessionPayload {
  nombre: string;
  descripcion?: string;
}

export interface ParticipantUser {
  id: string;
  email: string;
  fullName: string;
}

export interface SessionParticipantModel {
  id: string;
  usuarioId: string;
  sesionId: string;
  rol: 'PROPIETARIO' | 'COLABORADOR';
  activo: boolean;
  createdAt: string;
  updatedAt: string;
  usuario?: ParticipantUser;
}

export interface SessionModel {
  id: string;
  nombre: string;
  descripcion?: string | null;
  propietarioId: string;
  estado: string;
  createdAt: string;
  updatedAt: string;
  participantesCount?: number;
  participantesActivosCount?: number;
}

export interface JoinSessionResponseData {
  session: SessionModel;
  participant: SessionParticipantModel;
  participants: SessionParticipantModel[];
}

export interface WeeklyActivityPoint {
  day: string;
  date: string;
  sessions: number;
  commits: number;
}

export interface LanguageDistributionSlice {
  label: string;
  percentage: number;
  characters: number;
  color: string;
}

export interface RecentActivityItem {
  id: string;
  sesionId: string;
  sesionNombre: string;
  usuarioNombre: string;
  detalleCambio: string;
  createdAt: string;
}

export interface UserSessionSummary {
  id: string;
  nombre: string;
  descripcion: string | null;
  estado: 'ACTIVA' | 'ARCHIVADA' | 'CERRADA';
  rol: string;
  createdAt: string;
  updatedAt: string;
  activeParticipantsCount: number;
}

export interface DashboardStatsModel {
  sessionsSummary: {
    activas: number;
    archivadas: number;
    cerradas: number;
    total: number;
  };
  userSessions: {
    totalOwned: number;
    totalParticipating: number;
    items: UserSessionSummary[];
  };
  aiSuggestions: {
    totalGlobal: number;
    totalUser: number;
  };
  recentActivity: RecentActivityItem[];
  weeklyActivitySeries: WeeklyActivityPoint[];
  languageDistributionSeries: LanguageDistributionSlice[];
}

export interface DashboardState {
  sessions: SessionModel[];
  currentSession: SessionModel | null;
  participants: SessionParticipantModel[];
  stats: DashboardStatsModel | null;
  statsLoading: boolean;
  statsError: string | null;
  loading: boolean;
  error: string | null;
}
