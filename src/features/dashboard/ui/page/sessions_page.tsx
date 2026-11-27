import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Typography,
  Paper,
  Grid,
  Card,
  CardContent,
  CardActions,
  Chip,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Skeleton,
  Stack,
} from '@mui/material';
import AddBoxRoundedIcon from '@mui/icons-material/AddBoxRounded';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import LaunchRoundedIcon from '@mui/icons-material/LaunchRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import ExitToAppRoundedIcon from '@mui/icons-material/ExitToAppRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import CalendarTodayRoundedIcon from '@mui/icons-material/CalendarTodayRounded';
import { useAuth } from '../../../auth/hook/use_auth';
import { useAppDispatch, useAppSelector } from '../../../../core/hooks/redux_hooks';
import {
  fetchActiveSessions,
  fetchDashboardStats,
  deleteSession,
  removeSessionFromStore,
} from '../../store/dashboard_slice';
import { dashboardService } from '../../services/dashboard_service';
import { CreateSessionModal } from '../components/create_session_modal';
import type { SessionModel } from '../../types/session_types';

export const SessionsPage: React.FC = () => {
  const { user } = useAuth();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { sessions, loading, error } = useAppSelector((state) => state.dashboard);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState<SessionModel | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [leavingSessionId, setLeavingSessionId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const currentUserId = user?.uuid || user?.sub || '';

  useEffect(() => {
    void dispatch(fetchActiveSessions());
  }, [dispatch]);

  const handleRefresh = () => {
    setFeedbackMsg(null);
    void dispatch(fetchActiveSessions());
  };

  const handleOpenDeleteDialog = (session: SessionModel) => {
    setFeedbackMsg(null);
    setSessionToDelete(session);
  };

  const handleCloseDeleteDialog = () => {
    if (!isDeleting) {
      setSessionToDelete(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!sessionToDelete) return;
    setIsDeleting(true);
    setFeedbackMsg(null);

    try {
      const resultAction = await dispatch(deleteSession(sessionToDelete.id));
      if (deleteSession.fulfilled.match(resultAction)) {
        setFeedbackMsg({
          type: 'success',
          text: `La sesión "${sessionToDelete.nombre}" ha sido eliminada exitosamente.`,
        });
        setSessionToDelete(null);
        void dispatch(fetchActiveSessions());
        void dispatch(fetchDashboardStats());
      } else {
        setFeedbackMsg({
          type: 'error',
          text: resultAction.payload || 'No fue posible eliminar la sesión colaborativa.',
        });
        setSessionToDelete(null);
      }
    } catch (err) {
      setFeedbackMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Error inesperado al eliminar la sesión.',
      });
      setSessionToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleLeaveSession = async (session: SessionModel) => {
    if (!currentUserId) return;
    setLeavingSessionId(session.id);
    setFeedbackMsg(null);

    try {
      await dashboardService.removeParticipant(session.id, currentUserId);
      dispatch(removeSessionFromStore(session.id));
      void dispatch(fetchActiveSessions());
      void dispatch(fetchDashboardStats());
      setFeedbackMsg({
        type: 'success',
        text: `Has salido de la sesión "${session.nombre}". Para volver a entrar deberás ingresar su UUID en "Unirse a Sesión".`,
      });
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { message?: string } }; message?: string };
      setFeedbackMsg({
        type: 'error',
        text: errorObj.response?.data?.message || errorObj.message || 'No fue posible salir de la sesión.',
      });
    } finally {
      setLeavingSessionId(null);
    }
  };

  return (
    <Box sx={{ p: { xs: 1, md: 2 }, maxWidth: 1280, width: '100%', mx: 'auto', flexGrow: 1 }}>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          mb: 4,
          flexWrap: 'wrap',
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h4" fontWeight={750} gutterBottom>
            Sesiones Colaborativas Activas
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Administra y entra a las salas activas donde eres propietario o participante.
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
          <Button
            variant="outlined"
            color="primary"
            startIcon={<RefreshRoundedIcon />}
            onClick={handleRefresh}
            disabled={loading}
            sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
          >
            Actualizar
          </Button>
          <Button
            variant="contained"
            color="primary"
            startIcon={<AddBoxRoundedIcon />}
            onClick={() => setIsCreateModalOpen(true)}
            sx={{ borderRadius: 2, px: 2.5, textTransform: 'none', fontWeight: 600 }}
          >
            Nueva Sesión
          </Button>
        </Box>
      </Box>

      {feedbackMsg && (
        <Alert
          severity={feedbackMsg.type}
          onClose={() => setFeedbackMsg(null)}
          sx={{ mb: 3 }}
        >
          {feedbackMsg.text}
        </Alert>
      )}

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 3 }}
          action={
            <Button color="inherit" size="small" onClick={handleRefresh}>
              Reintentar
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {loading && sessions.length === 0 ? (
        <Grid container spacing={3}>
          {[1, 2, 3].map((item) => (
            <Grid key={item} size={{ xs: 12, md: 6, lg: 4 }}>
              <Skeleton variant="rounded" height={230} sx={{ borderRadius: 3 }} />
            </Grid>
          ))}
        </Grid>
      ) : sessions.length === 0 ? (
        <Paper
          elevation={2}
          sx={{
            p: 5,
            borderRadius: 3,
            textAlign: 'center',
            bgcolor: 'background.paper',
          }}
        >
          <GroupsRoundedIcon sx={{ fontSize: 56, color: 'text.secondary', mb: 1.5 }} />
          <Typography variant="h5" fontWeight={700} gutterBottom>
            No tienes sesiones colaborativas activas
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 480, mx: 'auto', mb: 3 }}>
            Crea una nueva sala colaborativa o únete con un UUID desde el Dashboard para empezar a programar en tiempo real junto a tu equipo.
          </Typography>
          <Button
            variant="contained"
            color="primary"
            startIcon={<AddBoxRoundedIcon />}
            onClick={() => setIsCreateModalOpen(true)}
            sx={{ borderRadius: 2, px: 3, textTransform: 'none', fontWeight: 600 }}
          >
            Crear Sesión Colaborativa
          </Button>
        </Paper>
      ) : (
        <Grid container spacing={3} alignItems="stretch">
          {sessions.map((session) => {
            const isOwner = Boolean(currentUserId && session.propietarioId === currentUserId);
            const totalParticipants = session.participantesCount ?? session.participantesActivosCount ?? 1;
            const activeParticipants = session.participantesActivosCount ?? totalParticipants;

            return (
              <Grid key={session.id} size={{ xs: 12, md: 6, lg: 4 }}>
                <Card
                  elevation={2}
                  sx={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    borderRadius: 3,
                  }}
                >
                  <CardContent sx={{ p: 3 }}>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5, flexWrap: 'wrap', gap: 0.5 }}>
                      <Chip
                        size="small"
                        color="success"
                        label={session.estado}
                        sx={{ fontWeight: 700 }}
                      />
                      <Chip
                        size="small"
                        color={isOwner ? 'primary' : 'default'}
                        variant={isOwner ? 'filled' : 'outlined'}
                        label={isOwner ? 'Propietario' : 'Participante'}
                        sx={{ fontWeight: 600 }}
                      />
                    </Stack>

                    <Typography variant="h6" fontWeight={700} gutterBottom>
                      {session.nombre}
                    </Typography>

                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{
                        mb: 2,
                        minHeight: 40,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {session.descripcion || 'Sin descripción adicional.'}
                    </Typography>

                    <Divider sx={{ my: 1.5 }} />

                    <Stack spacing={0.8}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
                        <GroupsRoundedIcon fontSize="small" />
                        <Typography variant="caption" fontWeight={600}>
                          Participantes: {totalParticipants} registrados ({activeParticipants}/4 activos)
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
                        <CalendarTodayRoundedIcon fontSize="small" />
                        <Typography variant="caption">
                          Creada: {new Date(session.createdAt).toLocaleString('es-MX')}
                        </Typography>
                      </Box>
                      <Typography variant="caption" color="text.secondary" noWrap>
                        ID: {session.id}
                      </Typography>
                    </Stack>
                  </CardContent>

                  <CardActions sx={{ px: 3, pb: 2.5, pt: 0, justifyContent: 'space-between', gap: 1 }}>
                    <Button
                      variant="contained"
                      color="primary"
                      endIcon={<LaunchRoundedIcon />}
                      onClick={() => navigate(`/workspace/${session.id}`)}
                      sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600, flexGrow: 1 }}
                    >
                      Entrar al Workspace
                    </Button>

                    {isOwner ? (
                      <Button
                        variant="outlined"
                        color="error"
                        startIcon={<DeleteOutlineRoundedIcon />}
                        onClick={() => handleOpenDeleteDialog(session)}
                        sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
                      >
                        Eliminar
                      </Button>
                    ) : (
                      <Button
                        variant="outlined"
                        color="warning"
                        disabled={leavingSessionId === session.id}
                        startIcon={<ExitToAppRoundedIcon />}
                        onClick={() => void handleLeaveSession(session)}
                        sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
                      >
                        {leavingSessionId === session.id ? 'Saliendo…' : 'Salir'}
                      </Button>
                    )}
                  </CardActions>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}

      {/* Modal para confirmar eliminación (solo visible y ejecutable para el propietario) */}
      <Dialog open={Boolean(sessionToDelete)} onClose={handleCloseDeleteDialog} maxWidth="xs" fullWidth>
        <DialogTitle fontWeight={700}>¿Eliminar sesión colaborativa?</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary">
            Estás a punto de eliminar la sesión <strong>{sessionToDelete?.nombre}</strong>. Esta acción cerrará la sala para todos los participantes conectados.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={handleCloseDeleteDialog} disabled={isDeleting} color="inherit">
            Cancelar
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleConfirmDelete}
            disabled={isDeleting}
            startIcon={<DeleteOutlineRoundedIcon />}
          >
            {isDeleting ? 'Eliminando…' : 'Confirmar Eliminación'}
          </Button>
        </DialogActions>
      </Dialog>

      <CreateSessionModal
        open={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          void dispatch(fetchActiveSessions());
          void dispatch(fetchDashboardStats());
        }}
      />
    </Box>
  );
};

export default SessionsPage;
