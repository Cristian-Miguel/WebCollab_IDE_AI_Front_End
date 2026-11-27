import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Paper,
  Chip,
  Alert,
  Grid,
  CircularProgress,
} from '@mui/material';
import CodeRoundedIcon from '@mui/icons-material/CodeRounded';
import { useAppDispatch, useAppSelector } from '../../../../core/hooks/redux_hooks';
import {
  fetchSessionById,
  removeSessionFromStore,
  fetchActiveSessions,
  fetchDashboardStats,
} from '../../../dashboard/store/dashboard_slice';
import {
  setOnlineUsers,
  clearPresenceState,
} from '../../../presence/store/presenceSlice';
import { usePresenceSocket } from '../../../presence/hooks/usePresenceSocket';
import { PresenceSidebar } from '../../../presence/components/PresenceSidebar';
import { useAuth } from '../../../auth/hook/use_auth';
import { EditorContainer } from '../../../editor/components/EditorContainer';
import { PreviewPanel } from '../../../preview/components/PreviewPanel';
import { AIAssistantPanel } from '../../../ai-assistant/components/AIAssistantPanel';
import { closeAllActiveConnections } from '../../../../core/config/socket';
import { destroySessionYDoc } from '../../../preview/utils/yjsDocRegistry';

interface WorkspaceContainerProps {
  sessionId: string;
}

export const WorkspaceContainer: React.FC<WorkspaceContainerProps> = ({ sessionId }) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { currentSession, participants, error } = useAppSelector((state) => state.dashboard);
  const { isConnected } = useAppSelector((state) => state.presence);
  const [joinCompleted, setJoinCompleted] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [verifyingAccess, setVerifyingAccess] = useState(true);
  const checkedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!sessionId || checkedRef.current === sessionId) {
      return;
    }
    checkedRef.current = sessionId;

    let isMounted = true;

    const verifyMembershipAccess = async () => {
      setVerifyingAccess(true);
      const resultAction = await dispatch(fetchSessionById(sessionId));
      if (!isMounted) {
        return;
      }

      if (fetchSessionById.rejected.match(resultAction)) {
        const status = resultAction.payload?.status;
        const msg =
          resultAction.payload?.message ||
          'No tienes acceso a esta sesión colaborativa. Ingresa el UUID en "Unirse a Sesión" para entrar.';

        // Si recibe 403 o 404 entrando a /workspace/:sessionId:
        // Destruir WebsocketProvider, desconectar Socket.IO, limpiar sesión en Redux, recargar Dashboard y Sesiones Activas y redirigir a /dashboard
        try {
          window.dispatchEvent(
            new CustomEvent('yjs:force-disconnect', { detail: { sessionId } })
          );
          closeAllActiveConnections();
          destroySessionYDoc(sessionId);
        } catch {
          // ignore
        }

        dispatch(clearPresenceState());
        dispatch(removeSessionFromStore(sessionId));
        void dispatch(fetchActiveSessions());
        void dispatch(fetchDashboardStats());

        setJoinError(msg);
        setVerifyingAccess(false);

        if (status === 403 || status === 404) {
          navigate('/dashboard', {
            replace: true,
            state: { notice: msg, kickedAlert: msg },
          });
        }
        return;
      }

      dispatch(setOnlineUsers(resultAction.payload.participants));
      setJoinCompleted(true);
      setVerifyingAccess(false);
    };

    void verifyMembershipAccess();

    return () => {
      isMounted = false;
    };
  }, [sessionId, dispatch, navigate]);

  const { wsError } = usePresenceSocket(sessionId, user?.uuid, joinCompleted);

  if (verifyingAccess && !joinCompleted) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 8, gap: 2 }}>
        <CircularProgress />
        <Typography variant="body2" color="text.secondary">
          Verificando membresía en la sesión colaborativa...
        </Typography>
      </Box>
    );
  }

  if (!joinCompleted) {
    return (
      <Box sx={{ py: 4 }}>
        <Alert severity="error">
          {joinError || error || 'No tienes acceso a esta sesión colaborativa.'}
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {(error || joinError || wsError) && (
        <Alert severity="error">
          {wsError || joinError || error}
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <Paper elevation={3} sx={{ p: 3, borderRadius: 3, bgcolor: 'background.paper' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <CodeRoundedIcon sx={{ fontSize: 32, color: 'primary.main' }} />
                  <Box>
                    <Typography variant="h6" fontWeight={700}>
                      {currentSession?.nombre || 'Sesión Colaborativa'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      ID: {sessionId}
                    </Typography>
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Chip
                    size="small"
                    label={isConnected ? 'Socket.IO Conectado' : 'Socket.IO Desconectado'}
                    color={isConnected ? 'success' : 'default'}
                    variant="outlined"
                  />
                  <Chip
                    size="small"
                    label={joinCompleted ? 'Yjs CRDT Activo (/yjs-ws)' : 'Yjs En Espera'}
                    color={joinCompleted ? 'info' : 'default'}
                    variant="outlined"
                  />
                </Box>
              </Box>
            </Paper>

            <EditorContainer
              sessionId={sessionId}
              userId={user?.uuid}
              userName={user?.email || 'Desarrollador'}
            />

            <AIAssistantPanel sessionId={sessionId} />

            <PreviewPanel sessionId={sessionId} />
          </Box>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <PresenceSidebar participants={participants} />
        </Grid>
      </Grid>
    </Box>
  );
};

export default WorkspaceContainer;
