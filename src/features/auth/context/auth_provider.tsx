import React, { useMemo, useEffect, useCallback } from 'react';
import { Provider, useSelector, useDispatch } from 'react-redux';
import { store, type RootState, type AppDispatch } from '../../../core/config/store'; 
import { ThemeProvider } from '@mui/material/styles';
import { createCustomTheme } from '../../../core/config/theme_manage';
import { AuthContext } from './auth_context';
import { type AuthUser, AUTH_ACTION_TYPES } from './auth_types';
import { clearTokens } from '../../../core/config/jwt_manage';
import { closeAllActiveConnections } from '../../../core/config/socket';
import { restoreSession, logoutToken } from '../service/auth_service';

interface AppProvidersProps {
  children: React.ReactNode;
}

const theme = createCustomTheme();

const AuthContextProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const authState = useSelector((state: RootState) => state.auth);
    const dispatch = useDispatch<AppDispatch>();
    
    const loginSuccess = useCallback((user: AuthUser, accessToken: string) => {
        dispatch({
            type: AUTH_ACTION_TYPES.LOGIN_SUCCESS,
            payload: { user, accessToken },
        });
    }, [dispatch]);

    const logout = useCallback(async () => {
        try {
            await logoutToken();
        } catch {
            // Ignorar errores de red o token expirado durante logout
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
            dispatch({ type: AUTH_ACTION_TYPES.LOGOUT });
        }
    }, [dispatch]);

    useEffect(() => {
        let mounted = true;

        const handleSessionExpired = () => {
            try {
                closeAllActiveConnections();
                localStorage.clear();
                sessionStorage.clear();
            } catch {
                // ignore
            }
            clearTokens();
            dispatch({ type: AUTH_ACTION_TYPES.LOGOUT });
        };
        window.addEventListener('auth:session-expired', handleSessionExpired);

        void restoreSession()
            .then(({ user, accessToken }) => {
                if (mounted) loginSuccess(user, accessToken);
            })
            .catch(() => {
                clearTokens();
            })
            .finally(() => {
                if (mounted) dispatch({ type: AUTH_ACTION_TYPES.READY });
            });

        return () => {
            mounted = false;
            window.removeEventListener('auth:session-expired', handleSessionExpired);
        };
    }, [dispatch, loginSuccess]);
    
    const contextValue = useMemo(() => ({
        ...authState,
        dispatch,
        loginSuccess,
        logout,
        userRole: authState.user?.role || 'public', 
    }), [authState, dispatch, loginSuccess, logout]);

    return (
        <AuthContext.Provider value={contextValue}> 
            {children}
        </AuthContext.Provider>
    );
};

const AuthProvider: React.FC<AppProvidersProps> = ({ children }) => {
  return (
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <AuthContextProvider>
            {children} 
        </AuthContextProvider>
      </ThemeProvider>
    </Provider>
  );
};

export default AuthProvider;
