import React from 'react';
import {
  ListItem,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Badge,
  Box,
  Chip,
  Typography,
  Button,
  CircularProgress,
} from '@mui/material';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import WorkspacePremiumRoundedIcon from '@mui/icons-material/WorkspacePremiumRounded';
import PersonRemoveRoundedIcon from '@mui/icons-material/PersonRemoveRounded';
import ExitToAppRoundedIcon from '@mui/icons-material/ExitToAppRounded';
import type { PresenceParticipant } from '../types/presence_types';

interface UserBadgeProps {
  participant: PresenceParticipant;
  isOnline: boolean;
  canKick?: boolean;
  canLeave?: boolean;
  isKicking?: boolean;
  onKick?: (participant: PresenceParticipant) => void;
  onLeave?: (participant: PresenceParticipant) => void;
}

export const UserBadge: React.FC<UserBadgeProps> = ({
  participant,
  isOnline,
  canKick = false,
  canLeave = false,
  isKicking = false,
  onKick,
  onLeave,
}) => {
  const isOwner = participant.rol === 'PROPIETARIO';
  const displayName =
    participant.usuario?.fullName ||
    participant.usuario?.email ||
    `Usuario ${participant.usuarioId.slice(0, 6)}`;

  return (
    <ListItem
      sx={{
        px: 1.5,
        py: 1,
        mb: 0.75,
        borderRadius: 2,
        bgcolor: isOnline ? 'action.hover' : 'transparent',
        opacity: isOnline ? 1 : 0.65,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1,
        flexWrap: 'wrap',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', minWidth: 0, flex: 1 }}>
        <ListItemAvatar sx={{ minWidth: 48 }}>
          <Badge
            overlap="circular"
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            variant="dot"
            sx={{
              '& .MuiBadge-badge': {
                backgroundColor: isOnline ? '#22c55e' : '#94a3b8',
                color: isOnline ? '#22c55e' : '#94a3b8',
                boxShadow: '0 0 0 2px #fff',
                width: 10,
                height: 10,
                borderRadius: '50%',
              },
            }}
          >
            <Avatar
              sx={{
                bgcolor: isOwner ? 'primary.main' : 'secondary.main',
                width: 36,
                height: 36,
              }}
            >
              {isOwner ? (
                <WorkspacePremiumRoundedIcon fontSize="small" />
              ) : (
                <PersonRoundedIcon fontSize="small" />
              )}
            </Avatar>
          </Badge>
        </ListItemAvatar>

        <ListItemText
          primary={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
              <Typography variant="body2" fontWeight={600} noWrap>
                {displayName}
              </Typography>
              {isOwner && (
                <Chip
                  size="small"
                  label="Propietario"
                  color="primary"
                  sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }}
                />
              )}
            </Box>
          }
          secondary={
            <Typography variant="caption" color="text.secondary" noWrap>
              {participant.usuario?.email || (isOwner ? 'Anfitrión de la sala' : 'Colaborador')}
            </Typography>
          }
        />
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Chip
          size="small"
          label={isOnline ? 'Online' : 'Offline'}
          color={isOnline ? 'success' : 'default'}
          variant={isOnline ? 'filled' : 'outlined'}
          sx={{ fontWeight: 600, height: 24 }}
        />

        {canKick && !isOwner && onKick && (
          <Button
            size="small"
            color="error"
            variant="outlined"
            disabled={isKicking}
            startIcon={
              isKicking ? (
                <CircularProgress size={14} color="error" />
              ) : (
                <PersonRemoveRoundedIcon fontSize="small" />
              )
            }
            onClick={() => onKick(participant)}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '0.75rem',
              py: 0.25,
              px: 1,
              borderRadius: 1.5,
              minWidth: 'auto',
            }}
          >
            Expulsar
          </Button>
        )}

        {canLeave && !isOwner && onLeave && (
          <Button
            size="small"
            color="warning"
            variant="outlined"
            disabled={isKicking}
            startIcon={
              isKicking ? (
                <CircularProgress size={14} color="warning" />
              ) : (
                <ExitToAppRoundedIcon fontSize="small" />
              )
            }
            onClick={() => onLeave(participant)}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '0.75rem',
              py: 0.25,
              px: 1,
              borderRadius: 1.5,
              minWidth: 'auto',
            }}
          >
            Salir de la sesión
          </Button>
        )}
      </Box>
    </ListItem>
  );
};

export default UserBadge;
