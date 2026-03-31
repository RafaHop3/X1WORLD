import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { UserPlus, Mail, Lock, User } from 'lucide-react';
import { apiClient } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import './Auth.css';

export default function Register() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  const navigate = useNavigate();
  const setToken = useAuthStore((state) => state.setToken);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await apiClient.post('/auth/register', { username, email, password });
      setToken(res.data.access_token);
      navigate('/');
    } catch (err: any) {
      if (err.response?.data?.detail) {
        // FastAPI arrays of Pydantic validation errors
        if (Array.isArray(err.response.data.detail)) {
            setError(err.response.data.detail[0].msg);
        } else {
            setError(err.response.data.detail);
        }
      } else {
        setError('Ocorreu um erro ao conectar ao servidor.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <motion.div 
        className="auth-card"
        initial={{ opacity: 0, y: 20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
      >
        <div className="auth-header">
          <h2 className="auth-title">Novo Operador</h2>
          <p className="auth-subtitle">Crie suas credenciais para o X1WORLD</p>
        </div>

        <form className="auth-form" onSubmit={handleRegister}>
          {error && <div className="auth-error">{error}</div>}

          <div className="input-group">
            <label>Nome de Operador (Username)</label>
            <div className="input-wrapper">
              <User className="input-icon" size={18} />
              <input 
                type="text" 
                className="auth-input" 
                placeholder="Neo123"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="input-group">
            <label>E-mail</label>
            <div className="input-wrapper">
              <Mail className="input-icon" size={18} />
              <input 
                type="email" 
                className="auth-input" 
                placeholder="operador@x1world.net"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="input-group">
            <label>Senha de Segurança</label>
            <div className="input-wrapper">
              <Lock className="input-icon" size={18} />
              <input 
                type="password" 
                className="auth-input" 
                placeholder="Mín. 8 chars, 1 Maiúscula"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>

          <button type="submit" className="auth-button" disabled={loading}>
            {loading ? 'Cadastrando...' : <><UserPlus size={20} /> REGISTRAR ACESSO</>}
          </button>
        </form>

        <div className="auth-link">
          Já possui permissão? <Link to="/login">Inicie sessão aqui</Link>.
        </div>
      </motion.div>
    </div>
  );
}
