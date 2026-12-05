import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '../types';
import { api, getStoredToken, setStoredToken } from '../services/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (identifier: string, password: string, portal?: string) => Promise<User>;
  loginWithToken: (token: string, user: User) => void;
  logout: () => void;
  isLogoutModalOpen: boolean;
  openLogoutModal: () => void;
  closeLogoutModal: () => void;
  confirmLogout: () => void;
  refreshUser: () => Promise<void>;
  updateUserAvatar: (avatar: string | null) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(getStoredToken());
  const [loading, setLoading] = useState<boolean>(true);

  const fetchCurrentUser = async () => {
    const existingToken = getStoredToken();
    if (!existingToken) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await api.auth.me();
      if (res.success && res.user) {
        const cachedAvatar = localStorage.getItem(`vivtron_user_avatar_${res.user.id}`);
        setUser({
          ...res.user,
          avatar: res.user.avatar || cachedAvatar || undefined
        });
      } else {
        setStoredToken(null);
        setToken(null);
        setUser(null);
      }
    } catch (err) {
      console.warn('Session verification failed:', err);
      setStoredToken(null);
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrentUser();
  }, []);

  const login = async (identifier: string, password: string, portal?: string): Promise<User> => {
    const res = await api.auth.login(identifier, password, portal);
    if (res.success && res.token && res.user) {
      setStoredToken(res.token);
      setToken(res.token);
      setUser(res.user);
      return res.user;
    }
    throw new Error('Authentication failed');
  };

  const loginWithToken = (token: string, user: User) => {
    setStoredToken(token);
    setToken(token);
    setUser(user);
  };

  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState<boolean>(false);

  const openLogoutModal = () => setIsLogoutModalOpen(true);
  const closeLogoutModal = () => setIsLogoutModalOpen(false);

  const logout = () => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    setIsLogoutModalOpen(false);
  };

  const confirmLogout = () => {
    logout();
  };

  const refreshUser = async () => {
    await fetchCurrentUser();
  };

  const updateUserAvatar = async (avatar: string | null) => {
    setUser(prev => prev ? { ...prev, avatar: avatar || undefined } : null);
    if (user?.id) {
      if (avatar) {
        localStorage.setItem(`vivtron_user_avatar_${user.id}`, avatar);
      } else {
        localStorage.removeItem(`vivtron_user_avatar_${user.id}`);
      }
    }
    try {
      await api.auth.updateProfilePhoto(avatar);
    } catch (e) {
      console.warn('Backend profile photo update error:', e);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        loginWithToken,
        logout,
        isLogoutModalOpen,
        openLogoutModal,
        closeLogoutModal,
        confirmLogout,
        refreshUser,
        updateUserAvatar
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
