import { createContext, useContext, useState, useEffect } from 'react';
import api from '../utils/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('brand-os-token');
    const savedUser = localStorage.getItem('brand-os-user');

    if (token && savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem('brand-os-token');
        localStorage.removeItem('brand-os-user');
      }
    }
    setLoading(false);
  }, []);

  const loginWithGoogle = async (credential) => {
    const res = await api.post('/auth/google', { credential });
    const { token, user: userData } = res.data;
    localStorage.setItem('brand-os-token', token);
    localStorage.setItem('brand-os-user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const devLogin = async () => {
    const res = await api.post('/auth/dev-login');
    const { token, user: userData } = res.data;
    localStorage.setItem('brand-os-token', token);
    localStorage.setItem('brand-os-user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const logout = () => {
    localStorage.removeItem('brand-os-token');
    localStorage.removeItem('brand-os-user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, loginWithGoogle, devLogin, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
