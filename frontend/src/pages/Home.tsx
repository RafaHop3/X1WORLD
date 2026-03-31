import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Flag, Swords, Globe, Lock, ChevronRight } from 'lucide-react';
import './Home.css';

const GAMES = [
  {
    id: 'flag-game',
    title: 'Adivinhe a Bandeira',
    description: 'Uma bandeira é revelada aos poucos — descubra o país antes do tempo acabar! Teste seu conhecimento de geografia.',
    icon: <Flag size={40} />,
    path: '/flag-game',
    status: 'live' as const,
    gradient: 'linear-gradient(135deg, #00F0FF, #0066FF)',
    tag: '🌍 Geografia',
  },
  {
    id: 'x1-combat',
    title: 'X1 Combate Tático',
    description: 'Enfrente outro jogador em um tabuleiro tático. Mova-se, ataque e domine o campo de batalha!',
    icon: <Swords size={40} />,
    path: '/login',
    status: 'locked' as const,
    gradient: 'linear-gradient(135deg, #FF0055, #FF6600)',
    tag: '⚔️ PvP',
  },
  {
    id: 'rtc-global',
    title: 'Combate Global P2P',
    description: 'Batalha em tempo real via WebRTC. Conexão direta entre jogadores para latência mínima.',
    icon: <Globe size={40} />,
    path: '/login',
    status: 'locked' as const,
    gradient: 'linear-gradient(135deg, #AA00FF, #FF00AA)',
    tag: '🌐 Online',
  },
];

export default function Home() {
  const navigate = useNavigate();

  return (
    <motion.div 
      className="home-container"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      <div className="home-hero">
        <motion.h1 
          className="home-title"
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1, duration: 0.6 }}
        >
          ARENA DE JOGOS
        </motion.h1>
        <motion.p 
          className="home-subtitle"
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.6 }}
        >
          Escolha um jogo e mostre suas habilidades. Novos desafios são adicionados constantemente.
        </motion.p>
      </div>

      <div className="home-games-grid">
        {GAMES.map((game, i) => (
          <motion.div
            key={game.id}
            className={`home-game-card ${game.status === 'locked' ? 'locked' : ''}`}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + i * 0.12, duration: 0.5 }}
            onClick={() => navigate(game.path)}
          >
            <div className="hgc-icon-wrap" style={{ background: game.gradient }}>
              {game.icon}
              {game.status === 'locked' && (
                <div className="hgc-lock-overlay">
                  <Lock size={20} />
                </div>
              )}
            </div>
            <div className="hgc-content">
              <span className="hgc-tag">{game.tag}</span>
              <h3 className="hgc-title">{game.title}</h3>
              <p className="hgc-desc">{game.description}</p>
            </div>
            <div className="hgc-action">
              {game.status === 'live' ? (
                <span className="hgc-play-label">
                  JOGAR <ChevronRight size={16} />
                </span>
              ) : (
                <span className="hgc-locked-label">
                  <Lock size={12} /> LOGIN NECESSÁRIO
                </span>
              )}
            </div>
            {game.status === 'live' && <div className="hgc-live-dot" />}
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}
