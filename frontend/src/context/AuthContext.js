import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { jwtDecode } from 'jwt-decode';
import axios from 'axios';
import api, { API_URL } from '../services/api';
import { toast } from 'react-toastify';

const AuthContext = createContext();

export const IS_DEMO_MODE =
  String(process.env.REACT_APP_DEMO_MODE || 'true').toLowerCase() === 'true';

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe ser usado dentro de AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('accessToken'));
  const [loading, setLoading] = useState(true);
  const [serverWaking, setServerWaking] = useState(false);
  const [serverReady, setServerReady] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const clearSession = useCallback(() => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  // Precalentar backend y detectar cold start de capa gratuita (Render ~30s)
  useEffect(() => {
    let active = true;
    const slowTimer = setTimeout(() => {
      if (active) setServerWaking(true);
    }, 1500);

    axios
      .get(`${API_URL}/health/`, { timeout: 65000 })
      .then(() => {
        if (active) {
          setServerReady(true);
          setServerWaking(false);
        }
      })
      .catch(() => {
        if (active) setServerWaking(false);
      })
      .finally(() => {
        clearTimeout(slowTimer);
      });

    return () => {
      active = false;
      clearTimeout(slowTimer);
    };
  }, []);

  const verifyToken = useCallback(async () => {
    try {
      const response = await api.get('/auth/verify/');
      setUser(response.data.user);
      setToken(localStorage.getItem('accessToken'));
      return true;
    } catch (error) {
      clearSession();
      return false;
    }
  }, [clearSession]);

  useEffect(() => {
    let mounted = true;

    const bootstrapAuth = async () => {
      const storedAccess = localStorage.getItem('accessToken');
      const storedRefresh = localStorage.getItem('refreshToken');

      if (!storedAccess && !storedRefresh) {
        if (mounted) setLoading(false);
        return;
      }

      try {
        let accessValid = false;
        if (storedAccess) {
          try {
            const decoded = jwtDecode(storedAccess);
            accessValid = decoded.exp * 1000 > Date.now() + 5000;
          } catch (e) {
            accessValid = false;
          }
        }

        if (!accessValid && storedRefresh) {
          const refreshRes = await axios.post(`${API_URL}/auth/token/refresh/`, {
            refresh: storedRefresh,
          });
          if (refreshRes.data?.access) {
            localStorage.setItem('accessToken', refreshRes.data.access);
            setToken(refreshRes.data.access);
          }
          if (refreshRes.data?.refresh) {
            localStorage.setItem('refreshToken', refreshRes.data.refresh);
          }
          accessValid = Boolean(refreshRes.data?.access);
        }

        if (accessValid) {
          await verifyToken();
        } else {
          clearSession();
        }
      } catch (error) {
        clearSession();
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    bootstrapAuth();

    const handleTokenRefreshed = (event) => {
      if (event.detail?.access) {
        setToken(event.detail.access);
      }
    };

    const handleSessionExpired = () => {
      clearSession();
      navigate('/login');
    };

    window.addEventListener('taroca:token-refreshed', handleTokenRefreshed);
    window.addEventListener('taroca:session-expired', handleSessionExpired);

    return () => {
      mounted = false;
      window.removeEventListener('taroca:token-refreshed', handleTokenRefreshed);
      window.removeEventListener('taroca:session-expired', handleSessionExpired);
    };
  }, [clearSession, navigate, verifyToken]);

  const login = async (email, password) => {
    try {
      const response = await api.post('/auth/login/', { email, password }, { timeout: 65000 });
      const { access, refresh, user: userData } = response.data;

      localStorage.setItem('accessToken', access);
      localStorage.setItem('refreshToken', refresh);
      setToken(access);
      setUser(userData);
      setServerReady(true);
      setServerWaking(false);
      queryClient.clear();

      toast.success(`Bienvenido, ${userData.nombre}`);
      const targetRoute = userData?.rol === 'trabajador' ? '/dashboard' : '/';
      navigate(targetRoute);

      return { success: true, user: userData };
    } catch (error) {
      const message =
        error.response?.data?.detail ||
        'Credenciales incorrectas o servidor no disponible';
      toast.error(message);
      return { success: false, error: message };
    }
  };

  const demoLogin = async (role = 'cliente') => {
    try {
      const response = await api.post('/auth/demo-login/', { role }, { timeout: 65000 });
      const { access, refresh, user: userData } = response.data;

      localStorage.setItem('accessToken', access);
      localStorage.setItem('refreshToken', refresh);
      setToken(access);
      setUser(userData);
      setServerReady(true);
      setServerWaking(false);
      queryClient.clear();

      toast.success(`Sesión demo iniciada como ${userData.nombre} (${userData.rol})`);
      const targetRoute = userData?.rol === 'trabajador' ? '/dashboard' : '/mis-solicitudes';
      navigate(targetRoute);

      return { success: true, user: userData };
    } catch (error) {
      const message =
        error.response?.data?.detail ||
        'No se pudo iniciar la sesión demo. Intenta nuevamente en unos segundos.';
      toast.error(message);
      return { success: false, error: message };
    }
  };

  const register = async (userData, options = {}) => {
    try {
      const response = await api.post('/auth/register/', userData);
      const newUser = response.data.user || response.data;
      const access = response.data.tokens?.access || response.data.access;
      const refresh = response.data.tokens?.refresh || response.data.refresh;

      if (access && refresh) {
        localStorage.setItem('accessToken', access);
        localStorage.setItem('refreshToken', refresh);
        setToken(access);
      }
      setUser(newUser);
      queryClient.clear();

      toast.success('Cuenta creada exitosamente');
      if (!options.skipNavigate) {
        const targetRoute = newUser?.rol === 'trabajador' ? '/dashboard' : '/';
        navigate(targetRoute);
      }

      return { success: true, user: newUser };
    } catch (error) {
      const data = error.response?.data;
      const message =
        data?.email?.[0] ||
        data?.password?.[0] ||
        data?.rol?.[0] ||
        data?.detail ||
        'Error al registrar usuario';
      toast.error(message);
      return { success: false, error: message };
    }
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem('refreshToken');
    if (refreshToken) {
      try {
        await api.post('/auth/logout/', { refresh_token: refreshToken });
      } catch (error) {
        // Ignorar fallo si ya expiró
      }
    }
    clearSession();
    toast.info('Sesión cerrada');
    navigate('/');
  };

  const updateUser = (userData) => {
    setUser((prevUser) => ({ ...prevUser, ...userData }));
  };

  const updateUserProfile = async (userData) => {
    try {
      const isFormData = userData instanceof FormData;
      const response = await api.patch('/usuarios/update_profile/', userData, {
        headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
      });
      setUser((prevUser) => ({ ...prevUser, ...response.data }));
      return { success: true, user: response.data };
    } catch (error) {
      const message = error.response?.data?.detail || 'No se pudo actualizar el perfil';
      toast.error(message);
      return { success: false, error: message };
    }
  };

  const value = {
    user,
    token,
    loading,
    serverWaking,
    serverReady,
    isDemoMode: IS_DEMO_MODE,
    login,
    demoLogin,
    register,
    verifyToken,
    logout,
    updateUser,
    updateUserProfile,
    isAuthenticated: Boolean(user),
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
