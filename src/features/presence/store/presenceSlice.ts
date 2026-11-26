import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { PresenceParticipant, PresenceState } from '../types/presence_types';

const initialState: PresenceState = {
  onlineUsers: [],
  onlineUserIds: [],
  isConnected: false,
  syncLatencyMs: 18,
  connectionError: null,
  kickedMessage: null,
};

export const presenceSlice = createSlice({
  name: 'presence',
  initialState,
  reducers: {
    setOnlineUsers: (state, action: PayloadAction<PresenceParticipant[]>) => {
      state.onlineUsers = action.payload;
    },
    setOnlineUserIds: (state, action: PayloadAction<string[]>) => {
      state.onlineUserIds = action.payload;
    },
    setPresenceConnected: (state, action: PayloadAction<boolean>) => {
      state.isConnected = action.payload;
    },
    setSyncLatencyMs: (state, action: PayloadAction<number>) => {
      state.syncLatencyMs = action.payload;
    },
    setPresenceError: (state, action: PayloadAction<string | null>) => {
      state.connectionError = action.payload;
    },
    setKickedMessage: (state, action: PayloadAction<string | null>) => {
      state.kickedMessage = action.payload;
    },
    clearPresenceState: (state) => {
      state.onlineUsers = [];
      state.onlineUserIds = [];
      state.isConnected = false;
      state.connectionError = null;
      state.kickedMessage = null;
    },
  },
});

export const {
  setOnlineUsers,
  setOnlineUserIds,
  setPresenceConnected,
  setSyncLatencyMs,
  setPresenceError,
  setKickedMessage,
  clearPresenceState,
} = presenceSlice.actions;

export const presenceReducer = presenceSlice.reducer;
export default presenceReducer;
