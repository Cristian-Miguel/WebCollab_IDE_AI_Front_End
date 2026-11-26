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
  Divider,
  Chip,
  List,
  ListItem,
  ListItemText,
  Skeleton,
  Alert,
  Stack,
} from '@mui/material';
import AddBoxRoundedIcon from '@mui/icons-material/AddBoxRounded';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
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
  const { user } = useAuth();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { stats, statsLoading, statsError } = useAppSelector((state) => state.dashboard);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    void dispatch(fetchDashboardStats());
  }, [dispatch]);

  const activeCount = stats?.sessionsSummary.activas ?? 0;
  const archivedCount = stats?.sessionsSummary.archivadas ?? 0;
  const closedCount = stats?.sessionsSummary.cerradas ?? 0;
  const totalSessions = stats?.sessionsSummary.total ?? 0;

  const userOwnedCount = stats?.userSessions.totalOwned ?? 0;
  const userParticipatingCount = stats?.userSessions.totalParticipating ?? 0;

  const aiTotalGlobal = stats?.aiSuggestions.totalGlobal ?? 0;
  const aiTotalUser = stats?.aiSuggestions.totalUser ?? 0;

  return (
    <Box sx={{ p: { xs: 1, md: 2 }, maxWidth: 1280, width: '100%', mx: 'auto', flexGrow: 1 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4, flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h4" fontWeight={750} gutterBottom>
            Panel de Control
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Bienvenido, {user?.email || 'Desarrollador'}. Métricas en tiempo real y gestión de tus sesiones colaborativas.
          </Typography>
        </Box>
        <Button
          variant="contained"
          color="primary"
          size="large"
          startIcon={<AddBoxRoundedIcon />}
          onClick={() => setIsModalOpen(true)}
          sx={{ borderRadius: 2, px: 3, py: 1.2, fontWeight: 600, textTransform: 'none' }}
        >
          Nueva Sesión Colaborativa
        </Button>
      </Box>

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

      {/* Tarjetas de métricas reales desde PostgreSQL */}
      <Grid container spacing={3} sx={{ mb: 4 }} alignItems="stretch">
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper elevation={2} sx={{ p: 3, height: '100%', borderRadius: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1.5, bgcolor: 'primary.light', color: 'primary.main', borderRadius: 2, display: 'flex' }}>
              <GroupsRoundedIcon fontSize="large" />
            </Box>
            <Box sx={{ flexGrow: 1 }}>
              <Typography variant="caption" color="text.secondary">
                Sesiones en Plataforma ({totalSessions} total)
              </Typography>
              {statsLoading ? (
                <Skeleton variant="text" width={160} height={32} />
              ) : (
                <Typography variant="h6" fontWeight={700}>
                  {activeCount} Activas · {archivedCount} Archivadas
                </Typography>
              )}
              {!statsLoading && closedCount > 0 && (
                <Typography variant="caption" color="text.secondary">
                  {closedCount} cerradas por inactividad
                </Typography>
              )}
            </Box>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Paper elevation={2} sx={{ p: 3, height: '100%', borderRadius: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1.5, bgcolor: 'secondary.light', color: 'secondary.main', borderRadius: 2, display: 'flex' }}>
              <FolderSharedRoundedIcon fontSize="large" />
            </Box>
            <Box sx={{ flexGrow: 1 }}>
              <Typography variant="caption" color="text.secondary">
                Tus Sesiones Colaborativas
              </Typography>
              {statsLoading ? (
                <Skeleton variant="text" width={160} height={32} />
              ) : (
                <Typography variant="h6" fontWeight={700}>
                  {userParticipatingCount} Participaciones ({userOwnedCount} propias)
                </Typography>
              )}
            </Box>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Paper elevation={2} sx={{ p: 3, height: '100%', borderRadius: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1.5, bgcolor: 'success.light', color: 'success.main', borderRadius: 2, display: 'flex' }}>
              <AutoAwesomeRoundedIcon fontSize="large" />
            </Box>
            <Box sx={{ flexGrow: 1 }}>
              <Typography variant="caption" color="text.secondary">
                Sugerencias de IA Generadas
              </Typography>
              {statsLoading ? (
                <Skeleton variant="text" width={160} height={32} />
              ) : (
                <Typography variant="h6" fontWeight={700}>
                  {aiTotalGlobal} Globales ({aiTotalUser} tuyas)
                </Typography>
              )}
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Gráficas con series reales desde PostgreSQL */}
      <Grid container spacing={3} sx={{ mb: 4 }} alignItems="stretch">
        <Grid size={{ xs: 12, lg: 7 }}>
          <Paper elevation={2} sx={{ p: 3, height: '100%', borderRadius: 3 }}>
            <DashboardActivityChart
              data={stats?.weeklyActivitySeries ?? []}
              loading={statsLoading}
            />
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Paper elevation={2} sx={{ p: 3, height: '100%', borderRadius: 3 }}>
            <DashboardLanguageChart
              data={stats?.languageDistributionSeries ?? []}
              loading={statsLoading}
            />
          </Paper>
        </Grid>
      </Grid>

      {/* Sesiones del usuario y Actividad Reciente */}
      <Grid container spacing={3} sx={{ mb: 4 }} alignItems="stretch">
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper elevation={2} sx={{ p: 3, height: '100%', borderRadius: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
              <FolderSharedRoundedIcon color="primary" />
              <Typography variant="h6" fontWeight={700}>
                Tus Sesiones Recientes
              </Typography>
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
                {stats.userSessions.items.map((session, idx) => (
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

      <Card elevation={2} sx={{ borderRadius: 3, p: 2, textAlign: 'center', bgcolor: 'background.paper' }}>
        <CardContent sx={{ py: 4 }}>
          <GroupsRoundedIcon sx={{ fontSize: 56, color: 'text.secondary', mb: 1.5 }} />
          <Typography variant="h5" fontWeight={700} gutterBottom>
            Comienza o únete a una colaboración
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 500, mx: 'auto', mb: 3 }}>
            Crea una sesión de programación colaborativa o ingresa el ID de una sesión existente (máximo 4 usuarios simultáneos).
          </Typography>
          <CardActions sx={{ justifyContent: 'center', mb: 2 }}>
            <Button
              variant="contained"
              size="medium"
              startIcon={<AddBoxRoundedIcon />}
              onClick={() => setIsModalOpen(true)}
              sx={{ borderRadius: 2, px: 3, textTransform: 'none' }}
            >
              Crear Nueva Sesión
            </Button>
          </CardActions>

          <Divider sx={{ my: 3 }}>o únete con un ID existente</Divider>

          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
            <JoinSessionButton showInput />
          </Box>
        </CardContent>
      </Card>

      <CreateSessionModal open={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </Box>
  );
};

export default DashboardPage;
