import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { LogOut, Swords, Globe, Loader2, StopCircle } from 'lucide-react';
import { apiClient } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import MetaGame from '../components/MetaGame';
import './Dashboard.css';

export default function Dashboard() {
  const [matchType, setMatchType] = useState<'combat' | 'quiz' | 'rtc'>('combat');
  const [inQueue, setInQueue] = useState(false);
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<{xp: number, level: number} | null>(null);
  
  const logout = useAuthStore((state) => state.logout);
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch (e) {
      console.error(e);
    } finally {
      logout();
      navigate('/login');
    }
  };

  const joinQueue = async () => {
    setLoading(true);
    try {
      const res = await apiClient.post('/matchmaking/queue', { match_type: matchType });
      if (res.data.in_queue) {
        setInQueue(true);
        if (res.data.paired) {
          if (res.data.room_id.startsWith('rtc_')) {
            navigate(`/rtc-game/${res.data.room_id}`);
          } else if (res.data.room_id.startsWith('quiz_')) {
            navigate(`/quiz-game/${res.data.room_id}`);
          } else {
            navigate(`/game/${res.data.room_id}`);
          }
        }
      }
    } catch (e) {
      console.error('Failed to join queue', e);
    } finally {
      setLoading(false);
    }
  };

  const leaveQueue = async () => {
    try {
      await apiClient.delete('/matchmaking/queue');
      setInQueue(false);
    } catch (e) {
      console.error('Failed to leave queue', e);
    }
  };

  // Status Polling when in queue
  useEffect(() => {
    let intervalId: any;

    const checkStatus = async () => {
      try {
        const res = await apiClient.get('/matchmaking/status');
        if (res.data.paired && res.data.room_id) {
          clearInterval(intervalId);
          if (res.data.room_id.startsWith('rtc_')) {
            navigate(`/rtc-game/${res.data.room_id}`);
          } else if (res.data.room_id.startsWith('quiz_')) {
            navigate(`/quiz-game/${res.data.room_id}`);
          } else {
            navigate(`/game/${res.data.room_id}`);
          }
        } else if (!res.data.in_queue) {
          // Servidor nos removeu da fila acidentalmente
          setInQueue(false);
          clearInterval(intervalId);
        }
      } catch (e) {
        console.error('Failed polling', e);
      }
    };

    if (inQueue) {
      intervalId = setInterval(checkStatus, 2000);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [inQueue, navigate]);

  // Fetch Profile Data
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await apiClient.get('/meta/profile');
        setProfile(res.data.profile);
      } catch (e) {
        console.error("Failed to fetch profile", e);
      }
    };
    fetchProfile();
  }, []);

  const xpNextLevel = 1000;
  const xpCurrent = profile ? profile.xp % xpNextLevel : 0;
  const progressPercent = (xpCurrent / xpNextLevel) * 100;

  return (
    <motion.div 
      className="dashboard-container"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      <header className="dashboard-header">
        <div className="user-info-section">
          <h2 className="welcome-text">
            BEM-VINDO, <span>{user?.username?.toUpperCase() || 'OPERADOR'}</span>
          </h2>
          {profile && (
            <div className="xp-container">
              <div className="level-badge">LVL {profile.level}</div>
              <div className="xp-bar-bg">
                <motion.div 
                  className="xp-bar-fill"
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPercent}%` }}
                  transition={{ duration: 1, ease: "easeOut" }}
                />
              </div>
              <span className="xp-text">{xpCurrent} / {xpNextLevel} XP</span>
            </div>
          )}
        </div>
        <button onClick={handleLogout} className="logout-btn">
          <LogOut size={16} /> Desconectar
        </button>
      </header>

      <div className="matchmaking-section">
        <h3 className="section-title">SELECIONE SUA ARENA</h3>
        <div className="games-grid-mini">
          {/* Jogo 1: Combate Tático */}
          <div 
            className={`mini-game-card ${matchType === 'combat' ? 'active' : ''}`}
            onClick={() => !inQueue && setMatchType('combat')}
          >
            <div className="mg-icon"><Swords size={24} /></div>
            <div className="mg-info">
              <h4>Combate Tático</h4>
              <p>Turn-based PvP</p>
            </div>
          </div>

          {/* Jogo 2: Quiz PvP */}
          <div 
            className={`mini-game-card ${matchType === 'quiz' ? 'active' : ''}`}
            onClick={() => !inQueue && setMatchType('quiz')}
          >
            <div className="mg-icon" style={{ background: 'var(--secondary)' }}><Globe size={24} /></div>
            <div className="mg-info">
              <h4>Quiz PvP</h4>
              <p>Flags Arena</p>
            </div>
          </div>

          {/* Jogo 3: Batalha Global */}
          <div 
            className={`mini-game-card ${matchType === 'rtc' ? 'active' : ''}`}
            onClick={() => !inQueue && setMatchType('rtc')}
          >
            <div className="mg-icon" style={{ background: 'var(--accent)' }}><Globe size={24} /></div>
            <div className="mg-info">
              <h4>Batalha Global</h4>
              <p>P2P Real-time</p>
            </div>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {!inQueue ? (
            <motion.button 
              key="find"
              className="find-match-btn"
              onClick={joinQueue}
              disabled={loading}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
            >
              {loading ? 'CONECTANDO...' : 'PROCURAR PARTIDA X1'}
            </motion.button>
          ) : (
            <motion.div 
              key="queue"
              className="queue-status"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
            >
              <Loader2 size={48} className="loader-circle" />
              <h3>Buscando oponente na rede...</h3>
              <button className="cancel-queue" onClick={leaveQueue}>
                <StopCircle size={14} style={{ display: 'inline', marginRight: 4 }}/>
                Cancelar Busca
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div style={{ marginTop: '3rem', width: '100%', maxWidth: '1000px' }}>
        <MetaGame />
      </div>
    </motion.div>
  );
}
