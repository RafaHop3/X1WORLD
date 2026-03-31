import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Shield, Swords } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import './GameView.css';

// ── Tipos do Estado ──────────────────────────────────────────────────────────
interface PlayerState {
  user_id: string;
  username: string;
  hp: number;
  max_hp: number;
  x: number;
  y: number;
  is_alive: boolean;
}

interface GameState {
  room_id: string;
  board_size_x: number;
  board_size_y: number;
  players: Record<string, PlayerState>;
  turn_order: string[];
  current_turn_index: number;
  status: string;
  winner_id: string | null;
}

export default function GameView() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const token = useAuthStore((state) => state.token);
  const me = useAuthStore((state) => state.user);
  
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [matchResult, setMatchResult] = useState<'win' | 'loss' | null>(null);
  
  const ws = useRef<WebSocket | null>(null);

  // ── Conexão WebSocket ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!token || !roomId) return;
    
    // Substituir http por ws base url
    const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace('http', 'ws');
    const wsUrl = `${baseUrl}/ws/game/${roomId}?token=${token}`;
    
    ws.current = new WebSocket(wsUrl);

    ws.current.onopen = () => console.log('✅ WS Conectado');
    ws.current.onclose = () => {
      console.log('❌ WS Desconectado');
      if (gameState?.status !== 'finished') {
        setErrorMsg('Conexão perdida com o servidor.');
      }
    };

    ws.current.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data);
        console.log('[WS RECV]', data);
        
        switch (data.event) {
          case 'game_started':
            setGameState(data.state);
            break;
          case 'player_moved':
            setGameState(prev => {
              if (!prev) return prev;
              const updated = { ...prev };
              if (updated.players[data.username]) {
                updated.players[data.username].x = data.x;
                updated.players[data.username].y = data.y;
              }
              return updated;
            });
            break;
          case 'damage_dealt':
            setGameState(prev => {
              if (!prev) return prev;
              const updated = { ...prev };
              if (updated.players[data.target]) {
                updated.players[data.target].hp = data.target_hp;
              }
              return updated;
            });
            break;
          case 'turn_changed':
            setGameState(prev => prev ? { ...prev, current_turn_player_id: data.current_turn_player_id } : prev);
            break;
          case 'match_finished':
            setGameState(prev => prev ? { ...prev, status: 'finished', winner_id: data.winner_id } : prev);
            setMatchResult(data.winner_id === me?.sub ? 'win' : 'loss');
            break;
          case 'error':
            console.error("Game Engine Error:", data.code);
            setErrorMsg(`Ação Inválida: ${data.code}`);
            setTimeout(() => setErrorMsg(''), 3000);
            break;
        }
      } catch (err) {
        console.error('Falha ao decodificar mensagem do servidor:', err);
      }
    };

    return () => {
      ws.current?.close();
    };
  }, [roomId, token, me]);

  const generateNonce = () => crypto.randomUUID();

  const sendMove = (dx: number, dy: number) => {
    if (!gameState || !me) return;
    const myPlayer = gameState.players[me.sub];
    
    const payload = {
      action_type: 'move',
      nonce: generateNonce(),
      timestamp: Date.now(),
      position_x: myPlayer.x + dx,
      position_y: myPlayer.y + dy
    };
    
    ws.current?.send(JSON.stringify(payload));
  };


  // ── Renderização do Turno e Jogadores ──────────────────────────────────────
  if (!gameState) {
    return (
      <div className="game-container" style={{ justifyContent: 'center' }}>
        <h2 className="cyber-text">Sincronizando Estado...</h2>
        <p>Aguardando resposta autoritativa da Engine.</p>
      </div>
    );
  }

  const myId = me?.sub || '';
  const myPlayer = gameState.players[myId];
  const enemyId = Object.keys(gameState.players).find(id => id !== myId) || '';
  const enemyPlayer = gameState.players[enemyId];
  
  const currentTurnUserId = gameState.turn_order[gameState.current_turn_index];
  const isMyTurn = currentTurnUserId === myId;

  // Renderiza Células do Tabuleiro
  const renderBoard = () => {
    const cells = [];
    for (let y = 0; y < gameState.board_size_y; y++) {
      for (let x = 0; x < gameState.board_size_x; x++) {
        const isMeHere = myPlayer?.x === x && myPlayer?.y === y;
        const isEnemyHere = enemyPlayer?.x === x && enemyPlayer?.y === y;
        
        let cellClass = "grid-cell";
        
        cells.push(
          <div key={`${x}-${y}`} className={cellClass}>
            {isMeHere && (
              <motion.div className="player-avatar avatar-me" layoutId="avatar-me">
                {myPlayer.username.substring(0, 1).toUpperCase()}
              </motion.div>
            )}
            {isEnemyHere && (
              <motion.div className="player-avatar avatar-enemy" layoutId="avatar-enemy">
                {enemyPlayer.username.substring(0, 1).toUpperCase()}
              </motion.div>
            )}
          </div>
        );
      }
    }
    return cells;
  };

  return (
    <div className="game-container">
      {errorMsg && <div style={{ background: 'red', color: 'white', padding: '0.5rem', marginBottom: '1rem', borderRadius: 4 }}>{errorMsg}</div>}

      <div className="game-header">
        {myPlayer && (
          <div className="player-info">
            <div className="player-name me"><Shield size={16} /> {myPlayer.username}</div>
            <div className="hp-bar-container">
              <div className="hp-fill" style={{ width: `${Math.max(0, (myPlayer.hp / myPlayer.max_hp) * 100)}%` }} />
            </div>
            <small style={{ color: 'var(--primary)' }}>HP: {myPlayer.hp}/{myPlayer.max_hp}</small>
          </div>
        )}

        <div className={`turn-indicator ${isMyTurn ? 'my-turn' : ''}`}>
          {isMyTurn ? "SUA VEZ DE AGIR" : "VEZ DO OPONENTE..."}
        </div>

        {enemyPlayer && (
          <div className="player-info" style={{ alignItems: 'flex-end', textAlign: 'right' }}>
            <div className="player-name enemy">{enemyPlayer.username} <Swords size={16} /></div>
            <div className="hp-bar-container">
              <div className="hp-fill enemy-hp" style={{ width: `${Math.max(0, (enemyPlayer.hp / enemyPlayer.max_hp) * 100)}%` }} />
            </div>
            <small style={{ color: 'var(--secondary)' }}>HP: {enemyPlayer.hp}/{enemyPlayer.max_hp}</small>
          </div>
        )}
      </div>

      <div className="board-wrapper">
        <div className="grid-board">
          {renderBoard()}
        </div>

        <div className="controls-dpad">
          <button style={{ gridArea: 'up' }} className="dpad-btn" disabled={!isMyTurn} onClick={() => sendMove(0, -1)}>
            <ChevronUp size={32} />
          </button>
          <button style={{ gridArea: 'left' }} className="dpad-btn" disabled={!isMyTurn} onClick={() => sendMove(-1, 0)}>
            <ChevronLeft size={32} />
          </button>
          <button style={{ gridArea: 'right' }} className="dpad-btn" disabled={!isMyTurn} onClick={() => sendMove(1, 0)}>
            <ChevronRight size={32} />
          </button>
          <button style={{ gridArea: 'down' }} className="dpad-btn" disabled={!isMyTurn} onClick={() => sendMove(0, 1)}>
            <ChevronDown size={32} />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {matchResult && (
          <motion.div 
            className="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <motion.div 
              className="overlay-content"
              initial={{ scale: 0.8, y: 50 }}
              animate={{ scale: 1, y: 0 }}
            >
              <h1 className={`victory-title ${matchResult}`}>{matchResult === 'win' ? 'VITÓRIA' : 'DERROTA'}</h1>
              <p style={{ color: 'var(--text-muted)' }}>
                {matchResult === 'win' ? 'Você dominou o tabuleiro!' : 'Seus sistemas foram comprometidos.'}
              </p>
              <button className="return-btn" onClick={() => navigate('/')}>Voltar ao Lobby</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
