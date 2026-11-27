import api from '../../../core/config/api_manage';
import { API_BASE_URL, API_ROUTES } from '../../../core/const/api_routes';
import type { SuccessResponse } from '../../../core/model/success_response';
import type {
  CreateSessionPayload,
  DashboardStatsModel,
  JoinSessionResponseData,
  SessionModel,
  SessionParticipantModel,
} from '../types/session_types';

export const dashboardService = {
  getSessions: async (): Promise<SessionModel[]> => {
    const response = await api.get<SuccessResponse<SessionModel[]>>(
      API_ROUTES.SESSIONS
    );
    return response.data.data || [];
  },

  getSessionById: async (sessionId: string): Promise<JoinSessionResponseData> => {
    const response = await api.get<SuccessResponse<JoinSessionResponseData>>(
      `${API_ROUTES.SESSIONS}/${encodeURIComponent(sessionId)}`
    );
    if (!response.data.data) {
      throw new Error(response.data.message || 'No se pudo obtener la sesión colaborativa');
    }
    return response.data.data;
  },

  createSession: async (payload: CreateSessionPayload): Promise<SessionModel> => {
    const response = await api.post<SuccessResponse<SessionModel>>(
      API_ROUTES.SESSIONS,
      payload
    );
    if (!response.data.data) {
      throw new Error(response.data.message || 'Error al crear la sesión colaborativa');
    }
    return response.data.data;
  },

  deleteSession: async (sessionId: string): Promise<SessionModel> => {
    const response = await api.delete<SuccessResponse<SessionModel>>(
      `${API_ROUTES.SESSIONS}/${encodeURIComponent(sessionId)}`
    );
    if (!response.data.data) {
      throw new Error(response.data.message || 'Error al eliminar la sesión colaborativa');
    }
    return response.data.data;
  },

  removeParticipant: async (
    sessionId: string,
    userId: string
  ): Promise<{
    sessionId: string;
    kickedUserId: string;
    isSelfLeave?: boolean;
    participants: SessionParticipantModel[];
  }> => {
    const response = await api.delete<
      SuccessResponse<{
        sessionId: string;
        kickedUserId: string;
        isSelfLeave?: boolean;
        participants: SessionParticipantModel[];
      }>
    >(
      `${API_ROUTES.SESSIONS}/${encodeURIComponent(sessionId)}/participants/${encodeURIComponent(
        userId
      )}`
    );
    if (!response.data.data) {
      throw new Error(response.data.message || 'No se pudo remover al participante de la sesión');
    }
    return response.data.data;
  },

  joinSession: async (sessionId: string): Promise<JoinSessionResponseData> => {
    const response = await api.post<SuccessResponse<JoinSessionResponseData>>(
      API_ROUTES.JOIN_SESSION(sessionId),
      {}
    );
    if (!response.data.data) {
      throw new Error(response.data.message || 'Error al unirse a la sesión colaborativa');
    }
    return response.data.data;
  },

  getDashboardStats: async (): Promise<DashboardStatsModel> => {
    const response = await api.get<SuccessResponse<DashboardStatsModel>>(
      `${API_BASE_URL}/dashboard/stats`
    );
    if (!response.data.data) {
      throw new Error(response.data.message || 'Error al obtener las estadísticas del panel');
    }
    return response.data.data;
  },
};
