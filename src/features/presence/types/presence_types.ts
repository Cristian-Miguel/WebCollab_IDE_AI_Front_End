import type { SessionParticipantModel } from '../../../features/dashboard/types/session_types';

export type PresenceParticipant = SessionParticipantModel;

export const WS_DISCONNECT_LIMIT_REACHED = 'WS Disconnect: Limit reached';

export interface UserKickedPayload {
  sessionId: string;
  userId: string;
  kickedByUserId?: string;
  message?: string;
}

export interface PresenceState {
  onlineUsers: PresenceParticipant[];
  onlineUserIds: string[];
  isConnected: boolean;
  syncLatencyMs: number;
  connectionError: string | null;
  kickedMessage: string | null;
}
