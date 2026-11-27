import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import { dashboardService } from '../services/dashboard_service';
import type {
  CreateSessionPayload,
  DashboardState,
  DashboardStatsModel,
  JoinSessionResponseData,
  SessionModel,
  SessionParticipantModel,
} from '../types/session_types';

const initialState: DashboardState = {
  sessions: [],
  currentSession: null,
  participants: [],
  stats: null,
  statsLoading: false,
  statsError: null,
  loading: false,
  error: null,
};

export const fetchActiveSessions = createAsyncThunk<SessionModel[], void, { rejectValue: string }>(
  'dashboard/fetchActiveSessions',
  async (_, { rejectWithValue }) => {
    try {
      return await dashboardService.getSessions();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } }; message?: string };
      const message = err.response?.data?.message || err.message || 'Error al obtener las sesiones activas';
      return rejectWithValue(message);
    }
  }
);

export const fetchSessionById = createAsyncThunk<
  JoinSessionResponseData,
  string,
  { rejectValue: { status: number; message: string } }
>('dashboard/fetchSessionById', async (sessionId: string, { rejectWithValue }) => {
  try {
    return await dashboardService.getSessionById(sessionId);
  } catch (error: unknown) {
    const err = error as {
      response?: { status?: number; data?: { message?: string } };
      message?: string;
    };
    const status = err.response?.status || 500;
    const message =
      err.response?.data?.message ||
      (status === 403
        ? 'No perteneces a esta sesión colaborativa. Ingresa el UUID en "Unirse a Sesión" para entrar.'
        : err.message || 'Error al verificar acceso a la sesión');
    return rejectWithValue({ status, message });
  }
});

export const createSession = createAsyncThunk<SessionModel, CreateSessionPayload, { rejectValue: string }>(
  'dashboard/createSession',
  async (payload: CreateSessionPayload, { rejectWithValue }) => {
    try {
      return await dashboardService.createSession(payload);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } }; message?: string };
      const message = err.response?.data?.message || err.message || 'Error al crear la sesión';
      return rejectWithValue(message);
    }
  }
);

export const deleteSession = createAsyncThunk<string, string, { rejectValue: string }>(
  'dashboard/deleteSession',
  async (sessionId: string, { rejectWithValue }) => {
    try {
      await dashboardService.deleteSession(sessionId);
      return sessionId;
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } }; message?: string };
      const message = err.response?.data?.message || err.message || 'No fue posible eliminar la sesión';
      return rejectWithValue(message);
    }
  }
);

export const joinSession = createAsyncThunk<JoinSessionResponseData, string, { rejectValue: string }>(
  'dashboard/joinSession',
  async (sessionId: string, { rejectWithValue }) => {
    try {
      return await dashboardService.joinSession(sessionId);
    } catch (error: unknown) {
      const err = error as { response?: { status?: number; data?: { message?: string } }; message?: string };
      if (err.response?.status === 403) {
        return rejectWithValue(
          err.response?.data?.message || 'La sesión ha alcanzado el límite máximo de 4 usuarios activos.'
        );
      }
      const message = err.response?.data?.message || err.message || 'Error al unirse a la sesión';
      return rejectWithValue(message);
    }
  }
);

export const fetchDashboardStats = createAsyncThunk<DashboardStatsModel, void, { rejectValue: string }>(
  'dashboard/fetchStats',
  async (_, { rejectWithValue }) => {
    try {
      return await dashboardService.getDashboardStats();
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } }; message?: string };
      const message = err.response?.data?.message || err.message || 'Error al obtener las métricas del dashboard';
      return rejectWithValue(message);
    }
  }
);

export const dashboardSlice = createSlice({
  name: 'dashboard',
  initialState,
  reducers: {
    clearDashboardError: (state) => {
      state.error = null;
      state.statsError = null;
    },
    setCurrentSession: (state, action: PayloadAction<SessionModel | null>) => {
      state.currentSession = action.payload;
    },
    updateParticipantsList: (state, action: PayloadAction<SessionParticipantModel[]>) => {
      state.participants = action.payload;
    },
    removeSessionFromStore: (state, action: PayloadAction<string>) => {
      const sessionId = action.payload;
      state.sessions = state.sessions.filter((s) => s.id !== sessionId);
      if (state.currentSession?.id === sessionId) {
        state.currentSession = null;
        state.participants = [];
      }
      if (state.stats?.userSessions?.items) {
        const beforeLen = state.stats.userSessions.items.length;
        state.stats.userSessions.items = state.stats.userSessions.items.filter(
          (s) => s.id !== sessionId
        );
        if (state.stats.userSessions.items.length < beforeLen) {
          state.stats.userSessions.totalParticipating = Math.max(
            0,
            state.stats.userSessions.totalParticipating - 1
          );
        }
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchActiveSessions.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchActiveSessions.fulfilled, (state, action: PayloadAction<SessionModel[]>) => {
        state.loading = false;
        state.sessions = action.payload;
      })
      .addCase(fetchActiveSessions.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'No fue posible obtener las sesiones activas';
      })
      .addCase(fetchSessionById.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSessionById.fulfilled, (state, action: PayloadAction<JoinSessionResponseData>) => {
        state.loading = false;
        state.currentSession = action.payload.session;
        state.participants = action.payload.participants;
      })
      .addCase(fetchSessionById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || 'No tienes acceso a esta sesión colaborativa';
      })
      .addCase(createSession.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createSession.fulfilled, (state, action: PayloadAction<SessionModel>) => {
        state.loading = false;
        state.currentSession = action.payload;
        state.sessions.unshift(action.payload);
      })
      .addCase(createSession.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'Fallo al crear la sesión';
      })
      .addCase(deleteSession.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(deleteSession.fulfilled, (state, action: PayloadAction<string>) => {
        state.loading = false;
        state.sessions = state.sessions.filter((s) => s.id !== action.payload);
      })
      .addCase(deleteSession.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'No fue posible eliminar la sesión';
      })
      .addCase(joinSession.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(joinSession.fulfilled, (state, action: PayloadAction<JoinSessionResponseData>) => {
        state.loading = false;
        state.currentSession = action.payload.session;
        state.participants = action.payload.participants;
      })
      .addCase(joinSession.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'No fue posible unirse a la sesión';
      })
      .addCase(fetchDashboardStats.pending, (state) => {
        state.statsLoading = true;
        state.statsError = null;
      })
      .addCase(fetchDashboardStats.fulfilled, (state, action: PayloadAction<DashboardStatsModel>) => {
        state.statsLoading = false;
        state.stats = action.payload;
      })
      .addCase(fetchDashboardStats.rejected, (state, action) => {
        state.statsLoading = false;
        state.statsError = action.payload || 'No fue posible obtener las métricas del dashboard';
      });
  },
});

export const {
  clearDashboardError,
  setCurrentSession,
  updateParticipantsList,
  removeSessionFromStore,
} = dashboardSlice.actions;
export const dashboardReducer = dashboardSlice.reducer;
