import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Paper, Box, Typography, Chip, Divider, List, Alert, Button, CircularProgress } from '@mui/material';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import ExitToAppRoundedIcon from '@mui/icons-material/ExitToAppRounded';
import { useAppDispatch, useAppSelector } from '../../../core/hooks/redux_hooks';
import { useAuth } from '../../auth/hook/use_auth';
import { closeAllActiveConnections } from '../../../core/config/socket';
import {
  setOnlineUsers,
  setOnlineUserIds,
  clearPresenceState,
} from '../store/presenceSlice';
import {
  updateParticipantsList,
  removeSessionFromStore,
  fetchActiveSessions,
  fetchDashboardStats,
} from '../../dashboard/store/dashboard_slice';
import { dashboardService } from '../../dashboard/services/dashboard_service';
import { destroySessionYDoc } from '../../preview/utils/yjsDocRegistry';
import { UserBadge } from './UserBadge';
import type { PresenceParticipant } from '../types/presence_types';

interface PresenceSidebarProps {
  participants?: PresenceParticipant[];
}

export const PresenceSidebar: React.FC<PresenceSidebarProps> = ({ participants: propParticipants }) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { onlineUsers, onlineUserIds, isConnected, syncLatencyMs, connectionError } = useAppSelector(
    (state) => state.presence
  );
  const { currentSession, participants: dashboardParticipants } = useAppSelector(
    (state) => state.dashboard
  );

  const [kickingUserId, setKickingUserId] = useState<string | null>(null);
  const [kickFeedback, setKickFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const currentUserId = user?.uuid || user?.sub || '';

  const list =
    onlineUsers.length > 0
      ? onlineUsers
      : propParticipants && propParticipants.length > 0
      ? propParticipants
      : dashboardParticipants;

  const ownerEntry = list.find((p) => p.rol === 'PROPIETARIO');
  const sessionOwnerId = currentSession?.propietarioId || ownerEntry?.usuarioId || '';
  const isCurrentUserOwner = Boolean(currentUserId && sessionOwnerId && currentUserId === sessionOwnerId);
  const activeSessionId = currentSession?.id || list[0]?.sesionId || '';

  const liveOnlineSet = new Set<string>(onlineUserIds);
  const hasRealtimeSet = isConnected && onlineUserIds.length > 0;

  const computeIsParticipantOnline = (p: PresenceParticipant): boolean => {
    if (!isConnected) {
      return false;
    }
    if (hasRealtimeSet) {
      return liveOnlineSet.has(p.usuarioId);
    }
    return Boolean(p.activo);
  };

  const sortedParticipants = [...list].sort((a, b) => {
    if (a.rol === 'PROPIETARIO' && b.rol !== 'PROPIETARIO') return -1;
    if (a.rol !== 'PROPIETARIO' && b.rol === 'PROPIETARIO') return 1;
    const aOnline = computeIsParticipantOnline(a);
    const bOnline = computeIsParticipantOnline(b);
    if (aOnline && !bOnline) return -1;
    if (!aOnline && bOnline) return 1;
    return 0;
  });

  const activeCount = sortedParticipants.filter((p) => computeIsParticipantOnline(p)).length;

  /**
   * Expulsa a un colaborador (cuando el usuario actual es el propietario)
   */
  const handleKickParticipant = async (participant: PresenceParticipant) => {
    const targetSessionId = currentSession?.id || participant.sesionId;
    if (!targetSessionId || !participant.usuarioId) {
      return;
    }

    setKickingUserId(participant.usuarioId);
    setKickFeedback(null);

    try {
      const result = await dashboardService.removeParticipant(targetSessionId, participant.usuarioId);

      const updatedParticipants =
        result.participants || list.filter((p) => p.usuarioId !== participant.usuarioId);

      const updatedOnlineIds = onlineUserIds.filter((id) => id !== participant.usuarioId);
      dispatch(setOnlineUserIds(updatedOnlineIds));
      dispatch(setOnlineUsers(updatedParticipants));
      dispatch(updateParticipantsList(updatedParticipants));

      const targetName =
        participant.usuario?.fullName || participant.usuario?.email || 'El colaborador';
      setKickFeedback({
        type: 'success',
        text: `${targetName} fue expulsado de la sesión.`,
      });
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } }; message?: string };
      setKickFeedback({
        type: 'error',
        text: err.response?.data?.message || err.message || 'No se pudo expulsar al participante.',
      });
    } finally {
      setKickingUserId(null);
    }
  };

  /**
   * Permite que un colaborador salga voluntariamente de la sesión
   * llamando a DELETE /api/v1/sessions/:id/participants/<miUserId>,
   * destruyendo WebsocketProvider + Socket.IO, limpiando la sesión de Redux y redirigiendo a /dashboard.
   */
  const handleLeaveSessionSelf = async () => {
    if (!activeSessionId || !currentUserId || isCurrentUserOwner) {
      return;
    }

    setKickingUserId(currentUserId);
    setKickFeedback(null);

    try {
      await dashboardService.removeParticipant(activeSessionId, currentUserId);
    } catch (error: unknown) {
      const err = error as { response?: { status?: number; data?: { message?: string } }; message?: string };
      // Si no es un 404 (ya removido), mostrar error y abortar
      if (err.response?.status && err.response.status !== 404) {
        setKickFeedback({
          type: 'error',
          text: err.response?.data?.message || err.message || 'No se pudo salir de la sesión.',
        });
        setKickingUserId(null);
        return;
      }
    }

    // 1. Destruir inmediatamente WebsocketProvider (con reconexión desactivada) y desconectar Socket.IO
    try {
      window.dispatchEvent(
        new CustomEvent('yjs:force-disconnect', { detail: { sessionId: activeSessionId } })
      );
      closeAllActiveConnections();
      destroySessionYDoc(activeSessionId);
    } catch {
      // ignore
    }

    // 2. Eliminar la sesión del estado global de Redux y recargar Dashboard y Sesiones Activas
    dispatch(clearPresenceState());
    dispatch(removeSessionFromStore(activeSessionId));
    void dispatch(fetchActiveSessions());
    void dispatch(fetchDashboardStats());

    // 3. Mostrar notificación clara y redirigir a /dashboard
    const noticeMsg =
      'Has salido de la sesión colaborativa. Para volver a entrar deberás ingresar su UUID en "Unirse a Sesión".';
    setKickingUserId(null);
    navigate('/dashboard', {
      replace: true,
      state: { notice: noticeMsg },
    });
  };

  return (
    <Paper
      elevation={3}
      sx={{
        p: 3,
        borderRadius: 3,
        bgcolor: 'background.paper',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <GroupsRoundedIcon color="primary" />
          <Typography variant="subtitle1" fontWeight={700}>
            Usuarios Conectados
          </Typography>
        </Box>
        <Chip
          label={`${activeCount} / 4 Activos`}
          color={activeCount >= 4 ? 'warning' : 'primary'}
          size="small"
          sx={{ fontWeight: 700 }}
        />
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
        <Chip
          size="small"
          icon={<BoltRoundedIcon />}
          label={`Latencia CRDT: ${syncLatencyMs}ms (< 200ms)`}
          color={syncLatencyMs < 200 ? 'success' : 'warning'}
          variant="outlined"
        />
        <Typography variant="caption" color={isConnected ? 'success.main' : 'text.secondary'} fontWeight={600}>
          {isConnected ? '● En vivo' : '○ Conectando...'}
        </Typography>
      </Box>

      {!isCurrentUserOwner && Boolean(currentUserId && activeSessionId) && (
        <Box sx={{ mb: 1.5 }}>
          <Button
            fullWidth
            size="small"
            color="warning"
            variant="outlined"
            disabled={kickingUserId === currentUserId}
            startIcon={
              kickingUserId === currentUserId ? (
                <CircularProgress size={14} color="warning" />
              ) : (
                <ExitToAppRoundedIcon fontSize="small" />
              )
            }
            onClick={() => void handleLeaveSessionSelf()}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              borderRadius: 2,
              py: 0.75,
            }}
          >
            Salir de la sesión
          </Button>
        </Box>
      )}

      {connectionError && (
        <Alert severity="warning" sx={{ mb: 1.5, py: 0.5 }}>
          {connectionError}
        </Alert>
      )}

      {kickFeedback && (
        <Alert
          severity={kickFeedback.type}
          onClose={() => setKickFeedback(null)}
          sx={{ mb: 1.5, py: 0.5 }}
        >
          {kickFeedback.text}
        </Alert>
      )}

      <Divider sx={{ mb: 1.5 }} />

      <List dense disablePadding sx={{ flex: 1 }}>
        {sortedParticipants.map((participant) => {
          const isOnline = computeIsParticipantOnline(participant);
          const canKick =
            isCurrentUserOwner &&
            participant.rol !== 'PROPIETARIO' &&
            participant.usuarioId !== currentUserId;
          const canLeave =
            !isCurrentUserOwner &&
            participant.rol !== 'PROPIETARIO' &&
            participant.usuarioId === currentUserId;

          return (
            <UserBadge
              key={participant.id}
              participant={participant}
              isOnline={isOnline}
              canKick={canKick}
              canLeave={canLeave}
              isKicking={kickingUserId === participant.usuarioId}
              onKick={handleKickParticipant}
              onLeave={() => void handleLeaveSessionSelf()}
            />
          );
        })}
        {sortedParticipants.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
            Esperando conexión de participantes...
          </Typography>
        )}
      </List>
    </Paper>
  );
};

export default PresenceSidebar;
