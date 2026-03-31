import axios from 'axios';
import { useAuthStore } from '../store/useAuthStore';

// URL base do Backend FastAPI
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export const apiClient = axios.create({
  baseURL: API_URL,
  withCredentials: true, // Importante para enviar os Cookies (Refresh Token) automaticamente
});

// Interceptor de Requisição: Injetar o Access Token no Header
apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Interceptor de Resposta: Renovar token se der 401 Unauthorized
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    // Se o erro foi 401 e ainda não tentamos renovar (evitar loop infinito)
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        // Envia requisição para a rota de refresh (o Cookie é enviado automaticamente)
        const res = await axios.post(`${API_URL}/auth/refresh`, {}, { withCredentials: true });
        
        // Pega o novo token
        const newAccessToken = res.data.access_token;
        useAuthStore.getState().setToken(newAccessToken);
        
        // Refaz a requisição original que havia falhado, agora com o novo token
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        // Se o refresh token estiver inválido/expirado, força o logout
        useAuthStore.getState().logout();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }
    
    return Promise.reject(error);
  }
);
