import React from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import App from '../App';
import Home from '../pages/Home';
import FlagGame from '../pages/FlagGame';
import Login from '../pages/Login';
import Register from '../pages/Register';
import Dashboard from '../pages/Dashboard';
import GameView from '../pages/GameView';
import WebRTCGameView from '../pages/WebRTCGameView';
import QuizGameView from '../pages/QuizGameView';

// Proteção de Rota
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, user } = useAuthStore((state) => ({
    isAuthenticated: state.isAuthenticated,
    user: state.user
  }));

  // Verifica se está autenticado e se o token não expirou
  const isTokenExpired = user && (user.exp * 1000 < Date.now());

  if (!isAuthenticated || isTokenExpired) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

export const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      {
        path: '',
        element: <Home />
      },
      {
        path: 'flag-game',
        element: <FlagGame />
      },
      {
        path: 'login',
        element: <Login />
      },
      {
        path: 'register',
        element: <Register />
      },
      {
        path: 'dashboard',
        element: (
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        )
      },
      {
        path: 'game/:roomId',
        element: (
          <ProtectedRoute>
            <GameView />
          </ProtectedRoute>
        )
      },
      {
        path: 'quiz-game/:roomId',
        element: (
          <ProtectedRoute>
            <QuizGameView />
          </ProtectedRoute>
        )
      },
      {
        path: 'rtc-game/:roomId',
        element: (
          <ProtectedRoute>
            <WebRTCGameView />
          </ProtectedRoute>
        )
      }
    ]
  }
]);
