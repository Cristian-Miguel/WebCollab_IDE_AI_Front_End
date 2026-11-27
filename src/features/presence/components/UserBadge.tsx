import React from 'react';
import {
  ListItem,
  Avatar,
  Badge,
  Box,
  Chip,
  Typography,
  IconButton,
  Tooltip,
  CircularProgress,
} from '@mui/material';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import WorkspacePremiumRoundedIcon from '@mui/icons-material/WorkspacePremiumRounded';
import PersonRemoveRoundedIcon from '@mui/icons-material/PersonRemoveRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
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
  const displayEmail =
    participant.usuario?.email || (isOwner ? 'Anfitrión de la sala' : 'Colaborador');

  const showKickAction = Boolean(canKick && !isOwner && onKick);
  const showLeaveAction = Boolean(!showKickAction && canLeave && !isOwner && onLeave);
  const showActionButton = showKickAction || showLeaveAction;

  const actionTooltipTitle = showKickAction
    ? 'Expulsar de la sesión'
    : 'Salir de la sesión';

  const handleActionClick = () => {
    if (showKickAction && onKick) {
      onKick(participant);
    } else if (showLeaveAction && onLeave) {
      onLeave(participant);
    }
  };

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
        gap: 1.5,
        flexWrap: 'nowrap',
      }}
    >
      {/* Contenedor izquierdo: avatar + nombre + email + badge de Propietario */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.25,
          flex: 1,
          minWidth: 0,
          overflow: 'hidden',
        }}
      >
        <Badge
          overlap="circular"
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          variant="dot"
          sx={{
            flexShrink: 0,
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

        <Box
          sx={{
            flex: 1,
            minWidth: 0,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.75,
              minWidth: 0,
              overflow: 'hidden',
            }}
          >
            <Typography
              variant="body2"
              fontWeight={600}
              title={displayName}
              sx={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                minWidth: 0,
              }}
            >
              {displayName}
            </Typography>
            {isOwner && (
              <Chip
                size="small"
                label="Propietario"
                color="primary"
                sx={{
                  height: 20,
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              />
            )}
          </Box>

          <Typography
            variant="caption"
            color="text.secondary"
            title={displayEmail}
            sx={{
              display: 'block',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {displayEmail}
          </Typography>
        </Box>
      </Box>

      {/* Contenedor derecho: badge Online/Offline + botón compacto de icono */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          flexShrink: 0,
        }}
      >
        <Chip
          size="small"
          label={isOnline ? 'Online' : 'Offline'}
          color={isOnline ? 'success' : 'default'}
          variant={isOnline ? 'filled' : 'outlined'}
          sx={{ fontWeight: 600, height: 24 }}
        />

        {showActionButton && (
          <Tooltip title={actionTooltipTitle} arrow>
            <span>
              <IconButton
                size="small"
                color="error"
                aria-label={actionTooltipTitle}
                disabled={isKicking}
                onClick={handleActionClick}
                sx={{
                  color: 'error.main',
                  bgcolor: 'rgba(239, 68, 68, 0.08)',
                  border: '1px solid rgba(239, 68, 68, 0.25)',
                  borderRadius: 1.5,
                  p: 0.6,
                  transition: 'all 0.2s ease',
                  '&:hover': {
                    bgcolor: 'rgba(239, 68, 68, 0.18)',
                    borderColor: 'error.main',
                  },
                }}
              >
                {isKicking ? (
                  <CircularProgress size={16} color="error" />
                ) : showKickAction ? (
                  <PersonRemoveRoundedIcon fontSize="small" />
                ) : (
                  <LogoutRoundedIcon fontSize="small" />
                )}
              </IconButton>
            </span>
          </Tooltip>
        )}
      </Box>
    </ListItem>
  );
};

export default UserBadge;
