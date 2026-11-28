import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Paper,
  Chip,
  Alert,
  Grid,
} from '@mui/material';
import CodeRoundedIcon from '@mui/icons-material/CodeRounded';
import { useAppDispatch, useAppSelector } from '../../../../core/hooks/redux_hooks';
import {
  fetchSessionById,
  joinSession,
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
  const { user: rawUser } = useAuth();
  const user = rawUser as (typeof rawUser & { id?: string }) | null;
  const userId = user?.id || user?.uuid;

  const { currentSession, participants, error } = useAppSelector((state) => state.dashboard);
  const { isConnected } = useAppSelector((state) => state.presence);
  const [joinCompleted, setJoinCompleted] = useState<boolean>(Boolean(userId || user));
  const [joinError, setJoinError] = useState<string | null>(null);

  useEffect(() => {
    if (userId || user) {
      setJoinCompleted(true);
    }
  }, [userId, user]);

  useEffect(() => {
    if (!sessionId || !userId) {
      return;
    }

    let isMounted = true;
    setJoinCompleted(true);
    setJoinError(null);

    const loadSessionMetadataInBackground = async () => {
      const resultAction = await dispatch(fetchSessionById(sessionId));
      if (!isMounted) {
        return;
      }

      if (fetchSessionById.fulfilled.match(resultAction)) {
        const fetchedParticipants = resultAction.payload.participants || [];
        const isAlreadyRegistered = fetchedParticipants.some(
          (p) => p.usuarioId === userId
        );

        if (!isAlreadyRegistered) {
          const joinAction = await dispatch(joinSession(sessionId));
          if (!isMounted) {
            return;
          }
          if (joinSession.fulfilled.match(joinAction)) {
            dispatch(setOnlineUsers(joinAction.payload.participants));
            return;
          }
        }

        dispatch(setOnlineUsers(fetchedParticipants));
        return;
      }

      if (fetchSessionById.rejected.match(resultAction)) {
        const status = resultAction.payload?.status;

        if (status === 404) {
          const notFoundMsg =
            resultAction.payload?.message ||
            'La sesión colaborativa solicitada no existe o ha sido cerrada.';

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

          setJoinError(notFoundMsg);
          navigate('/dashboard', {
            replace: true,
            state: { notice: notFoundMsg, kickedAlert: notFoundMsg },
          });
          return;
        }

        // Si el usuario aún no estaba registrado en la sesión, ejecutar automáticamente joinSession
        const joinAction = await dispatch(joinSession(sessionId));
        if (!isMounted) {
          return;
        }

        if (joinSession.fulfilled.match(joinAction)) {
          dispatch(setOnlineUsers(joinAction.payload.participants));
          setJoinError(null);
          return;
        }

        const errMsg =
          joinAction.payload ||
          resultAction.payload?.message ||
          'No fue posible unirse a la sesión colaborativa.';
        setJoinError(errMsg);
      }
    };

    void loadSessionMetadataInBackground();

    return () => {
      isMounted = false;
    };
  }, [sessionId, userId, dispatch, navigate]);

  const { wsError } = usePresenceSocket(sessionId, user?.id || user?.uuid, joinCompleted);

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
              userId={user?.id || user?.uuid}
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
