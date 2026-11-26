import React, { useState } from 'react';
import { AppBar, Toolbar, Typography, IconButton, Box, Button, Menu, MenuItem, Avatar } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import AccountCircle from '@mui/icons-material/AccountCircle';
import { useAuth } from '../../features/auth/hook/use_auth';
import { useNavigate } from 'react-router-dom';
import MenuSideBar from './menu_side_bar';
import { clearTokens } from '../config/jwt_manage';
import { closeAllActiveConnections } from '../config/socket';

const Header: React.FC = () => {
  const { user, logout, userRole } = useAuth();
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleMenu = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = async () => {
    handleClose();
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      try {
        closeAllActiveConnections();
      } catch {
        // ignore
      }
      try {
        localStorage.clear();
        sessionStorage.clear();
      } catch {
        // ignore
      }
      clearTokens();
      setIsLoggingOut(false);
      navigate('/login', { replace: true });
    }
  };

  const handleProfileClick = () => {
    handleClose();
    navigate('/settings');
  };

  const handleBrandClick = () => {
    navigate('/dashboard');
  };

  return (
    <AppBar position="static">
      <Toolbar>
        {/* Botón para Abrir Sidebar (Menú Principal) */}
        <IconButton
          size="large"
          edge="start"
          color="inherit"
          aria-label="menu"
          sx={{ mr: 2 }}
          onClick={() => setIsSidebarOpen(true)}
        >
          <MenuIcon />
        </IconButton>

        {/* Logo/Nombre de la Aplicación */}
        <Typography
          variant="h6"
          component="div"
          onClick={handleBrandClick}
          sx={{ flexGrow: 1, cursor: 'pointer', fontWeight: 700 }}
        >
          Nexo · {userRole ? userRole.toUpperCase() : 'IDE'} Dashboard
        </Typography>

        {/* Menú de Usuario */}
        {user ? (
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Button color="inherit" onClick={handleMenu} sx={{ textTransform: 'none' }}>
              {user.email}
            </Button>
            <IconButton
              size="large"
              aria-label="account of current user"
              aria-controls="menu-appbar"
              aria-haspopup="true"
              onClick={handleMenu}
              color="inherit"
            >
              {user.profileImageUrl ? (
                <Avatar src={user.profileImageUrl} alt={user.email} sx={{ width: 32, height: 32 }} />
              ) : (
                <AccountCircle />
              )}
            </IconButton>
            <Menu
              id="menu-appbar"
              anchorEl={anchorEl}
              anchorOrigin={{
                vertical: 'top',
                horizontal: 'right',
              }}
              keepMounted
              transformOrigin={{
                vertical: 'top',
                horizontal: 'right',
              }}
              open={Boolean(anchorEl)}
              onClose={handleClose}
            >
              <MenuItem onClick={handleProfileClick}>Mi Perfil</MenuItem>
              <MenuItem onClick={handleLogout} disabled={isLoggingOut}>
                {isLoggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
              </MenuItem>
            </Menu>
          </Box>
        ) : (
          <Button color="inherit" onClick={() => navigate('/login')}>
            Login
          </Button>
        )}
      </Toolbar>
      
      {/* Sidebar (Drawer) */}
      <MenuSideBar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
    </AppBar>
  );
};

export default Header;
