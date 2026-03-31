import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Trophy, History, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { apiClient } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import '../pages/MetaGame.css';

interface MatchRecord {
  id: string;
  room_id: string;
  match_type: string;
  player1_id: string;
  player2_id: string;
  status: string;
  winner_id: string | null;
  created_at: string;
}

interface LeaderboardRecord {
  user_id: string;
  username: string;
  wins: number;
  xp: number;
  level: number;
}

export default function MetaGame() {
  const [history, setHistory] = useState<MatchRecord[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRecord[]>([]);
  const [loading, setLoading] = useState(true);
  
  const me = useAuthStore((state) => state.user);

  useEffect(() => {
    const fetchMeta = async () => {
      try {
        const [histRes, leadRes] = await Promise.all([
          apiClient.get('/meta/history'),
          apiClient.get('/meta/leaderboard')
        ]);
        setHistory(histRes.data.history);
        setLeaderboard(leadRes.data.leaderboard);
      } catch (e) {
        console.error('Failed to fetch meta data', e);
      } finally {
        setLoading(false);
      }
    };
    
    fetchMeta();
  }, []);

  if (loading) return null;

  return (
    <motion.div 
      className="meta-container"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2, duration: 0.5 }}
    >
      <div className="meta-grid">
        {/* Histórico de Partidas */}
        <div className="meta-card">
          <h3><History size={20} /> Seu Histórico de Batalhas</h3>
          <div className="meta-list">
            {history.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>Nenhuma batalha registrada.</p>
            ) : (
              history.map((match) => {
                const isWin = match.winner_id === me?.sub;
                const isDraw = match.status === 'finished' && !match.winner_id;
                const label = isWin ? 'VITÓRIA' : (isDraw ? 'EMPATE' : 'DERROTA');
                const cssClass = isWin ? 'history-win' : 'history-loss';
                
                return (
                  <div key={match.id} className={`meta-item ${match.status === 'finished' ? cssClass : ''}`}>
                    <div>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {new Date(match.created_at).toLocaleDateString()}
                      </span>
                      <div style={{ fontWeight: 600 }}>{match.match_type.toUpperCase()} MATCH</div>
                    </div>
                    {match.status === 'finished' ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, color: isWin ? 'var(--primary)' : 'var(--secondary)' }}>
                        {label} {isWin ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                      </div>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>CANCELADA</span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Leaderboard Global */}
        <div className="meta-card">
          <h3><Trophy size={20} /> Hall da Fama (Leaderboard)</h3>
          <div className="meta-list">
            {leaderboard.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>Nenhum vencedor registrado ainda.</p>
            ) : (
              leaderboard.map((player, index) => {
                const isMe = player.user_id === me?.sub;
                const topClass = index < 3 ? `top-${index + 1}` : '';
                
                return (
                  <div key={player.user_id} className="meta-item" style={isMe ? { background: 'rgba(0, 240, 255, 0.1)', border: '1px solid var(--border-neon)' } : {}}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <span className={`leaderboard-rank ${topClass}`}>#{index + 1}</span>
                      <span style={{ fontWeight: isMe ? 700 : 500, color: isMe ? 'var(--primary)' : 'var(--text-main)' }}>
                        {player.username} {isMe && '(Você)'}
                      </span>
                    </div>
                    <div className="leaderboard-score">
                      <span className="lvl-mini">LVL {player.level}</span>
                      <span className="xp-mini">{player.xp} XP</span>
                      <span className="wins-mini">{player.wins} VTS</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
