import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Activity, Zap, ShieldAlert } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { apiClient } from '../api/client';
import './GameView.css'; 

export default function WebRTCGameView() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const token = useAuthStore((state) => state.token);
  const me = useAuthStore((state) => state.user);
  
  const [connectionStatus, setConnectionStatus] = useState('Conectando ao Signaling...');
  const [rtcConnected, setRtcConnected] = useState(false);
  const [peerMessage, setPeerMessage] = useState<string | null>(null);
  
  const ws = useRef<WebSocket | null>(null);
  const pc = useRef<RTCPeerConnection | null>(null);
  const dc = useRef<RTCDataChannel | null>(null);

  useEffect(() => {
    if (!token || !roomId) return;
    
    const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace('http', 'ws');
    const wsUrl = `${baseUrl}/signal/${roomId}?token=${token}`;
    
    ws.current = new WebSocket(wsUrl);

    // Configuração ICE Servers padrão do Google STUN
    const configuration = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
    pc.current = new RTCPeerConnection(configuration);

    pc.current.onicecandidate = (event) => {
      if (event.candidate && ws.current?.readyState === WebSocket.OPEN) {
        ws.current.send(JSON.stringify({
          type: 'candidate',
          candidate: event.candidate,
        }));
      }
    };

    pc.current.onconnectionstatechange = () => {
      if (pc.current?.connectionState === 'connected') {
        setConnectionStatus('Criptografia P2P Estabelecida!');
        setRtcConnected(true);
      } else if (pc.current?.connectionState === 'disconnected' || pc.current?.connectionState === 'failed') {
        setConnectionStatus('Conexão P2P Perdida.');
        setRtcConnected(false);
      }
    };

    // Callback para quando o Oponente abre o canal de dados
    pc.current.ondatachannel = (event) => {
      const receiveChannel = event.channel;
      receiveChannel.onmessage = (e) => setPeerMessage(e.data);
      receiveChannel.onopen = () => console.log("Receive channel opened");
      dc.current = receiveChannel;
    };

    ws.current.onopen = () => {
      setConnectionStatus('Aguardando Oponente no Signaling...');
    };

    ws.current.onmessage = async (event) => {
      const message = JSON.parse(event.data);

      if (message.event === 'player_joined') {
        setConnectionStatus(`Oponente ${message.username} conectado. Iniciando Handshake WebRTC...`);
        // Quem já estava na sala inicia a Offerta
        if (ws.current) {
          // Cria o canal de dados ANTES de criar a Offer
          dc.current = pc.current!.createDataChannel('game_channel');
          dc.current.onmessage = (e) => setPeerMessage(e.data);
          
          try {
            const offer = await pc.current!.createOffer();
            await pc.current!.setLocalDescription(offer);
            ws.current.send(JSON.stringify({ type: 'offer', sdp: offer.sdp }));
          } catch (e) {
            console.error("Error creating offer", e);
          }
        }
      } 
      else if (message.type === 'offer') {
        setConnectionStatus('Recebida Offerta P2P. Gerando Resposta...');
        try {
          await pc.current!.setRemoteDescription(new RTCSessionDescription(message));
          const answer = await pc.current!.createAnswer();
          await pc.current!.setLocalDescription(answer);
          ws.current!.send(JSON.stringify({ type: 'answer', sdp: answer.sdp }));
        } catch (e) {
          console.error("Error setting offer or generating answer", e);
        }
      }
      else if (message.type === 'answer') {
        setConnectionStatus('Aplicando Resposta P2P...');
        try {
          await pc.current!.setRemoteDescription(new RTCSessionDescription(message));
        } catch (e) {
          console.error("Error setting answer", e);
        }
      }
      else if (message.type === 'candidate') {
        try {
          await pc.current!.addIceCandidate(new RTCIceCandidate(message.candidate));
        } catch (e) {
          console.error("Error adding ICE candidate", e);
        }
      }
      else if (message.event === 'match_invalidated') {
        setConnectionStatus('A PARTIDA FOI INVALIDADA POR FRAUDE OU DESYNC');
        setRtcConnected(false);
      }
    };

    return () => {
      dc.current?.close();
      pc.current?.close();
      ws.current?.close();
    };
  }, [roomId, token]);

  const sendP2PMessage = () => {
    if (dc.current && dc.current.readyState === 'open') {
      const msg = JSON.stringify({ action: 'ping', sender: me?.username, time: Date.now() });
      dc.current.send(msg);
    }
  };

  const reportDesync = async () => {
    try {
      await apiClient.post('/signal/report_desync', { room_id: roomId, reason: "Manipulação local detectada" });
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="game-container" style={{ justifyContent: 'center' }}>
      <motion.div 
        className="auth-card" style={{ maxWidth: 600, textAlign: 'center' }}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
      >
        <h2 className="cyber-text" style={{ marginBottom: '1rem' }}>
          <Zap style={{ verticalAlign: 'middle', marginRight: 8, color: rtcConnected ? 'var(--primary)' : 'var(--text-muted)' }} /> 
          Combate Global (WebRTC)
        </h2>
        
        <div style={{ padding: '1rem', background: 'rgba(0,0,0,0.5)', borderRadius: 8, marginBottom: '2rem' }}>
          <Activity size={16} style={{ marginRight: 8, color: 'var(--text-muted)' }} />
          Status: <strong style={{ color: rtcConnected ? 'var(--primary)' : 'var(--secondary)' }}>{connectionStatus}</strong>
        </div>

        {rtcConnected && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', alignItems: 'center' }}>
            <button className="auth-button" onClick={sendP2PMessage} style={{ width: '100%' }}>
              ENVIAR PING (0 MS LAG) VIA P2P
            </button>
            
            {peerMessage && (
              <div style={{ padding: '1rem', border: '1px solid var(--primary)', borderRadius: 8, color: 'var(--primary)' }}>
                Mensagem P2P Recebida: {peerMessage}
              </div>
            )}

            <button className="logout-btn" onClick={reportDesync} style={{ marginTop: '2rem', borderColor: 'var(--secondary)', color: 'var(--secondary)' }}>
              <ShieldAlert size={16} /> Reportar Oponente (Desync Anti-Cheat)
            </button>
          </div>
        )}
        
        {!rtcConnected && (
          <button className="return-btn" onClick={() => navigate('/')}>Abandonar Conexão</button>
        )}
      </motion.div>
    </div>
  );
}
