'use client';

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import {
  cognitoLogin,
  cognitoRegister,
  cognitoConfirm,
  cognitoGetCurrentSession,
  cognitoLogout,
  CognitoAuthResult,
} from '../services/cognitoService';
import { apiClient } from '../services/apiClient';

interface User {
  id: string;
  email: string;
  role: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string, captchaToken?: string) => Promise<void>;
  register: (email: string, password: string, captchaToken?: string) => Promise<void>;
  confirmSignUp: (email: string, code: string) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

function resultToUser(result: CognitoAuthResult): User {
  return {
    id: result.sub,
    email: result.email,
    role: result.groups.includes('admin') ? 'admin' : 'user',
  };
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    cognitoGetCurrentSession().then((result) => {
      if (result) {
        localStorage.setItem('idToken', result.idToken);
        setUser(resultToUser(result));
      }
      setLoading(false);
    });
  }, []);

  const login = async (email: string, password: string, captchaToken?: string) => {
    const result = await cognitoLogin(email, password, captchaToken);
    localStorage.setItem('idToken', result.idToken);
    setUser(resultToUser(result));
    // Sync user to backend DB
    try { await apiClient.post('/auth/sync', {}); } catch {}
  };

  const register = async (email: string, password: string, captchaToken?: string) => {
    await cognitoRegister(email, password, captchaToken);
  };

  const confirmSignUp = async (email: string, code: string) => {
    await cognitoConfirm(email, code);
  };

  const logout = () => {
    cognitoLogout();
    localStorage.removeItem('idToken');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        confirmSignUp,
        logout,
        isAuthenticated: !!user,
        isAdmin: user?.role === 'admin',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
