import { useCallback, useEffect, useState } from 'react';
import { AuthService } from '../services/AuthService';
import type { AuthUser } from '../types/auth';

export function useAuth() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    AuthService.restoreSession()
      .then(setCurrentUser)
      .finally(() => setLoading(false));
  }, []);

  const signup = useCallback(
    async (fullName: string, age: number, username: string, password: string) => {
      const result = await AuthService.signup(fullName, age, username, password);
      if (result.success && result.user) setCurrentUser(result.user);
      return result;
    },
    []
  );

  const login = useCallback(async (username: string, password: string) => {
    const result = await AuthService.login(username, password);
    if (result.success && result.user) setCurrentUser(result.user);
    return result;
  }, []);

  const logout = useCallback(() => {
    AuthService.logout();
    setCurrentUser(null);
  }, []);

  return { currentUser, loading, signup, login, logout };
}
