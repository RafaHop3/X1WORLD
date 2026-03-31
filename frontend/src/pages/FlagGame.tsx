import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Flame, Target, Trophy, Clock, Zap } from 'lucide-react';
import { FLAGS, FlagData } from '../data/flags';
import './FlagGame.css';

const TOTAL_ROUNDS = 10;
const TIMER_SECONDS = 15;
const CANVAS_W = 480;
const CANVAS_H = 320;

type Difficulty = 1 | 2 | 3;
type Phase = 'splash' | 'playing' | 'results';

interface RoundData {
  flag: FlagData;
  options: string[];
  correctIndex: number;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function generateRound(pool: FlagData[], exclude: Set<string>): RoundData | null {
  const available = pool.filter(f => !exclude.has(f.code));
  if (available.length === 0) return null;

  const flag = available[Math.floor(Math.random() * available.length)];
  const wrongPool = FLAGS.filter(f => f.code !== flag.code);
  const wrongOptions = shuffle(wrongPool).slice(0, 3).map(f => f.name);
  const allOptions = shuffle([flag.name, ...wrongOptions]);
  const correctIndex = allOptions.indexOf(flag.name);

  return { flag, options: allOptions, correctIndex };
}

export default function FlagGame() {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [phase, setPhase] = useState<Phase>('splash');
  const [difficulty, setDifficulty] = useState<Difficulty>(1);

  // Game state
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [timer, setTimer] = useState(TIMER_SECONDS);
  const [roundData, setRoundData] = useState<RoundData | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [revealPct, setRevealPct] = useState(30); // how much of the flag is visible
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [usedFlags, setUsedFlags] = useState<Set<string>>(new Set());

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const revealRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Filter flags by difficulty
  const getPool = useCallback((): FlagData[] => {
    if (difficulty === 1) return FLAGS.filter(f => f.difficulty === 1);
    if (difficulty === 2) return FLAGS.filter(f => f.difficulty <= 2);
    return FLAGS;
  }, [difficulty]);

  // Draw flag on canvas
  const drawFlag = useCallback((flag: FlagData) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    flag.draw(ctx, CANVAS_W, CANVAS_H);
  }, []);

  // Start a new round
  const startRound = useCallback((roundNum: number, used: Set<string>) => {
    const pool = getPool();
    const rd = generateRound(pool, used);
    if (!rd) return;

    setRoundData(rd);
    setSelectedIdx(null);
    setFeedback(null);
    setTimer(TIMER_SECONDS);
    setRevealPct(25);

    // Draw the flag
    setTimeout(() => drawFlag(rd.flag), 50);

    // Progressive reveal
    if (revealRef.current) clearInterval(revealRef.current);
    revealRef.current = setInterval(() => {
      setRevealPct(prev => {
        if (prev >= 100) {
          if (revealRef.current) clearInterval(revealRef.current);
          return 100;
        }
        return prev + 5;
      });
    }, 1000);

    // Timer countdown
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimer(prev => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [getPool, drawFlag]);

  // Handle timer expiry
  useEffect(() => {
    if (phase === 'playing' && timer === 0 && selectedIdx === null && roundData) {
      handleAnswer(-1); // timeout
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timer]);

  // Handle answer selection
  const handleAnswer = useCallback((idx: number) => {
    if (selectedIdx !== null || !roundData) return;

    if (timerRef.current) clearInterval(timerRef.current);
    if (revealRef.current) clearInterval(revealRef.current);

    setSelectedIdx(idx);
    setRevealPct(100); // fully reveal the flag

    const isCorrect = idx === roundData.correctIndex;

    if (isCorrect) {
      setFeedback('correct');
      const timeBonus = Math.floor(timer * 10);
      const streakBonus = streak * 50;
      const diffBonus = difficulty * 100;
      setScore(prev => prev + 100 + timeBonus + streakBonus + diffBonus);
      setStreak(prev => {
        const next = prev + 1;
        setMaxStreak(ms => Math.max(ms, next));
        return next;
      });
      setCorrectCount(prev => prev + 1);
    } else {
      setFeedback('wrong');
      setStreak(0);
    }

    // Next round after delay
    setTimeout(() => {
      const nextRound = round + 1;
      if (nextRound >= TOTAL_ROUNDS) {
        setPhase('results');
      } else {
        const newUsed = new Set(usedFlags);
        newUsed.add(roundData.flag.code);
        setUsedFlags(newUsed);
        setRound(nextRound);
        startRound(nextRound, newUsed);
      }
    }, 1800);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIdx, roundData, timer, streak, difficulty, round, usedFlags]);

  // Start game
  const startGame = () => {
    setPhase('playing');
    setRound(0);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setCorrectCount(0);
    const used = new Set<string>();
    setUsedFlags(used);
    startRound(0, used);
  };

  // Cleanup
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (revealRef.current) clearInterval(revealRef.current);
    };
  }, []);

  // ── SPLASH SCREEN ────────────────────────────────────────
  if (phase === 'splash') {
    return (
      <motion.div
        className="flag-game fg-splash"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <div className="fg-splash-icon">🌍</div>
        <h1 className="fg-splash-title">ADIVINHE A BANDEIRA</h1>
        <p className="fg-splash-desc">
          Uma bandeira será revelada progressivamente. Identifique o país
          antes que o tempo acabe! Quanto mais rápido, mais pontos.
        </p>

        <div className="fg-difficulty-selector">
          <button
            className={`fg-diff-btn ${difficulty === 1 ? 'active' : ''}`}
            onClick={() => setDifficulty(1)}
          >
            🟢 Fácil
          </button>
          <button
            className={`fg-diff-btn ${difficulty === 2 ? 'active' : ''}`}
            onClick={() => setDifficulty(2)}
          >
            🟡 Médio
          </button>
          <button
            className={`fg-diff-btn ${difficulty === 3 ? 'active' : ''}`}
            onClick={() => setDifficulty(3)}
          >
            🔴 Difícil
          </button>
        </div>

        <button className="fg-start-btn" onClick={startGame}>
          INICIAR JOGO
        </button>
        <button className="fg-back-btn" onClick={() => navigate('/')}>
          <ArrowLeft size={14} style={{ marginRight: 6 }} />
          Voltar
        </button>
      </motion.div>
    );
  }

  // ── RESULTS SCREEN ───────────────────────────────────────
  if (phase === 'results') {
    const pct = Math.round((correctCount / TOTAL_ROUNDS) * 100);
    const grade = pct >= 80 ? 'great' : pct >= 50 ? 'good' : 'bad';
    const emoji = pct >= 80 ? '🏆' : pct >= 50 ? '👏' : '😅';
    const msg = pct >= 80 ? 'EXCELENTE!' : pct >= 50 ? 'BOM TRABALHO!' : 'TENTE NOVAMENTE!';

    return (
      <motion.div
        className="flag-game fg-results"
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
      >
        <div className="fg-results-emoji">{emoji}</div>
        <h1 className={`fg-results-title ${grade}`}>{msg}</h1>

        <div className="fg-stats-grid">
          <div className="fg-stat-card">
            <Trophy size={20} color="var(--primary)" />
            <span className="fg-stat-value">{score}</span>
            <span className="fg-stat-label">Pontos</span>
          </div>
          <div className="fg-stat-card">
            <Target size={20} color="#00ff64" />
            <span className="fg-stat-value">{correctCount}/{TOTAL_ROUNDS}</span>
            <span className="fg-stat-label">Acertos</span>
          </div>
          <div className="fg-stat-card">
            <Flame size={20} color="#ffaa00" />
            <span className="fg-stat-value">{maxStreak}</span>
            <span className="fg-stat-label">Max Streak</span>
          </div>
        </div>

        <button className="fg-play-again" onClick={startGame}>
          <Zap size={18} style={{ marginRight: 6 }} />
          JOGAR NOVAMENTE
        </button>
        <button className="fg-back-btn" onClick={() => navigate('/')}>
          Voltar ao Lobby
        </button>
      </motion.div>
    );
  }

  // ── PLAYING SCREEN ───────────────────────────────────────
  const timerPct = (timer / TIMER_SECONDS) * 100;
  const timerClass = timerPct > 50 ? 'safe' : timerPct > 25 ? 'warning' : 'danger';
  const canvasWrapClass = feedback === 'correct' ? 'correct' : feedback === 'wrong' ? 'wrong' : '';

  return (
    <motion.div
      className="flag-game"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      {/* Header */}
      <div className="fg-header">
        <div className="fg-score-block">
          <span className="fg-score-label">Pontos</span>
          <span className="fg-score-value">{score}</span>
        </div>
        <div className="fg-round-badge">
          ROUND {round + 1}/{TOTAL_ROUNDS}
        </div>
        <div className="fg-streak">
          <span className="fg-score-label">Streak</span>
          <span className="fg-streak-value">
            <Flame size={16} style={{ display: 'inline', verticalAlign: 'middle' }} /> {streak}
          </span>
        </div>
      </div>

      {/* Timer */}
      <div className="fg-timer-wrap">
        <div
          className={`fg-timer-bar ${timerClass}`}
          style={{ width: `${timerPct}%` }}
        />
      </div>

      {/* Canvas */}
      <AnimatePresence mode="wait">
        <motion.div
          key={round}
          className={`fg-canvas-wrap ${canvasWrapClass}`}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <canvas
            ref={canvasRef}
            className="fg-canvas"
            width={CANVAS_W}
            height={CANVAS_H}
          />
          <div
            className="fg-reveal-overlay"
            style={{ width: `${100 - revealPct}%` }}
          />
          {roundData && (
            <div className="fg-hint-text">
              <Clock size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
              {roundData.flag.continent}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Options */}
      <div className="fg-options">
        {roundData?.options.map((option, idx) => {
          let btnClass = 'fg-option-btn';
          if (selectedIdx !== null) {
            if (idx === roundData.correctIndex) btnClass += ' reveal-correct';
            if (idx === selectedIdx && idx !== roundData.correctIndex) btnClass += ' selected-wrong';
            if (idx === selectedIdx && idx === roundData.correctIndex) btnClass += ' selected-correct';
          }

          return (
            <motion.button
              key={`${round}-${idx}`}
              className={btnClass}
              onClick={() => handleAnswer(idx)}
              disabled={selectedIdx !== null}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.08 }}
            >
              {option}
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}
