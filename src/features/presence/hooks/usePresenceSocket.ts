import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch } from '../../../core/hooks/redux_hooks';
import { createSessionSocket, closeAllActiveConnections } from '../../../core/config/socket';
import {
  setOnlineUsers,
  setOnlineUserIds,
  setPresenceConnected,
  setPresenceError,
  setKickedMessage,
  clearPresenceState,
} from '../store/presenceSlice';
import {
  updateParticipantsList,
  removeSessionFromStore,
  fetchActiveSessions,
  fetchDashboardStats,
} from '../../../features/dashboard/store/dashboard_slice';
import { destroySessionYDoc } from '../../../features/preview/utils/yjsDocRegistry';
import {
  WS_DISCONNECT_LIMIT_REACHED,
  type PresenceParticipant,
  type UserKickedPayload,
} from '../types/presence_types';

export interface SocketErrorWithData extends Error {
  data?: {
    code?: number;
    reason?: string;
    message?: string;
  };
}

/**
 * HU-12-14 & HU-26: Hook de cliente Socket.IO Handshake y control de presencia en tiempo real.
 * - Calcula online exclusivamente desde el evento en tiempo real de presencia (activeUserIds / sockets vivos).
 * - Emite leave_session al desmontar y limpia presencia al desconectar.
 * - Escucha user_kicked / session_removed / session_deleted y rechazos 403 NOT_A_PARTICIPANT:
 *   destruye WebsocketProvider (con reconexión desactivada), desconecta Socket.IO, elimina la sesión de Redux,
 *   recarga Dashboard y Sesiones Activas, muestra notificación y redirige a /dashboard.
 */
export const usePresenceSocket = (
  sessionId: string,
  userId?: string,
  enabled: boolean = true
) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [wsError, setWsError] = useState<string | null>(null);
  const [isLimitReached, setIsLimitReached] = useState<boolean>(false);

  useEffect(() => {
    if (!sessionId || !enabled) {
      return;
    }

    let isMounted = true;
    let handledEviction = false;
    const socket = createSessionSocket(sessionId, userId);

    const handleEvictionAndRedirect = (alertMsg: string) => {
      if (handledEviction) {
        return;
      }
      handledEviction = true;

      if (isMounted) {
        dispatch(setKickedMessage(alertMsg));
        dispatch(setPresenceError(alertMsg));
        dispatch(setPresenceConnected(false));
        setWsError(alertMsg);
      }

      // 1. Destruir inmediatamente WebsocketProvider (con reconexión desactivada) y desconectar Socket.IO
      try {
        window.dispatchEvent(
          new CustomEvent('yjs:force-disconnect', { detail: { sessionId } })
        );
        socket.disconnect();
        closeAllActiveConnections();
        destroySessionYDoc(sessionId);
      } catch {
        // ignore
      }

      // 2. Eliminar la sesión del estado global de Redux y recargar Dashboard y Sesiones Activas
      dispatch(clearPresenceState());
      dispatch(removeSessionFromStore(sessionId));
      void dispatch(fetchActiveSessions());
      void dispatch(fetchDashboardStats());

      // 3. Mostrar notificación clara y redirigir a /dashboard
      navigate('/dashboard', {
        replace: true,
        state: { kickedAlert: alertMsg, notice: alertMsg },
      });
    };

    const handleParticipantsUpdate = (payload: {
      sessionId: string;
      participants: PresenceParticipant[];
      activeUserIds?: string[];
      activeCount?: number;
      disconnectedUserId?: string;
    }) => {
      if (!isMounted || !payload || handledEviction) {
        return;
      }

      if (payload.sessionId && payload.sessionId !== sessionId) {
        return;
      }

      const rawParticipants = payload.participants ?? [];
      const liveIds: string[] = Array.isArray(payload.activeUserIds)
        ? payload.activeUserIds
        : rawParticipants.filter((p) => p.activo).map((p) => p.usuarioId);

      const liveIdSet = new Set<string>(liveIds);
      if (payload.disconnectedUserId) {
        liveIdSet.delete(payload.disconnectedUserId);
      }

      const normalizedParticipants: PresenceParticipant[] = rawParticipants.map((p) => ({
        ...p,
        activo: liveIdSet.has(p.usuarioId),
      }));

      dispatch(setOnlineUserIds(Array.from(liveIdSet)));
      dispatch(setOnlineUsers(normalizedParticipants));
      dispatch(updateParticipantsList(normalizedParticipants));
    };

    const handleUserKickedOrRemoved = (payload: UserKickedPayload & { isSelfLeave?: boolean }) => {
      if (!isMounted || handledEviction) {
        return;
      }
      if (payload?.sessionId && payload.sessionId !== sessionId) {
        return;
      }

      if (userId && payload?.userId === userId) {
        const alertMsg =
          payload.message ||
          (payload.isSelfLeave
            ? 'Has salido de la sesión colaborativa. Para volver a entrar deberás ingresar su UUID.'
            : 'Has sido removido de la sesión colaborativa por el propietario.');

        handleEvictionAndRedirect(alertMsg);
      }
    };

    const handleSessionDeleted = (payload: { sessionId?: string; message?: string }) => {
      if (!isMounted || handledEviction) {
        return;
      }
      if (payload?.sessionId && payload.sessionId !== sessionId) {
        return;
      }
      const alertMsg =
        payload?.message || 'La sesión colaborativa ha sido eliminada por su propietario.';
      handleEvictionAndRedirect(alertMsg);
    };

    const handleLimitOrMembershipRejection = (
      rawMessage?: string,
      code?: number,
      reason?: string
    ) => {
      const isNotParticipant =
        reason === 'NOT_A_PARTICIPANT' ||
        rawMessage?.includes('NOT_A_PARTICIPANT') ||
        rawMessage?.includes('Not a participant');

      if (isNotParticipant) {
        handleEvictionAndRedirect(
          'No perteneces a esta sesión colaborativa. Ingresa el UUID en "Unirse a Sesión" para volver a entrar.'
        );
        return;
      }

      const isCapacityRejected =
        code === 403 ||
        reason === 'SESSION_FULL' ||
        rawMessage?.includes(WS_DISCONNECT_LIMIT_REACHED) ||
        rawMessage?.includes('SESSION_FULL') ||
        rawMessage?.includes('Limit reached');

      const finalMessage = isCapacityRejected
        ? `${WS_DISCONNECT_LIMIT_REACHED} — La sesión colaborativa ha alcanzado el límite máximo de 4 usuarios activos.`
        : rawMessage || 'Error de conexión a la sala colaborativa.';

      if (isMounted) {
        setIsLimitReached(Boolean(isCapacityRejected));
        setWsError(finalMessage);
        dispatch(setPresenceError(finalMessage));
        dispatch(setPresenceConnected(false));
      }

      if (isCapacityRejected) {
        socket.disconnect();
      }
    };

    socket.on('connect', () => {
      if (isMounted && !handledEviction) {
        dispatch(setPresenceConnected(true));
        dispatch(setPresenceError(null));
        setWsError(null);
        setIsLimitReached(false);
      }
    });

    socket.on('user_joined', handleParticipantsUpdate);
    socket.on('presence_updated', handleParticipantsUpdate);
    socket.on('user_left', handleParticipantsUpdate);
    socket.on('user_kicked', handleUserKickedOrRemoved);
    socket.on('session_removed', handleUserKickedOrRemoved);
    socket.on('session_deleted', handleSessionDeleted);

    socket.on(
      'session_error',
      (errPayload: { code?: number; reason?: string; message?: string }) => {
        handleLimitOrMembershipRejection(
          errPayload?.message,
          errPayload?.code,
          errPayload?.reason
        );
      }
    );

    socket.on('connect_error', (err: SocketErrorWithData) => {
      handleLimitOrMembershipRejection(
        err.data?.message || err.message,
        err.data?.code,
        err.data?.reason
      );
    });

    socket.on('disconnect', (reason: string) => {
      if (isMounted && !handledEviction) {
        dispatch(setPresenceConnected(false));
        dispatch(setOnlineUserIds([]));
        if (reason === 'io server disconnect') {
          setWsError((prev) => prev || WS_DISCONNECT_LIMIT_REACHED);
          dispatch(setPresenceError(WS_DISCONNECT_LIMIT_REACHED));
          setIsLimitReached(true);
        }
      }
    });

    socket.connect();

    return () => {
      isMounted = false;
      try {
        if (socket.connected) {
          socket.emit('leave_session', { sessionId, userId });
        }
      } catch {
        // ignore
      }
      dispatch(clearPresenceState());
      socket.disconnect();
    };
  }, [sessionId, userId, enabled, dispatch, navigate]);

  return { wsError, isLimitReached };
};

export default usePresenceSocket;
