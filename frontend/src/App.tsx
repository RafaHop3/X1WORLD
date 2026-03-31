import { Outlet, Link, useLocation } from 'react-router-dom';
import { useAuthStore } from './store/useAuthStore';
import './App.css';

function App() {
  const location = useLocation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="app-container">
      <header className="app-header">
        <Link to="/" className="logo-container" style={{ textDecoration: 'none' }}>
          <h1 className="cyber-text">X1WORLD</h1>
          <span className="badge">GAMES</span>
        </Link>
        <nav className="app-nav">
          <Link to="/" className={`nav-link ${isActive('/') ? 'active' : ''}`}>
            Início
          </Link>
          <Link to="/flag-game" className={`nav-link ${isActive('/flag-game') ? 'active' : ''}`}>
            🌍 Bandeiras
          </Link>
          {isAuthenticated ? (
            <Link to="/dashboard" className={`nav-link ${isActive('/dashboard') ? 'active' : ''}`}>
              Dashboard
            </Link>
          ) : (
            <Link to="/login" className={`nav-link ${isActive('/login') ? 'active' : ''}`}>
              Entrar
            </Link>
          )}
        </nav>
      </header>

      <main className="main-content">
        <div className="glass-panel">
          <Outlet />
        </div>
      </main>

      <footer className="app-footer">
        <p>© 2026 X1WORLD — Arena de Jogos. All Systems Nominal.</p>
      </footer>
    </div>
  );
}

export default App;
