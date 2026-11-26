import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box,
  Button,
  Typography,
  Paper,
  Grid,
  Divider,
  Chip,
  List,
  ListItem,
  ListItemText,
  Skeleton,
  Alert,
  Stack,
  Snackbar,
} from '@mui/material';
import WavingHandIcon from '@mui/icons-material/WavingHand';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import AddBoxRoundedIcon from '@mui/icons-material/AddBoxRounded';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import CodeRoundedIcon from '@mui/icons-material/CodeRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import FolderSharedRoundedIcon from '@mui/icons-material/FolderSharedRounded';
import LaunchRoundedIcon from '@mui/icons-material/LaunchRounded';
import { CreateSessionModal } from '../components/create_session_modal';
import { DashboardActivityChart } from '../components/dashboard_activity_chart';
import { DashboardLanguageChart } from '../components/dashboard_language_chart';
import { JoinSessionButton } from '../../../ide/ui/components/join_session_button';
import { useAuth } from '../../../auth/hook/use_auth';
import { useAppDispatch, useAppSelector } from '../../../../core/hooks/redux_hooks';
import { fetchDashboardStats } from '../../store/dashboard_slice';

export const DashboardPage: React.FC = () => {
  const { user, userRole } = useAuth();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { stats, statsLoading, statsError } = useAppSelector((state) => state.dashboard);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [registrationNotice, setRegistrationNotice] = useState<string | null>(
    (location.state as { notice?: string; kickedAlert?: string } | null)?.notice ||
      (location.state as { notice?: string; kickedAlert?: string } | null)?.kickedAlert ||
      null
  );

  useEffect(() => {
    void dispatch(fetchDashboardStats());
  }, [dispatch]);

  useEffect(() => {
    if (registrationNotice) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, navigate, registrationNotice]);

  useEffect(() => {
    if (searchParams.get('action') === 'create') {
      setIsModalOpen(true);
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Buenos días';
    if (hour < 18) return 'Buenas tardes';
    return 'Buenas noches';
  };

  const activeCount = stats?.sessionsSummary.activas ?? 0;
  const archivedCount = stats?.sessionsSummary.archivadas ?? 0;
  const closedCount = stats?.sessionsSummary.cerradas ?? 0;
  const totalSessions = stats?.sessionsSummary.total ?? 0;

  const userOwnedCount = stats?.userSessions.totalOwned ?? 0;
  const userParticipatingCount = stats?.userSessions.totalParticipating ?? 0;

  const aiTotalGlobal = stats?.aiSuggestions.totalGlobal ?? 0;
  const aiTotalUser = stats?.aiSuggestions.totalUser ?? 0;

  const displayName = user?.fullName || user?.email || 'Desarrollador';

  return (
    <Box sx={{ p: { xs: 1, md: 2 }, maxWidth: 1280, width: '100%', mx: 'auto', flexGrow: 1 }}>
      <Snackbar
        open={Boolean(registrationNotice)}
        autoHideDuration={9000}
        onClose={() => setRegistrationNotice(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert severity="info" onClose={() => setRegistrationNotice(null)} sx={{ width: '100%' }}>
          {registrationNotice}
        </Alert>
      </Snackbar>

      {/* 1. Encabezado de Bienvenida y Acción Principal */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 2,
          mb: 3,
        }}
      >
        <Box>
          <Typography
            variant="h4"
            fontWeight={750}
            gutterBottom
            sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
          >
            <WavingHandIcon sx={{ color: 'primary.main' }} />
            {getGreeting()}, {displayName}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography variant="body1" color="text.secondary">
              Panel de Control y Analítica de Sesiones Colaborativas en Tiempo Real
            </Typography>
            <Chip
              size="small"
              color="primary"
              variant="outlined"
              label={`Rol: ${userRole ? userRole.toUpperCase() : 'CUSTOMER'}`}
            />
          </Box>
        </Box>
        <Button
          variant="contained"
          color="primary"
          size="large"
          startIcon={<AddBoxRoundedIcon />}
          onClick={() => setIsModalOpen(true)}
          sx={{ borderRadius: 2, px: 3, py: 1.2, fontWeight: 600, textTransform: 'none' }}
        >
          + Nueva Sesión Colaborativa
        </Button>
      </Box>

      <Divider sx={{ mb: 4 }} />

      {statsError && (
        <Alert
          severity="error"
          sx={{ mb: 3 }}
          action={
            <Button color="inherit" size="small" onClick={() => void dispatch(fetchDashboardStats())}>
              Reintentar
            </Button>
          }
        >
          {statsError}
        </Alert>
      )}

      {/* 2. Tarjetas de Métricas Clave (KPIs alimentados exclusivamente por GET /api/v1/dashboard/stats) */}
      <Grid container spacing={3} sx={{ mb: 4 }} alignItems="stretch">
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <Paper
            elevation={2}
            sx={{
              p: 3,
              height: '100%',
              borderRadius: 3,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle2" color="text.secondary" fontWeight={600}>
                Sesiones en Plataforma ({totalSessions} total)
              </Typography>
              <GroupsRoundedIcon color="primary" />
            </Box>

            {statsLoading ? (
              <Skeleton variant="text" width={140} height={56} sx={{ my: 0.5 }} />
            ) : (
              <Typography variant="h3" fontWeight={800} color="primary.main" sx={{ my: 1 }}>
                {activeCount}
              </Typography>
            )}

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 0.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <TrendingUpIcon color="success" fontSize="small" sx={{ mr: 0.5 }} />
                <Typography variant="body2" color="success.main" fontWeight={600}>
                  {activeCount} Activas · {archivedCount} Archivadas
                </Typography>
              </Box>
              {closedCount > 0 && (
                <Typography variant="caption" color="text.secondary">
                  {closedCount} cerradas
                </Typography>
              )}
            </Box>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <Paper
            elevation={2}
            sx={{
              p: 3,
              height: '100%',
              borderRadius: 3,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle2" color="text.secondary" fontWeight={600}>
                Tus Sesiones & Asistencia IA
              </Typography>
              <CodeRoundedIcon color="secondary" />
            </Box>

            {statsLoading ? (
              <Skeleton variant="text" width={140} height={56} sx={{ my: 0.5 }} />
            ) : (
              <Typography variant="h3" fontWeight={800} color="secondary.main" sx={{ my: 1 }}>
                {userParticipatingCount}
              </Typography>
            )}

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 0.5 }}>
              <Typography variant="body2" color="text.secondary" fontWeight={600}>
                {userOwnedCount} propias
              </Typography>
              <Chip
                size="small"
                icon={<AutoAwesomeRoundedIcon />}
                color="secondary"
                variant="outlined"
                label={`${aiTotalGlobal} IA (${aiTotalUser} tuyas)`}
                sx={{ fontWeight: 600 }}
              />
            </Box>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, sm: 12, md: 4 }}>
          <Paper
            elevation={2}
            sx={{
              p: 3,
              height: '100%',
              borderRadius: 3,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <Box>
              <Typography variant="subtitle2" color="text.secondary" fontWeight={600} gutterBottom>
                Acceso Rápido a Sala (Workspace)
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Únete inmediatamente con el ID de una sesión activa (hasta 4 usuarios):
              </Typography>
            </Box>
            <JoinSessionButton showInput />
          </Paper>
        </Grid>
      </Grid>

      {/* 3. Sección de Gráficas alimentadas por series reales desde PostgreSQL */}
      <Grid container spacing={3} sx={{ mb: 4 }} alignItems="stretch">
        <Grid size={{ xs: 12, lg: 7 }}>
          <Paper
            elevation={2}
            sx={{
              p: 3,
              height: '100%',
              borderRadius: 3,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
            }}
          >
            <DashboardActivityChart
              data={stats?.weeklyActivitySeries ?? []}
              loading={statsLoading}
            />
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, lg: 5 }}>
          <Paper
            elevation={2}
            sx={{
              p: 3,
              height: '100%',
              borderRadius: 3,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
            }}
          >
            <DashboardLanguageChart
              data={stats?.languageDistributionSeries ?? []}
              loading={statsLoading}
            />
          </Paper>
        </Grid>
      </Grid>

      {/* 4. Sesiones del usuario y Actividad Reciente en PostgreSQL */}
      <Grid container spacing={3} alignItems="stretch">
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper elevation={2} sx={{ p: 3, height: '100%', borderRadius: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <FolderSharedRoundedIcon color="primary" />
                <Typography variant="h6" fontWeight={700}>
                  Tus Sesiones Recientes
                </Typography>
              </Box>
              <Button
                size="small"
                onClick={() => navigate('/sessions')}
                sx={{ textTransform: 'none', fontWeight: 600 }}
              >
                Ver todas
              </Button>
            </Box>

            {statsLoading ? (
              <Stack spacing={1.5}>
                <Skeleton variant="rounded" height={58} />
                <Skeleton variant="rounded" height={58} />
                <Skeleton variant="rounded" height={58} />
              </Stack>
            ) : !stats?.userSessions.items.length ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                Aún no participas en ninguna sesión. Crea una nueva sesión o únete con un ID existente.
              </Typography>
            ) : (
              <List disablePadding>
                {stats.userSessions.items.slice(0, 5).map((session, idx) => (
                  <React.Fragment key={session.id}>
                    {idx > 0 && <Divider component="li" sx={{ my: 1 }} />}
                    <ListItem
                      disableGutters
                      secondaryAction={
                        <Button
                          size="small"
                          variant="outlined"
                          endIcon={<LaunchRoundedIcon fontSize="small" />}
                          onClick={() => navigate(`/workspace/${session.id}`)}
                          sx={{ textTransform: 'none', borderRadius: 2 }}
                        >
                          Abrir
                        </Button>
                      }
                    >
                      <ListItemText
                        primary={
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', pr: 8 }}>
                            <Typography variant="subtitle2" fontWeight={700}>
                              {session.nombre}
                            </Typography>
                            <Chip
                              size="small"
                              label={session.estado}
                              color={
                                session.estado === 'ACTIVA'
                                  ? 'success'
                                  : session.estado === 'ARCHIVADA'
                                  ? 'warning'
                                  : 'default'
                              }
                            />
                            <Chip size="small" variant="outlined" label={session.rol} />
                          </Box>
                        }
                        secondary={
                          <Typography variant="caption" color="text.secondary" display="block" sx={{ pr: 8 }}>
                            ID: {session.id} · {session.activeParticipantsCount} participantes activos
                          </Typography>
                        }
                      />
                    </ListItem>
                  </React.Fragment>
                ))}
              </List>
            )}
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Paper elevation={2} sx={{ p: 3, height: '100%', borderRadius: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
              <HistoryRoundedIcon color="secondary" />
              <Typography variant="h6" fontWeight={700}>
                Actividad Reciente en Salas
              </Typography>
            </Box>

            {statsLoading ? (
              <Stack spacing={1.5}>
                <Skeleton variant="rounded" height={58} />
                <Skeleton variant="rounded" height={58} />
                <Skeleton variant="rounded" height={58} />
              </Stack>
            ) : !stats?.recentActivity.length ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                No se han registrado cambios recientes en el historial.
              </Typography>
            ) : (
              <List disablePadding>
                {stats.recentActivity.slice(0, 5).map((item, idx) => (
                  <React.Fragment key={item.id}>
                    {idx > 0 && <Divider component="li" sx={{ my: 1 }} />}
                    <ListItem disableGutters>
                      <ListItemText
                        primary={
                          <Typography variant="body2" fontWeight={600}>
                            {item.detalleCambio}
                          </Typography>
                        }
                        secondary={
                          <Typography variant="caption" color="text.secondary">
                            Por {item.usuarioNombre} en <strong>{item.sesionNombre}</strong> ·{' '}
                            {new Date(item.createdAt).toLocaleString('es-MX')}
                          </Typography>
                        }
                      />
                    </ListItem>
                  </React.Fragment>
                ))}
              </List>
            )}
          </Paper>
        </Grid>
      </Grid>

      <CreateSessionModal
        open={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          void dispatch(fetchDashboardStats());
        }}
      />
    </Box>
  );
};

export default DashboardPage;
