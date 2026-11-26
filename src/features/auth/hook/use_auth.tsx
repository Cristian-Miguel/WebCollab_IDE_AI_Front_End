import { useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { type RootState, type AppDispatch } from '../../../core/config/store';
import { type AuthUser, type AuthAction, AUTH_ACTION_TYPES } from '../context/auth_types';
import { logoutToken } from '../service/auth_service';
import { clearTokens } from '../../../core/config/jwt_manage';
import { closeAllActiveConnections } from '../../../core/config/socket';

/**
 * Hook personalizado para acceder y manipular el estado de autenticación de Redux.
 */
export const useAuth = () => {
  const dispatch: AppDispatch = useDispatch();
  
  // Accede al estado de Redux de forma sencilla (lee el slice 'auth')
  const { isAuthenticated, user, loading, error } = useSelector((state: RootState) => state.auth);

  /**
   * Ejecuta el flujo completo de cierre de sesión con bloque try / finally:
   * - Notifica al servidor (`POST /api/v1/auth/logout`)
   * - SIEMPRE ejecuta clearTokens, cierra conexiones activas de Socket.IO/Yjs,
   *   limpia storage local y despacha LOGOUT en Redux sin quedarse trabado.
   */
  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutToken();
    } catch {
      // No bloqueamos el cierre de sesión local aunque falle la petición de red o el token haya expirado
    } finally {
      try {
        closeAllActiveConnections();
      } catch {
        // Ignorar errores de cierre de sockets
      }
      try {
        localStorage.clear();
        sessionStorage.clear();
      } catch {
        // Ignorar errores de acceso a storage
      }
      clearTokens();
      dispatch({ type: AUTH_ACTION_TYPES.LOGOUT });
    }
  }, [dispatch]);
  
  /**
   * Despacha la acción de LOGIN_SUCCESS.
   */
  const loginSuccess = useCallback((loggedUser: AuthUser, accessToken: string) => {
    dispatch({ 
      type: AUTH_ACTION_TYPES.LOGIN_SUCCESS, 
      payload: { user: loggedUser, accessToken } 
    } as AuthAction);
  }, [dispatch]);

  /**
   * Actualiza los datos del usuario autenticado en Redux tras editar el perfil.
   */
  const updateAuthUser = useCallback((updatedUser: Partial<AuthUser>, accessToken?: string) => {
    dispatch({
      type: AUTH_ACTION_TYPES.UPDATE_USER,
      payload: { user: updatedUser, accessToken },
    } as AuthAction);
  }, [dispatch]);

  /**
   * Despacha una acción para establecer el estado de carga (loading).
   */
  const setLoading = useCallback((isLoading: boolean) => {
    dispatch({ type: AUTH_ACTION_TYPES.LOADING, payload: isLoading });
  }, [dispatch]);
  
  /**
   * Despacha una acción para establecer un mensaje de error.
   */
  const setError = useCallback((errorMessage: string | null) => {
    dispatch({ type: AUTH_ACTION_TYPES.ERROR, payload: errorMessage });
  }, [dispatch]);

  return {
    isAuthenticated,
    user,
    userRole: user?.role,
    loading,
    error,
    logout,
    loginSuccess,
    updateAuthUser,
    setLoading,
    setError,
    dispatch, 
  };
};
