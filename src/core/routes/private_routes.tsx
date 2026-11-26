import { type ReactNode } from 'react';
import DashboardPage from '../../features/dashboard/DashboardPage';
import SettingsPage from '../../features/user/ui/page/setting_page';
import WorkspacePage from '../../features/ide/ui/page/workspace_page';
import SessionsPage from '../../features/dashboard/ui/page/sessions_page';

interface RouteConfig {
  path: string;
  element: ReactNode;
  name: string;
  index?: boolean;
}

export const PrivateRoutes: RouteConfig[] = [
  {
    name: 'Raíz / Dashboard',
    path: '/',
    index: true,
    element: <DashboardPage />,
  },
  {
    name: 'Home / Dashboard',
    path: '/home',
    element: <DashboardPage />,
  },
  {
    name: 'Panel de Control (Dashboard)',
    path: '/dashboard',
    element: <DashboardPage />,
  },
  {
    name: 'Sesiones Colaborativas Activas',
    path: '/sessions',
    element: <SessionsPage />,
  },
  {
    name: 'Configuración de Usuario',
    path: '/settings',
    element: <SettingsPage />,
  },
  {
    name: 'Perfil de Usuario',
    path: '/profile',
    element: <SettingsPage />,
  },
  {
    name: 'Unirse a Sesión (Workspace)',
    path: '/workspace',
    element: <WorkspacePage />,
  },
  {
    name: 'Espacio de Trabajo Colaborativo',
    path: '/workspace/:sessionId',
    element: <WorkspacePage />,
  },
];
