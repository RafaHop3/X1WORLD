import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, Target, ArrowLeft } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import './QuizGameView.css';

interface QuizState {
  room_id: string;
  game_id: string;
  country_name: string;
  flag_url: string;
  options: string[];
  round_number: number;
  total_rounds: number;
  scores: Record<string, number>;
  status: string;
}

export default function QuizGameView() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const token = useAuthStore((state) => state.token);
  const me = useAuthStore((state) => state.user);
  
  const [gameState, setGameState] = useState<QuizState | null>(null);
  const [lastAction, setLastAction] = useState<string | null>(null); // 'correct' | 'wrong'
  const [answered, setAnswered] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  
  const ws = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!token || !roomId) return;
    
    const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace('http', 'ws');
    const wsUrl = `${baseUrl}/ws/game/${roomId}?token=${token}`;
    
    ws.current = new WebSocket(wsUrl);

    ws.current.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data);
        console.log('[QUIZ WS]', data);
        
        switch (data.event) {
          case 'game_started':
            setGameState(data.state);
            break;
          case 'correct_answer':
            if (data.user_id === me?.sub) {
              setLastAction('correct');
              setAnswered(true);
            }
            // Update scores in state
            setGameState(prev => prev ? { 
                ...prev, 
                scores: { ...prev.scores, [data.user_id]: data.score } 
            } : prev);
            break;
          case 'wrong_answer':
            if (data.user_id === me?.sub) {
              setLastAction('wrong');
              setAnswered(true);
            }
            break;
          case 'next_round':
            setLastAction(null);
            setAnswered(false);
            setGameState(prev => prev ? {
              ...prev,
              round_number: data.round,
              flag_url: data.flag_url,
              options: data.options
            } : prev);
            break;
          case 'game_over':
            setWinner(data.winner_id);
            setGameState(prev => prev ? { ...prev, status: 'finished' } : prev);
            break;
        }
      } catch (e) {
        console.error("Message error", e);
      }
    };

    return () => ws.current?.close();
  }, [roomId, token, me]);

  const handleGuess = (name: string) => {
    if (answered || !ws.current) return;
    ws.current.send(JSON.stringify({
      action_type: 'guess',
      nonce: crypto.randomUUID(),
      timestamp: Date.now(),
      name: name
    }));
  };

  if (!gameState) {
    return (
      <div className="quiz-container" style={{ justifyContent: 'center' }}>
        <motion.div animate={{ scale: [1, 1.1, 1] }} transition={{ repeat: Infinity }}>
          <Target size={64} color="var(--primary)" />
        </motion.div>
        <h2 className="arena-title" style={{ marginTop: '2rem' }}>ENTRANDO NA ARENA...</h2>
      </div>
    );
  }

  const myId = me?.sub || '';
  const enemyId = Object.keys(gameState.scores).find(id => id !== myId) || '';
  const myScore = gameState.scores[myId] || 0;
  const enemyScore = gameState.scores[enemyId] || 0;

  return (
    <div className="quiz-container">
      <header className="quiz-header">
        <button className="logout-btn" onClick={() => navigate('/dashboard')} style={{ padding: '0.4rem 0.8rem' }}>
          <ArrowLeft size={16} /> SAIR
        </button>
        <div className="arena-title">QUIZ PvP ARENA</div>
        <div className="round-counter">RODADA {gameState.round_number} / 10</div>
      </header>

      <main className="quiz-main">
        <AnimatePresence mode="wait">
          <motion.div 
            key={gameState.flag_url}
            className={`flag-card ${lastAction === 'wrong' ? 'shake' : ''}`}
            initial={{ y: 20, opacity: 0, rotateX: 45 }}
            animate={{ y: 0, opacity: 1, rotateX: 0 }}
            exit={{ y: -20, opacity: 0, rotateX: -45 }}
            transition={{ type: 'spring', damping: 15 }}
          >
            <img src={gameState.flag_url} alt="Flag" className="flag-img" />
            
            {/* Action Feedback Overlays */}
            <AnimatePresence>
              {lastAction === 'correct' && (
                <motion.div className="feedback-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <div style={{ color: '#00FF85', fontSize: '5rem', fontWeight: 900, textShadow: '0 0 30px #00FF85' }}>CORRETO!</div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </AnimatePresence>

        <div className="options-grid">
          {gameState.options.map((opt) => (
            <button
              key={opt}
              disabled={answered || gameState.status === 'finished'}
              className={`option-btn ${answered && opt === gameState.country_name ? 'correct' : ''}`}
              onClick={() => handleGuess(opt)}
            >
              {opt.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="pvp-stats">
          <div className="player-stat-card me">
            <span className="stat-label">VOCÊ</span>
            <span className="stat-score">{myScore}</span>
          </div>
          <div className="player-stat-card enemy">
            <span className="stat-label">OPONENTE</span>
            <span className="stat-score">{enemyScore}</span>
          </div>
        </div>
      </main>

      {/* Game Over Overlay */}
      <AnimatePresence>
        {gameState.status === 'finished' && (
          <motion.div 
            className="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <motion.div 
              className="overlay-content"
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
            >
              <Trophy size={80} color="var(--primary)" style={{ marginBottom: '1rem' }} />
              <h1 className={`victory-title ${winner === myId ? 'win' : 'loss'}`}>
                {winner === myId ? 'CAMPEÃO DA ARENA' : (winner ? 'DERROTA TÁTICA' : 'EMPATE')}
              </h1>
              <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>
                Placar Final: {myScore} vs {enemyScore}
              </p>
              <button className="return-btn" onClick={() => navigate('/dashboard')}>Retornar ao Dashboard</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
