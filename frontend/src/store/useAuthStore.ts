import { create } from 'zustand';

interface UserPayload {
  sub: string;
  username: string;
  exp: number;
}

interface AuthState {
  token: string | null;
  user: UserPayload | null;
  isAuthenticated: boolean;
  setToken: (token: string) => void;
  logout: () => void;
}

const decodeToken = (token: string | null): UserPayload | null => {
  if (!token) return null;
  try {
    const payloadInfo = token.split('.')[1];
    return JSON.parse(atob(payloadInfo));
  } catch (e) {
    return null;
  }
};

const initialToken = localStorage.getItem('x1w_token');
const initialUser = decodeToken(initialToken);

// Verificar expiração: se o token existir mas já estiver expirado, limpa-o.
const isTokenExpired = !!initialUser && (initialUser.exp * 1000 < Date.now());
if (isTokenExpired) {
  localStorage.removeItem('x1w_token');
}

export const useAuthStore = create<AuthState>((set) => ({
  token: isTokenExpired ? null : initialToken,
  user: isTokenExpired ? null : initialUser,
  isAuthenticated: !!initialToken && !isTokenExpired,
  
  setToken: (token: string) => {
    localStorage.setItem('x1w_token', token);
    set({ token, user: decodeToken(token), isAuthenticated: true });
  },
  
  logout: () => {
    localStorage.removeItem('x1w_token');
    set({ token: null, user: null, isAuthenticated: false });
  },
}));
