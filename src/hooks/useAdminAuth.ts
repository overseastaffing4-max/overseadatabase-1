// src/hooks/useAdminAuth.ts
import { useState, useEffect, useCallback } from 'react';
import { AdminUser } from '../types/admin';
import { adminService } from '../services/adminService';
import { auditService } from '../services/auditService';
import { MESSAGES } from '../utils/messages';
import { getUserFriendlyErrorMessage } from '../utils/errorHandler';

export function useAdminAuth() {
  const [admin, setAdmin] = useState<AdminUser | null>(() => adminService.getSession());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => !!adminService.getSession());
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const current = adminService.getSession();
    if (current) {
      setAdmin(current);
      setIsAuthenticated(true);
    }
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.login(email, password);
      if (res.success && res.admin) {
        setAdmin(res.admin);
        setIsAuthenticated(true);
        setError(null);
        await auditService.logLogin(res.admin.email);
        return true;
      } else {
        setError(res.error || MESSAGES.ERROR.INVALID_CREDENTIALS);
        return false;
      }
    } catch (err: any) {
      setError(getUserFriendlyErrorMessage(err, MESSAGES.ERROR.UNKNOWN));
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    if (admin?.email) {
      auditService.logLogout(admin.email).catch(console.error);
    }
    adminService.logout();
    setAdmin(null);
    setIsAuthenticated(false);
    setError(null);
  }, [admin]);

  return {
    admin,
    isAuthenticated,
    loading,
    error,
    login,
    logout,
    setError,
  };
}
