import { useState, useEffect, useCallback } from 'react';
import { type User } from '../model/user_model';
import { getMyProfile } from '../service/user_service';
import { useAuth } from '../../auth/hook/use_auth';

export const useUser = () => {
  const { user: authUser, isAuthenticated } = useAuth();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUser = useCallback(async () => {
    if (!isAuthenticated && !authUser?.uuid) {
      setIsLoading(false);
      setError('Usuario no autenticado');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      const data = await getMyProfile();
      setUser(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al conectar con el servidor');
    } finally {
      setIsLoading(false);
    }
  }, [authUser?.uuid, isAuthenticated]);

  useEffect(() => {
    void fetchUser();
  }, [fetchUser]);

  return {
    user,
    setUser,
    isLoading,
    error,
    refetch: fetchUser,
  };
};
