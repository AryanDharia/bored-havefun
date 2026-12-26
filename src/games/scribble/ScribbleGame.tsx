import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GameLayout } from '../../components/GameLayout';
import { GameOverModal } from '../../components/GameOverModal';
import { MultiplayerRoomModal } from '../../components/MultiplayerRoomModal';
import { GAMES } from '../../lib/gamesRegistry';
import { sounds } from '../../lib/audio';
import { getRandomWordOptions, type ScribbleWord } from './wordBank';
import { RoomNetwork, type RoomPlayer } from '../../lib/multiplayer/roomNetwork';
import confetti from 'canvas-confetti';
import {
  Users,
  Clock,
  Send,
  Trash2,
  Pencil,
  Eraser,
  PaintBucket,
  Undo2,
  CheckCircle2,
  SkipForward,
  Eye,
} from 'lucide-react';

interface Stroke {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  color: string;
  size: number;
  isEraser: boolean;
}

interface FillAction {
  x: number;
  y: number;
  color: string;
}

interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  isSystem?: boolean;
  isCorrect?: boolean;
  isClose?: boolean;
}

const TURN_DURATION = 80;
const WORD_SELECT_DURATION = 15;
const TOTAL_ROUNDS = 3;

const PALETTE = [
  '#000000', '#52525b', '#a1a1aa', '#ffffff',
  '#ef4444', '#991b1b', '#f97316', '#f59e0b',
  '#eab308', '#84cc16', '#22c55e', '#15803d',
  '#06b6d4', '#3b82f6', '#1d4ed8', '#8b5cf6',
  '#ec4899', '#78350f',
];

const BRUSH_SIZES = [
  { size: 4, dot: 4, label: 'Small' },
  { size: 8, dot: 7, label: 'Medium' },
  { size: 14, dot: 10, label: 'Large' },
  { size: 22, dot: 13, label: 'XL' },
];

function hexToRgba(hex: string): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255, 255];
}

function floodFillCanvas(ctx: CanvasRenderingContext2D, startX: number, startY: number, fillHex: string) {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return;

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const startIdx = (sy * width + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  const [fr, fg, fb, fa] = hexToRgba(fillHex);
  const tolerance = 28;

  if (
    Math.abs(sr - fr) <= 4 &&
    Math.abs(sg - fg) <= 4 &&
    Math.abs(sb - fb) <= 4 &&
    Math.abs(sa - fa) <= 4
  ) {
    return;
  }

  const matchesStart = (idx: number) =>
    Math.abs(data[idx] - sr) <= tolerance &&
    Math.abs(data[idx + 1] - sg) <= tolerance &&
    Math.abs(data[idx + 2] - sb) <= tolerance &&
    Math.abs(data[idx + 3] - sa) <= tolerance;

  const visited = new Uint8Array(width * height);
  const stack: number[] = [sx, sy];

  while (stack.length > 0) {
    const y = stack.pop()!;
    const x = stack.pop()!;
    let lx = x;

    while (lx >= 0 && !visited[y * width + lx] && matchesStart((y * width + lx) * 4)) {
      lx--;
    }
    lx++;

    let spanAbove = false;
    let spanBelow = false;

    while (lx < width && !visited[y * width + lx] && matchesStart((y * width + lx) * 4)) {
      const pIdx = y * width + lx;
      visited[pIdx] = 1;
      const dIdx = pIdx * 4;
      data[dIdx] = fr;
      data[dIdx + 1] = fg;
      data[dIdx + 2] = fb;
      data[dIdx + 3] = fa;

      if (y > 0) {
        const upVisited = visited[(y - 1) * width + lx];
        const upMatch = matchesStart(((y - 1) * width + lx) * 4);
        if (!spanAbove && !upVisited && upMatch) {
          stack.push(lx, y - 1);
          spanAbove = true;
        } else if (spanAbove && (!upMatch || upVisited)) {
          spanAbove = false;
        }
      }

      if (y < height - 1) {
        const downVisited = visited[(y + 1) * width + lx];
        const downMatch = matchesStart(((y + 1) * width + lx) * 4);
        if (!spanBelow && !downVisited && downMatch) {
          stack.push(lx, y + 1);
          spanBelow = true;
        } else if (spanBelow && (!downMatch || downVisited)) {
          spanBelow = false;
        }
      }

      lx++;
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

function buildMaskFromWord(word: string, revealedIndices: number[] = []): string {
  const revealed = new Set(revealedIndices);
  return word
    .split('')
    .map((ch, idx) => {
      if (ch === ' ') return ' ';
      return revealed.has(idx) ? ch : '_';
    })
    .join('');
}

function getWordLengthCounts(maskOrWord: string): string {
  const parts = maskOrWord.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  return `(${parts.map((p) => p.length).join(', ')})`;
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

function isCloseGuess(guess: string, target: string): boolean {
  const a = guess.trim().toUpperCase();
  const b = target.trim().toUpperCase();
  if (!a || !b || a === b) return false;

  const targetLen = b.length;
  if (Math.abs(a.length - targetLen) > 2) return false;

  const dist = levenshteinDistance(a, b);
  if (targetLen <= 4) return dist === 1;
  return dist === 1 || dist === 2;
}

export const ScribbleGame: React.FC = () => {
  const gameInfo = GAMES.find((g) => g.id === 'scribble') || {
    id: 'scribble',
    name: 'Scribble',
    subtitle: 'Draw. Guess. Laugh with friends.',
    description: 'Real-time multiplayer drawing and word-guessing party game.',
    icon: '🎨',
    category: 'Party' as const,
    additionalCategories: ['Multiplayer' as const],
    playerCount: '2–8 Players',
    difficulty: 'Easy' as const,
    tier: 4 as const,
    howToPlay: [
      'One player draws the secret word on the shared canvas.',
      'All other players type guesses in the live chat.',
      'Progressive letter hints reveal as the timer ticks down.',
      'Faster guesses earn more points, and the drawer earns bonuses too!',
      'Play 3 rounds to crown the Scribble Champion!'
    ],
    controls: [
      { key: 'Mouse / Touch', action: 'Draw or fill on canvas' },
      { key: 'Chat input', action: 'Type your word guess' },
      { key: 'Enter', action: 'Submit guess' }
    ],
    tags: ['scribble', 'draw', 'guess', 'party', 'multiplayer', 'skribbl']
  };

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Multiplayer room state
  const [network, setNetwork] = useState<RoomNetwork | null>(null);
  const [showRoomModal, setShowRoomModal] = useState<boolean>(false);
  const [players, setPlayers] = useState<RoomPlayer[]>([]);
  const [currentDrawerIndex, setCurrentDrawerIndex] = useState<number>(0);

  // Game cycle
  const [round, setRound] = useState<number>(1);
  const [phase, setPhase] = useState<'lobby' | 'word_selection' | 'drawing' | 'round_reveal' | 'game_over'>('lobby');
  const [secretWord, setSecretWord] = useState<string>('');
  const [wordMask, setWordMask] = useState<string>('');
  const [hasGuessedCorrectly, setHasGuessedCorrectly] = useState<boolean>(false);
  const [wordChoices, setWordChoices] = useState<ScribbleWord[]>([]);
  const [timeLeft, setTimeLeft] = useState<number>(TURN_DURATION);
  const [wordPickTimeLeft, setWordPickTimeLeft] = useState<number>(WORD_SELECT_DURATION);
  const [guessedPlayerIds, setGuessedPlayerIds] = useState<Set<string>>(new Set());
  const [turnDeltas, setTurnDeltas] = useState<Record<string, number>>({});
  const [revealReason, setRevealReason] = useState<string>('');

  // Local Pass & Play helpers
  const [localPrivacyReady, setLocalPrivacyReady] = useState<boolean>(false);
  const [localGuesserId, setLocalGuesserId] = useState<string>('');

  // Drawing tools
  const [color, setColor] = useState<string>('#000000');
  const [brushSize, setBrushSize] = useState<number>(8);
  const [tool, setTool] = useState<'brush' | 'eraser' | 'fill'>('brush');
  const isDrawingRef = useRef<boolean>(false);
  const lastCoordRef = useRef<{ x: number; y: number } | null>(null);
  const undoStackRef = useRef<ImageData[]>([]);
  const [canUndo, setCanUndo] = useState<boolean>(false);

  // Chat & Guessing
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [guessInput, setGuessInput] = useState<string>('');
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  // Refs to avoid stale closures in timers/listeners
  const playersRef = useRef<RoomPlayer[]>([]);
  const roundRef = useRef<number>(1);
  const drawerIdxRef = useRef<number>(0);
  const phaseRef = useRef(phase);
  const timeLeftRef = useRef<number>(TURN_DURATION);
  const wordChoicesRef = useRef<ScribbleWord[]>([]);
  const localSecretRef = useRef<string>('');
  const localRevealedIndicesRef = useRef<number[]>([]);
  const turnDeltasRef = useRef<Record<string, number>>({});

  useEffect(() => { playersRef.current = players; }, [players]);
  useEffect(() => { roundRef.current = round; }, [round]);
  useEffect(() => { drawerIdxRef.current = currentDrawerIndex; }, [currentDrawerIndex]);
  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { timeLeftRef.current = timeLeft; }, [timeLeft]);
  useEffect(() => { wordChoicesRef.current = wordChoices; }, [wordChoices]);

  const currentDrawer = players.length > 0 ? players[currentDrawerIndex % players.length] : null;
  // In local mode, human passes device around, so `isLocalMode` distinguishes single-device vs network
  const isLocalMode = !network && players.length > 0;
  const isNetworkDrawer = Boolean(network && currentDrawer && currentDrawer.id === network.myId);

  // Auto-scroll chat
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages]);

  const addChatMessage = useCallback((msg: ChatMessage) => {
    setChatMessages((prev) => [...prev.slice(-60), msg]);
  }, []);

  // Snapshot for Undo
  const pushUndoSnapshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    try {
      const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
      undoStackRef.current.push(snap);
      if (undoStackRef.current.length > 20) {
        undoStackRef.current.shift();
      }
      setCanUndo(undoStackRef.current.length > 0);
    } catch {
      // ignore
    }
  }, []);

  const performUndoLocal = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || undoStackRef.current.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const prev = undoStackRef.current.pop();
    if (prev) {
      ctx.putImageData(prev, 0, 0);
    }
    setCanUndo(undoStackRef.current.length > 0);
  }, []);

  // Clear canvas helper
  const clearCanvasLocal = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    undoStackRef.current = [];
    setCanUndo(false);
  }, []);

  // Initialize white canvas once on mount
  useEffect(() => {
    clearCanvasLocal();
  }, [clearCanvasLocal]);

  // Stroke renderer
  const renderStroke = useCallback((stroke: Stroke) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = stroke.size;
    ctx.strokeStyle = stroke.isEraser ? '#ffffff' : stroke.color;

    ctx.beginPath();
    ctx.moveTo(stroke.x0, stroke.y0);
    ctx.lineTo(stroke.x1, stroke.y1);
    ctx.stroke();
    ctx.restore();
  }, []);

  const renderFill = useCallback((fill: FillAction) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    floodFillCanvas(ctx, fill.x, fill.y, fill.color);
  }, []);

  // ==========================================================
  // HOST AUTHORITY CONTROLLERS (WebRTC Host & Local Mode)
  // ==========================================================
  const hostSecretWordRef = useRef<string>('');
  const hostGuessedRef = useRef<Set<string>>(new Set());
  const hostRevealedIndicesRef = useRef<number[]>([]);
  const hostTurnActiveRef = useRef<boolean>(false);

  const hostStartWordSelection = useCallback((currentRoster: RoomPlayer[], drawerIdx: number) => {
    if (!network || !network.isHost || network.networkMode === 'socketio') return;
    const choices = getRandomWordOptions(3);
    const drawer = currentRoster[drawerIdx % currentRoster.length];
    if (!drawer) return;

    setWordPickTimeLeft(WORD_SELECT_DURATION);
    setWordChoices(choices);
    setPhase('word_selection');

    if (drawer.id === network.myId) {
      wordChoicesRef.current = choices;
    } else {
      network.sendTo(drawer.id, 'SCRIBBLE_WORD_SELECTION_OFFER', { choices });
      network.broadcast({
        type: 'SCRIBBLE_WORD_SELECTION_PHASE',
        senderId: network.myId,
        senderName: network.myName,
        payload: { drawerIndex: drawerIdx, drawerId: drawer.id, drawerName: drawer.name },
        timestamp: Date.now(),
      });
    }
  }, [network]);

  const hostEndTurn = useCallback((reason = "Time's up!") => {
    if (!network || !network.isHost || network.networkMode === 'socketio') return;
    if (!hostTurnActiveRef.current) return;
    hostTurnActiveRef.current = false;

    const deltas = { ...turnDeltasRef.current };
    network.broadcast({
      type: 'SCRIBBLE_ROUND_REVEAL',
      senderId: network.myId,
      senderName: network.myName,
      payload: {
        secretWord: hostSecretWordRef.current,
        reason,
        turnDeltas: deltas,
        players: network.players,
      },
      timestamp: Date.now(),
    });

    setTimeout(() => {
      const roster = network.players;
      if (roster.length === 0) return;

      const nextDrawerIndex = drawerIdxRef.current + 1;
      if (nextDrawerIndex >= roster.length) {
        if (roundRef.current >= TOTAL_ROUNDS) {
          network.broadcast({
            type: 'SCRIBBLE_GAME_OVER',
            senderId: network.myId,
            senderName: network.myName,
            payload: { finalPlayers: roster },
            timestamp: Date.now(),
          });
          return;
        }
        const nextRound = roundRef.current + 1;
        setRound(nextRound);
        roundRef.current = nextRound;
        setCurrentDrawerIndex(0);
        drawerIdxRef.current = 0;
        network.broadcast({
          type: 'SCRIBBLE_NEXT_ROUND',
          senderId: network.myId,
          senderName: network.myName,
          payload: { round: nextRound, currentDrawerIndex: 0 },
          timestamp: Date.now(),
        });
        hostStartWordSelection(roster, 0);
      } else {
        setCurrentDrawerIndex(nextDrawerIndex);
        drawerIdxRef.current = nextDrawerIndex;
        hostStartWordSelection(roster, nextDrawerIndex);
      }
    }, 4000);
  }, [network, hostStartWordSelection]);

  const hostHandleWordChosen = useCallback((word: string, drawerIdx: number) => {
    if (!network || !network.isHost || network.networkMode === 'socketio') return;
    const cleanWord = word.trim().toUpperCase();
    hostSecretWordRef.current = cleanWord;
    hostGuessedRef.current = new Set();
    hostRevealedIndicesRef.current = [];
    turnDeltasRef.current = {};
    hostTurnActiveRef.current = true;

    const drawer = network.players[drawerIdx % network.players.length];
    if (!drawer) return;

    const mask = buildMaskFromWord(cleanWord, []);

    if (drawer.id === network.myId) {
      setSecretWord(cleanWord);
    } else {
      network.sendTo(drawer.id, 'SCRIBBLE_DRAWER_SECRET_WORD', { secretWord: cleanWord });
    }

    network.broadcast({
      type: 'SCRIBBLE_ROUND_START',
      senderId: network.myId,
      senderName: network.myName,
      payload: {
        wordLength: cleanWord.length,
        wordMask: mask,
        drawerIndex: drawerIdx,
        drawerId: drawer.id,
        drawerName: drawer.name,
        timeLeft: TURN_DURATION,
      },
      timestamp: Date.now(),
    });
  }, [network]);

  const hostEvaluateGuess = useCallback((playerId: string, playerName: string, text: string) => {
    if (!network || !network.isHost || network.networkMode === 'socketio') return;
    if (phaseRef.current !== 'drawing') return;

    const cleanGuess = text.trim().toUpperCase();
    const correctWord = hostSecretWordRef.current.trim().toUpperCase();
    if (!cleanGuess || !correctWord) return;

    const drawer = network.players[drawerIdxRef.current % network.players.length];

    // Prevent drawer or already-guessed players from leaking the secret word in chat
    if (playerId === drawer?.id || hostGuessedRef.current.has(playerId)) {
      const sanitized = cleanGuess.includes(correctWord) ? '[Word hidden]' : text.trim();
      network.broadcast({
        type: 'SCRIBBLE_CHAT',
        senderId: playerId,
        senderName: playerName,
        payload: { id: `${Date.now()}_${Math.random()}`, sender: playerName, text: sanitized },
        timestamp: Date.now(),
      });
      return;
    }

    if (cleanGuess === correctWord) {
      sounds.playScore();
      const orderBonus = Math.max(0, (3 - hostGuessedRef.current.size) * 40);
      const timeBonus = Math.round((timeLeftRef.current / TURN_DURATION) * 350);
      const points = Math.max(100, 100 + timeBonus + orderBonus);
      const drawerBonus = 60;

      hostGuessedRef.current.add(playerId);
      turnDeltasRef.current[playerId] = (turnDeltasRef.current[playerId] || 0) + points;
      if (drawer) {
        turnDeltasRef.current[drawer.id] = (turnDeltasRef.current[drawer.id] || 0) + drawerBonus;
      }

      const updated = network.players.map((p) => {
        if (p.id === playerId) return { ...p, score: (p.score || 0) + points };
        if (drawer && p.id === drawer.id) return { ...p, score: (p.score || 0) + drawerBonus };
        return p;
      });
      network.players = updated;

      network.sendTo(playerId, 'SCRIBBLE_CORRECT_GUESS_SELF', {
        secretWord: correctWord,
        points,
      });

      network.broadcast({
        type: 'SCRIBBLE_CORRECT_GUESS_BROADCAST',
        senderId: network.myId,
        senderName: network.myName,
        payload: {
          playerId,
          playerName,
          points,
          updatedPlayers: updated,
        },
        timestamp: Date.now(),
      });

      const totalGuessers = Math.max(1, network.players.length - 1);
      if (hostGuessedRef.current.size >= totalGuessers) {
        hostEndTurn('All players guessed correctly!');
      }
    } else if (isCloseGuess(cleanGuess, correctWord)) {
      network.sendTo(playerId, 'SCRIBBLE_CLOSE_GUESS', { text: text.trim() });
      network.broadcast({
        type: 'SCRIBBLE_CHAT',
        senderId: playerId,
        senderName: playerName,
        payload: { id: `${Date.now()}_${Math.random()}`, sender: playerName, text: text.trim() },
        timestamp: Date.now(),
      });
    } else {
      network.broadcast({
        type: 'SCRIBBLE_CHAT',
        senderId: playerId,
        senderName: playerName,
        payload: { id: `${Date.now()}_${Math.random()}`, sender: playerName, text: text.trim() },
        timestamp: Date.now(),
      });
    }
  }, [network, hostEndTurn]);

  // ==========================================================
  // NETWORK EVENT SUBSCRIPTIONS (WebRTC & Socket.IO)
  // ==========================================================
  useEffect(() => {
    if (!network) return;

    const unsubs = [
      network.onPlayerListChange((updated) => {
        setPlayers(updated);
      }),

      network.on('SCRIBBLE_GAME_START', (msg) => {
        const payload = msg.payload as {
          round: number;
          currentDrawerIndex: number;
          players: RoomPlayer[];
        };
        setRound(payload.round || 1);
        setCurrentDrawerIndex(payload.currentDrawerIndex || 0);
        setPlayers(payload.players || []);
        setChatMessages([]);
        setGuessedPlayerIds(new Set());
        setHasGuessedCorrectly(false);
        setSecretWord('');
        setWordMask('');
        setTurnDeltas({});
        setRevealReason('');
        clearCanvasLocal();
        setPhase('word_selection');
        setShowRoomModal(false);
        sounds.playMove();

        if (network.isHost && network.networkMode !== 'socketio') {
          hostStartWordSelection(payload.players, payload.currentDrawerIndex || 0);
        }
      }),

      network.on('SCRIBBLE_NEXT_ROUND', (msg) => {
        const payload = msg.payload as { round: number; currentDrawerIndex: number };
        setRound(payload.round);
        setCurrentDrawerIndex(payload.currentDrawerIndex);
      }),

      network.on('SCRIBBLE_WORD_SELECTION_PHASE', (msg) => {
        const payload = msg.payload as { drawerIndex: number };
        if (typeof payload?.drawerIndex === 'number') {
          setCurrentDrawerIndex(payload.drawerIndex);
        }
        setWordPickTimeLeft(WORD_SELECT_DURATION);
        setPhase('word_selection');
      }),

      network.on('SCRIBBLE_WORD_SELECTION_OFFER', (msg) => {
        const payload = msg.payload as { choices: ScribbleWord[] };
        setWordChoices(payload.choices || []);
        setWordPickTimeLeft(WORD_SELECT_DURATION);
        setPhase('word_selection');
      }),

      network.on('SCRIBBLE_WORD_CHOSEN_SUBMISSION', (msg) => {
        if (!network.isHost || network.networkMode === 'socketio') return;
        const payload = msg.payload as { word: string; drawerIndex: number };
        hostHandleWordChosen(payload.word, payload.drawerIndex);
      }),

      network.on('SCRIBBLE_ROUND_START', (msg) => {
        const payload = msg.payload as {
          wordLength: number;
          wordMask?: string;
          drawerIndex: number;
          drawerId: string;
          drawerName: string;
          timeLeft?: number;
        };
        setCurrentDrawerIndex(payload.drawerIndex);
        setWordMask(payload.wordMask || '_'.repeat(payload.wordLength || 0));
        setPhase('drawing');
        setTimeLeft(payload.timeLeft ?? TURN_DURATION);
        setGuessedPlayerIds(new Set());
        setHasGuessedCorrectly(false);
        setTurnDeltas({});
        clearCanvasLocal();
        addChatMessage({
          id: `turn_${Date.now()}`,
          sender: 'System',
          text: `🎨 ${payload.drawerName} is drawing now!`,
          isSystem: true,
        });
        sounds.playClick();
      }),

      network.on('SCRIBBLE_DRAWER_SECRET_WORD', (msg) => {
        const payload = msg.payload as { secretWord: string };
        setSecretWord(payload.secretWord);
      }),

      network.on('SCRIBBLE_HINT_REVEAL', (msg) => {
        const payload = msg.payload as { wordMask: string };
        if (payload?.wordMask) {
          setWordMask(payload.wordMask);
        }
      }),

      network.on('SCRIBBLE_DRAW_STROKE', (msg) => {
        const stroke = msg.payload as Stroke;
        if (msg.senderId && msg.senderId === network.myId) return;
        renderStroke(stroke);
      }),

      network.on('SCRIBBLE_DRAW_FILL', (msg) => {
        const fill = msg.payload as FillAction;
        if (msg.senderId && msg.senderId === network.myId) return;
        renderFill(fill);
      }),

      network.on('SCRIBBLE_UNDO', (msg) => {
        if (msg.senderId && msg.senderId === network.myId) return;
        performUndoLocal();
      }),

      network.on('SCRIBBLE_CLEAR_CANVAS', () => {
        clearCanvasLocal();
      }),

      network.on('SCRIBBLE_SUBMIT_GUESS', (msg) => {
        if (!network.isHost || network.networkMode === 'socketio') return;
        const payload = msg.payload as { playerId: string; playerName: string; guessText?: string; text?: string };
        hostEvaluateGuess(payload.playerId, payload.playerName, payload.guessText || payload.text || '');
      }),

      network.on('SCRIBBLE_CORRECT_GUESS_SELF', (msg) => {
        const payload = msg.payload as { secretWord: string };
        setSecretWord(payload.secretWord);
        setHasGuessedCorrectly(true);
        sounds.playScore();
      }),

      network.on('SCRIBBLE_CORRECT_GUESS_BROADCAST', (msg) => {
        const payload = msg.payload as {
          playerId: string;
          playerName: string;
          points: number;
          updatedPlayers: RoomPlayer[];
        };
        sounds.playScore();
        setGuessedPlayerIds((prev) => new Set([...prev, payload.playerId]));
        setPlayers(payload.updatedPlayers);
        addChatMessage({
          id: `${Date.now()}_${Math.random()}`,
          sender: 'System',
          text: `🎉 ${payload.playerName} guessed the secret word! (+${payload.points} pts)`,
          isSystem: true,
          isCorrect: true,
        });
      }),

      network.on('SCRIBBLE_CLOSE_GUESS', (msg) => {
        const payload = msg.payload as { text?: string };
        addChatMessage({
          id: `${Date.now()}_${Math.random()}`,
          sender: 'System',
          text: payload?.text ? `👀 "${payload.text}" is very close!` : `👀 You are very close!`,
          isSystem: true,
          isClose: true,
        });
      }),

      network.on('SCRIBBLE_ROUND_REVEAL', (msg) => {
        const payload = msg.payload as {
          secretWord: string;
          reason?: string;
          turnDeltas?: Record<string, number>;
          players: RoomPlayer[];
        };
        setSecretWord(payload.secretWord);
        setRevealReason(payload.reason || "Turn over!");
        setTurnDeltas(payload.turnDeltas || {});
        setPlayers(payload.players);
        setPhase('round_reveal');
        sounds.playDice();
      }),

      network.on('SCRIBBLE_TIME_SYNC', (msg) => {
        const payload = msg.payload as { timeLeft: number };
        setTimeLeft(payload.timeLeft);
      }),

      network.on('SCRIBBLE_CHAT', (msg) => {
        const chat = msg.payload as ChatMessage;
        addChatMessage(chat);
      }),

      network.on('SCRIBBLE_GAME_OVER', (msg) => {
        const payload = msg.payload as { finalPlayers: RoomPlayer[] };
        setPlayers(payload.finalPlayers);
        setPhase('game_over');
        sounds.playWin();
        try {
          confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
        } catch {
          // ignore
        }
      }),

      network.on('KICKED_FROM_ROOM', (msg) => {
        const payload = msg.payload as { message?: string; reason?: string };
        alert(payload?.message || payload?.reason || 'The host removed you from the room.');
        setPhase('lobby');
        setPlayers([]);
        setNetwork(null);
      }),
    ];

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [
    network,
    renderStroke,
    renderFill,
    performUndoLocal,
    clearCanvasLocal,
    addChatMessage,
    hostStartWordSelection,
    hostHandleWordChosen,
    hostEvaluateGuess,
  ]);

  // ==========================================================
  // WORD SELECTION AUTO-PICK COUNTDOWN (15s)
  // ==========================================================
  useEffect(() => {
    if (phase !== 'word_selection') return;
    if (isLocalMode && !localPrivacyReady) return;

    const timer = setInterval(() => {
      setWordPickTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          // Auto-select word if it's our turn to pick
          const choices = wordChoicesRef.current;
          if (choices.length > 0 && (isLocalMode || isNetworkDrawer)) {
            const pick = choices[Math.floor(Math.random() * choices.length)];
            handleSelectWord(pick.word);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [phase, isLocalMode, localPrivacyReady, isNetworkDrawer]);

  // ==========================================================
  // TURN CLOCK & PROGRESSIVE HINTS (WebRTC Host & Local Mode)
  // ==========================================================
  const endLocalTurn = useCallback((reason = "Time's up!") => {
    setRevealReason(reason);
    setSecretWord(localSecretRef.current);
    setTurnDeltas({ ...turnDeltasRef.current });
    setPhase('round_reveal');
    sounds.playDice();

    setTimeout(() => {
      const roster = playersRef.current;
      if (roster.length === 0) return;

      const nextDrawer = drawerIdxRef.current + 1;
      if (nextDrawer >= roster.length) {
        if (roundRef.current >= TOTAL_ROUNDS) {
          setPhase('game_over');
          sounds.playWin();
          try {
            confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
          } catch {
            // ignore
          }
          return;
        }
        const nextRound = roundRef.current + 1;
        setRound(nextRound);
        roundRef.current = nextRound;
        setCurrentDrawerIndex(0);
        drawerIdxRef.current = 0;
      } else {
        setCurrentDrawerIndex(nextDrawer);
        drawerIdxRef.current = nextDrawer;
      }

      setWordChoices(getRandomWordOptions(3));
      setLocalPrivacyReady(false);
      setWordPickTimeLeft(WORD_SELECT_DURATION);
      setSecretWord('');
      setWordMask('');
      clearCanvasLocal();
      setPhase('word_selection');
    }, 3500);
  }, [clearCanvasLocal]);

  useEffect(() => {
    if (phase !== 'drawing') return;

    const isWebRtcHost = Boolean(network && network.isHost && network.networkMode !== 'socketio');
    const shouldRunClock = isLocalMode || isWebRtcHost;
    if (!shouldRunClock) return;

    const revealLetterHint = (word: string, revealedRef: React.MutableRefObject<number[]>) => {
      const eligible = word
        .split('')
        .map((ch, idx) => (ch !== ' ' && !revealedRef.current.includes(idx) ? idx : -1))
        .filter((idx) => idx !== -1);
      if (eligible.length <= 1) return null; // Never reveal the final hidden letter
      const pick = eligible[Math.floor(Math.random() * eligible.length)];
      revealedRef.current.push(pick);
      return buildMaskFromWord(word, revealedRef.current);
    };

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        const next = prev - 1;
        timeLeftRef.current = next;

        if (next <= 0) {
          clearInterval(timer);
          if (isWebRtcHost) {
            hostEndTurn("Time's up!");
          } else {
            endLocalTurn("Time's up!");
          }
          return 0;
        }

        // Progressive hints at 48s and 22s remaining
        if (next === 48 || next === 22) {
          if (isWebRtcHost && hostSecretWordRef.current.length >= 3) {
            const newMask = revealLetterHint(hostSecretWordRef.current, hostRevealedIndicesRef);
            if (newMask) {
              network!.broadcast({
                type: 'SCRIBBLE_HINT_REVEAL',
                senderId: network!.myId,
                senderName: network!.myName,
                payload: { wordMask: newMask },
                timestamp: Date.now(),
              });
            }
          } else if (isLocalMode && localSecretRef.current.length >= 3) {
            const newMask = revealLetterHint(localSecretRef.current, localRevealedIndicesRef);
            if (newMask) setWordMask(newMask);
          }
        }

        if (isWebRtcHost && next % 4 === 0) {
          network!.broadcast({
            type: 'SCRIBBLE_TIME_SYNC',
            senderId: network!.myId,
            senderName: network!.myName,
            payload: { timeLeft: next },
            timestamp: Date.now(),
          });
        }

        return next;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [phase, network, isLocalMode, hostEndTurn, endLocalTurn]);

  // ==========================================================
  // ACTIONS: WORD PICK, GUESSING, CANVAS DRAWING
  // ==========================================================
  const handleSelectWord = (word: string) => {
    const cleanWord = word.trim().toUpperCase();
    sounds.playMove();
    setSecretWord(cleanWord);

    if (network) {
      if (network.networkMode === 'socketio') {
        network.send('SCRIBBLE_WORD_CHOSEN_SUBMISSION', {
          word: cleanWord,
          drawerIndex: currentDrawerIndex,
        });
      } else if (network.isHost) {
        hostHandleWordChosen(cleanWord, currentDrawerIndex);
      } else {
        network.send('SCRIBBLE_WORD_CHOSEN_SUBMISSION', {
          word: cleanWord,
          drawerIndex: currentDrawerIndex,
        });
      }
    } else {
      // Local Pass & Play mode
      localSecretRef.current = cleanWord;
      localRevealedIndicesRef.current = [];
      turnDeltasRef.current = {};
      const mask = buildMaskFromWord(cleanWord, []);
      setWordMask(mask);
      setTimeLeft(TURN_DURATION);
      timeLeftRef.current = TURN_DURATION;
      setGuessedPlayerIds(new Set());
      setHasGuessedCorrectly(false);
      setTurnDeltas({});
      clearCanvasLocal();

      // Default local guesser to the first non-drawer player
      const drawer = players[currentDrawerIndex % players.length];
      const firstGuesser = players.find((p) => p.id !== drawer?.id);
      if (firstGuesser) setLocalGuesserId(firstGuesser.id);

      setPhase('drawing');
      addChatMessage({
        id: `local_turn_${Date.now()}`,
        sender: 'System',
        text: `🎨 ${drawer?.name || 'Drawer'} is drawing! Pass guesses below.`,
        isSystem: true,
      });
    }
  };

  const handleSendGuess = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = guessInput.trim();
    const clean = raw.toUpperCase();
    if (!clean) return;
    setGuessInput('');

    if (network) {
      // Online mode: drawer or already-guessed player chats safely without leaking word
      if (isNetworkDrawer || hasGuessedCorrectly) {
        const sanitized = secretWord && clean.includes(secretWord.toUpperCase()) ? '[Word hidden]' : raw;
        network.broadcast('SCRIBBLE_CHAT', {
          id: `${Date.now()}_${Math.random()}`,
          sender: network.myName,
          text: sanitized,
        });
        return;
      }

      network.send('SCRIBBLE_SUBMIT_GUESS', {
        playerId: network.myId,
        playerName: network.myName,
        text: raw,
        guessText: clean,
      });
      return;
    }

    // Local Pass & Play mode evaluation
    const drawer = currentDrawer;
    const guesser = players.find((p) => p.id === localGuesserId) || players.find((p) => p.id !== drawer?.id);
    if (!guesser || phase !== 'drawing') return;

    if (guessedPlayerIds.has(guesser.id)) {
      addChatMessage({
        id: `${Date.now()}_${Math.random()}`,
        sender: guesser.name,
        text: raw,
      });
      return;
    }

    const target = localSecretRef.current.toUpperCase();
    if (clean === target) {
      sounds.playScore();
      const orderBonus = Math.max(0, (3 - guessedPlayerIds.size) * 40);
      const timeBonus = Math.round((timeLeftRef.current / TURN_DURATION) * 350);
      const points = Math.max(100, 100 + timeBonus + orderBonus);
      const drawerBonus = 60;

      const nextGuessed = new Set([...guessedPlayerIds, guesser.id]);
      setGuessedPlayerIds(nextGuessed);

      turnDeltasRef.current[guesser.id] = (turnDeltasRef.current[guesser.id] || 0) + points;
      if (drawer) {
        turnDeltasRef.current[drawer.id] = (turnDeltasRef.current[drawer.id] || 0) + drawerBonus;
      }

      const updated = players.map((p) => {
        if (p.id === guesser.id) return { ...p, score: (p.score || 0) + points };
        if (drawer && p.id === drawer.id) return { ...p, score: (p.score || 0) + drawerBonus };
        return p;
      });
      setPlayers(updated);

      addChatMessage({
        id: `${Date.now()}_${Math.random()}`,
        sender: 'System',
        text: `🎉 ${guesser.name} guessed the secret word! (+${points} pts)`,
        isSystem: true,
        isCorrect: true,
      });

      const nonDrawers = updated.filter((p) => p.id !== drawer?.id);
      if (nonDrawers.length > 0 && nextGuessed.size >= nonDrawers.length) {
        endLocalTurn('All players guessed correctly!');
      } else {
        const nextPendingGuesser = nonDrawers.find((p) => !nextGuessed.has(p.id));
        if (nextPendingGuesser) setLocalGuesserId(nextPendingGuesser.id);
      }
    } else if (isCloseGuess(clean, target)) {
      addChatMessage({
        id: `${Date.now()}_${Math.random()}`,
        sender: guesser.name,
        text: raw,
      });
      addChatMessage({
        id: `${Date.now()}_${Math.random()}`,
        sender: 'System',
        text: `👀 ${guesser.name} is very close!`,
        isSystem: true,
        isClose: true,
      });
    } else {
      addChatMessage({
        id: `${Date.now()}_${Math.random()}`,
        sender: guesser.name,
        text: raw,
      });
    }
  };

  // Canvas pointer events
  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const canDrawNow = phase === 'drawing' && (isLocalMode || isNetworkDrawer);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDrawNow) return;
    e.preventDefault();
    const coords = getCanvasCoords(e);

    if (tool === 'fill') {
      pushUndoSnapshot();
      const fillAction: FillAction = { x: coords.x, y: coords.y, color };
      renderFill(fillAction);
      sounds.playClick();
      if (network) {
        network.send('SCRIBBLE_DRAW_FILL', fillAction);
      }
      return;
    }

    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    pushUndoSnapshot();
    isDrawingRef.current = true;
    lastCoordRef.current = coords;

    const stroke: Stroke = {
      x0: coords.x,
      y0: coords.y,
      x1: coords.x + 0.01,
      y1: coords.y + 0.01,
      color,
      size: brushSize,
      isEraser: tool === 'eraser',
    };

    renderStroke(stroke);
    if (network) {
      network.send('SCRIBBLE_DRAW_STROKE', stroke);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastCoordRef.current || !canDrawNow || tool === 'fill') return;
    e.preventDefault();

    const coords = getCanvasCoords(e);
    const stroke: Stroke = {
      x0: lastCoordRef.current.x,
      y0: lastCoordRef.current.y,
      x1: coords.x,
      y1: coords.y,
      color,
      size: brushSize,
      isEraser: tool === 'eraser',
    };

    renderStroke(stroke);
    lastCoordRef.current = coords;

    if (network) {
      network.send('SCRIBBLE_DRAW_STROKE', stroke);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isDrawingRef.current = false;
    lastCoordRef.current = null;
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleUndo = () => {
    if (!canDrawNow) return;
    sounds.playClick();
    performUndoLocal();
    if (network) {
      network.send('SCRIBBLE_UNDO', {});
    }
  };

  const handleClearCanvas = () => {
    if (!canDrawNow) return;
    sounds.playClick();
    clearCanvasLocal();
    if (network) {
      network.send('SCRIBBLE_CLEAR_CANVAS', {});
    }
  };

  // Word display (never leaks secret word to online guessers)
  const renderWordDisplay = () => {
    if (phase === 'lobby') return 'S C R I B B L E';
    if (phase === 'round_reveal' || phase === 'game_over') {
      return secretWord || '???';
    }
    if (network) {
      if (isNetworkDrawer || hasGuessedCorrectly) {
        return secretWord || wordMask.split('').join(' ');
      }
      return wordMask
        ? wordMask
            .split('')
            .map((ch) => (ch === ' ' ? '   ' : ch))
            .join(' ')
        : '???';
    }
    // Local mode: drawer sees the word, or reveal masked hint
    return localPrivacyReady && phase === 'drawing' ? wordMask.split('').map((ch) => (ch === ' ' ? '   ' : ch)).join(' ') : '???';
  };

  const sortedPlayers = [...players].sort((a, b) => (b.score || 0) - (a.score || 0));
  const nonDrawerLocalPlayers = isLocalMode
    ? players.filter((p) => p.id !== currentDrawer?.id)
    : [];

  const handlePlayAgain = () => {
    if (network) {
      if (network.isHost) {
        const resetPlayers = players.map((p) => ({ ...p, score: 0 }));
        if (network.networkMode === 'socketio') {
          setShowRoomModal(true);
        } else {
          network.broadcast({
            type: 'SCRIBBLE_GAME_START',
            senderId: network.myId,
            senderName: network.myName,
            payload: {
              round: 1,
              currentDrawerIndex: 0,
              players: resetPlayers,
            },
            timestamp: Date.now(),
          });
        }
      } else {
        setShowRoomModal(true);
      }
    } else if (players.length >= 2) {
      const reset = players.map((p) => ({ ...p, score: 0 }));
      setPlayers(reset);
      setRound(1);
      roundRef.current = 1;
      setCurrentDrawerIndex(0);
      drawerIdxRef.current = 0;
      setChatMessages([]);
      setWordChoices(getRandomWordOptions(3));
      setLocalPrivacyReady(false);
      setWordPickTimeLeft(WORD_SELECT_DURATION);
      clearCanvasLocal();
      setPhase('word_selection');
    } else {
      setShowRoomModal(true);
    }
  };

  return (
    <GameLayout
      game={gameInfo}
      onRestart={() => setShowRoomModal(true)}
      headerControls={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRoomModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-md shadow-orange-500/25 transition-all cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Room Lobby {network ? `(${network.roomCode})` : ''}</span>
          </button>
        </div>
      }
    >
      <div className="w-full max-w-5xl flex flex-col items-center select-none font-display">
        {/* Status Bar */}
        <div className="w-full grid grid-cols-3 items-center bg-[#12141f] border border-slate-800 rounded-2xl px-4 py-2.5 mb-3 shadow-sm text-center">
          {/* Round & Drawer info */}
          <div className="flex items-center gap-2 text-left">
            <span className="text-xs font-mono-telemetry font-bold px-2 py-0.5 rounded bg-orange-500/20 text-orange-400 border border-orange-500/30">
              Round {round}/{TOTAL_ROUNDS}
            </span>
            <span className="text-xs text-slate-400 font-semibold hidden sm:inline">
              Drawing: <strong className="text-white">{currentDrawer?.name || '—'}</strong>
            </span>
          </div>

          {/* Masked Secret Word */}
          <div className="flex flex-col items-center">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
              {isNetworkDrawer
                ? 'Your Secret Word'
                : hasGuessedCorrectly
                ? 'Correctly Guessed!'
                : phase === 'drawing'
                ? `Guess the Word ${getWordLengthCounts(wordMask)}`
                : 'Scribble'}
            </span>
            <div className="text-base sm:text-2xl font-black font-mono-telemetry tracking-widest text-orange-400 whitespace-pre">
              {renderWordDisplay()}
            </div>
          </div>

          {/* Countdown Clock */}
          <div className="flex items-center justify-end gap-1.5">
            <Clock className={`w-4 h-4 ${timeLeft <= 15 && phase === 'drawing' ? 'text-rose-500 animate-pulse' : 'text-amber-500'}`} />
            <span className={`text-base sm:text-lg font-black font-mono-telemetry ${timeLeft <= 15 && phase === 'drawing' ? 'text-rose-500' : 'text-white'}`}>
              {phase === 'drawing' ? `${timeLeft}s` : phase === 'word_selection' ? `${wordPickTimeLeft}s` : '—'}
            </span>
          </div>
        </div>

        {/* Main Arena */}
        <div className="w-full grid grid-cols-1 lg:grid-cols-4 gap-3">
          {/* Left Column: Player Leaderboard */}
          <div className="order-3 lg:order-1 lg:col-span-1 bg-[#12141f] border border-slate-800 rounded-2xl p-3 shadow-sm flex flex-col justify-between max-h-[520px]">
            <div>
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  <span>Players ({players.length})</span>
                </span>
                {network && (
                  <span className="text-[10px] font-mono-telemetry font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                    {network.roomCode}
                  </span>
                )}
              </div>

              <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
                {sortedPlayers.length === 0 ? (
                  <div className="text-xs text-slate-400 italic py-4 text-center">
                    No players in room yet. Open the lobby to start!
                  </div>
                ) : (
                  sortedPlayers.map((p, idx) => {
                    const isDrawingNow = currentDrawer?.id === p.id;
                    const hasGuessed = guessedPlayerIds.has(p.id);

                    return (
                      <div
                        key={p.id}
                        className={`p-2 rounded-xl border flex items-center justify-between transition-all ${
                          hasGuessed
                            ? 'bg-emerald-950/25 border-emerald-700'
                            : isDrawingNow
                            ? 'bg-orange-500/20 border-orange-500/40'
                            : 'bg-slate-900 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[11px] font-bold text-slate-400 w-4 text-center shrink-0">
                            #{idx + 1}
                          </span>
                          <div
                            className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] font-black shadow-xs shrink-0"
                            style={{ backgroundColor: p.avatarColor }}
                          >
                            {p.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="text-left min-w-0">
                            <span className="text-xs font-bold text-white block leading-tight truncate">
                              {p.name} {network && p.id === network.myId && '(You)'}
                            </span>
                            <span className="text-[10px] text-slate-400 font-medium">
                              {isDrawingNow ? '🎨 Drawing' : hasGuessed ? '✅ Guessed' : 'Thinking...'}
                            </span>
                          </div>
                        </div>

                        <span className="text-xs font-mono-telemetry font-black text-orange-400 shrink-0">
                          {p.score || 0} pts
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 space-y-1.5">
              {isLocalMode && phase === 'drawing' && (
                <button
                  type="button"
                  onClick={() => endLocalTurn('Turn skipped')}
                  className="w-full py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-bold text-amber-300 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>End Turn &amp; Reveal Word</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowRoomModal(true)}
                className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Manage Room Lobby</span>
              </button>
            </div>
          </div>

          {/* Middle: Canvas & Drawing Tools */}
          <div className="order-1 lg:order-2 lg:col-span-2 flex flex-col items-center">
            <div className="relative w-full aspect-[4/3] bg-white rounded-2xl border-2 border-slate-800 shadow-xl overflow-hidden touch-none">
              <canvas
                ref={canvasRef}
                width={800}
                height={600}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className={`w-full h-full object-contain ${
                  canDrawNow ? (tool === 'fill' ? 'cursor-cell' : 'cursor-crosshair') : 'cursor-default'
                }`}
              />

              {/* Lobby Waiting Overlay */}
              {phase === 'lobby' && (
                <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-white text-center z-20">
                  <div className="w-16 h-16 rounded-2xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-3xl mb-3 shadow-lg shadow-orange-500/20">
                    🎨
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-black mb-1 font-display">
                    SCRIBBLE
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300 max-w-sm mb-5 leading-relaxed">
                    Draw prompts live, reveal progressive hints, and race friends to guess the secret word!
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowRoomModal(true)}
                    className="px-6 py-3 rounded-2xl bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-bold text-sm shadow-xl shadow-orange-500/30 transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <Users className="w-4 h-4" />
                    <span>Open Room Lobby (2–8 Players)</span>
                  </button>
                </div>
              )}

              {/* Local Pass-and-Play Privacy Handoff */}
              {phase === 'word_selection' && isLocalMode && !localPrivacyReady && (
                <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-white text-center z-20">
                  <span className="text-xs font-mono-telemetry uppercase tracking-wider text-amber-400 font-bold mb-1">
                    Pass &amp; Play Handoff
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black mb-2 font-display">
                    Pass device to {currentDrawer?.name}
                  </h3>
                  <p className="text-xs text-slate-300 max-w-xs mb-5">
                    Other players look away while {currentDrawer?.name} picks a secret word to draw.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setLocalPrivacyReady(true);
                    }}
                    className="px-5 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm shadow-lg shadow-orange-500/25 flex items-center gap-2 cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    <span>I&apos;m {currentDrawer?.name} — Show Word Choices</span>
                  </button>
                </div>
              )}

              {/* Word Selection Drawer Modal */}
              {phase === 'word_selection' && ((isLocalMode && localPrivacyReady) || isNetworkDrawer) && (
                <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-white text-center z-20 animate-fadeIn">
                  <span className="text-xs font-mono-telemetry text-amber-400 font-bold mb-1">
                    Auto-picking in {wordPickTimeLeft}s
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black mb-1 font-display">
                    Pick a Secret Word to Draw!
                  </h3>
                  <p className="text-xs text-slate-300 font-semibold mb-4">
                    Other players will have to guess your drawing
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 max-w-md">
                    {wordChoices.map((item) => (
                      <button
                        key={item.word}
                        type="button"
                        onClick={() => handleSelectWord(item.word)}
                        className="px-5 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 hover:scale-105 active:scale-95 text-white font-bold text-sm sm:text-base shadow-lg shadow-orange-500/25 transition-all cursor-pointer flex flex-col items-center"
                      >
                        <span>{item.word}</span>
                        <span className="text-[10px] opacity-80 font-normal">
                          {item.category} • {item.difficulty}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Word Selection Guesser Overlay (Online) */}
              {phase === 'word_selection' && network && !isNetworkDrawer && (
                <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-white text-center z-20">
                  <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mb-3" />
                  <h3 className="text-lg font-bold mb-1">
                    {currentDrawer?.name} is choosing a word...
                  </h3>
                  <p className="text-xs text-slate-300">
                    Get ready to guess in the chat! ({wordPickTimeLeft}s)
                  </p>
                </div>
              )}

              {/* Round Reveal Overlay */}
              {phase === 'round_reveal' && (
                <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-white text-center z-20 animate-fadeIn">
                  <span className="text-xs font-mono-telemetry uppercase tracking-wider text-amber-400 font-bold mb-1">
                    {revealReason || 'Turn Over!'}
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-black mb-3 text-orange-400">
                    The word was: &quot;{secretWord}&quot;
                  </h3>
                  {Object.keys(turnDeltas).length > 0 && (
                    <div className="w-full max-w-xs space-y-1 mb-3 bg-slate-900/90 border border-slate-800 rounded-xl p-2.5">
                      {players
                        .filter((p) => (turnDeltas[p.id] || 0) > 0)
                        .map((p) => (
                          <div key={p.id} className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-200">{p.name}</span>
                            <span className="font-mono-telemetry font-bold text-emerald-400">
                              +{turnDeltas[p.id]} pts
                            </span>
                          </div>
                        ))}
                    </div>
                  )}
                  <p className="text-xs text-slate-400">
                    Next turn starting in a few seconds...
                  </p>
                </div>
              )}
            </div>

            {/* Drawing Toolbar (Visible to drawer) */}
            {canDrawNow && (
              <div className="w-full mt-2.5 p-2.5 bg-[#12141f] border border-slate-800 rounded-2xl shadow-sm flex flex-wrap items-center justify-between gap-2">
                {/* 18-Color Palette */}
                <div className="flex items-center gap-1.5 flex-wrap max-w-full sm:max-w-[58%]">
                  {PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setColor(c);
                        if (tool === 'eraser') setTool('brush');
                      }}
                      className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 transition-transform cursor-pointer ${
                        tool !== 'eraser' && color === c
                          ? 'scale-125 border-orange-500 shadow-md ring-2 ring-orange-400'
                          : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label={`Color ${c}`}
                    />
                  ))}
                </div>

                {/* Brush / Fill / Eraser / Undo / Clear */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setTool('brush');
                    }}
                    className={`p-1.5 rounded-xl border transition-all cursor-pointer ${
                      tool === 'brush'
                        ? 'bg-orange-500 text-white border-orange-600'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                    title="Brush"
                    aria-label="Brush tool"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setTool('fill');
                    }}
                    className={`p-1.5 rounded-xl border transition-all cursor-pointer ${
                      tool === 'fill'
                        ? 'bg-orange-500 text-white border-orange-600'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                    title="Fill Bucket"
                    aria-label="Fill bucket tool"
                  >
                    <PaintBucket className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setTool('eraser');
                    }}
                    className={`p-1.5 rounded-xl border transition-all cursor-pointer ${
                      tool === 'eraser'
                        ? 'bg-orange-500 text-white border-orange-600'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                    title="Eraser"
                    aria-label="Eraser tool"
                  >
                    <Eraser className="w-4 h-4" />
                  </button>

                  {BRUSH_SIZES.map((b) => (
                    <button
                      key={b.size}
                      type="button"
                      onClick={() => setBrushSize(b.size)}
                      title={`${b.label} brush`}
                      aria-label={`${b.label} brush size`}
                      className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                        brushSize === b.size ? 'bg-slate-700 border-orange-500' : 'border-slate-800'
                      }`}
                    >
                      <div className="rounded-full bg-white" style={{ width: b.dot, height: b.dot }} />
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={!canUndo}
                    className="p-1.5 rounded-xl bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 transition-all cursor-pointer disabled:opacity-40"
                    title="Undo"
                    aria-label="Undo last stroke"
                  >
                    <Undo2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleClearCanvas}
                    className="p-1.5 rounded-xl bg-rose-950/40 text-rose-400 border border-rose-800 hover:bg-rose-900/60 transition-all cursor-pointer"
                    title="Clear Board"
                    aria-label="Clear canvas"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Live Chat & Guess Input */}
          <div className="order-2 lg:order-3 lg:col-span-1 bg-[#12141f] border border-slate-800 rounded-2xl p-3 shadow-sm flex flex-col justify-between h-[380px] lg:h-[520px]">
            <div className="pb-2 mb-1 border-b border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Live Chat &amp; Guesses
              </span>
              {hasGuessedCorrectly && (
                <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Guessed!
                </span>
              )}
            </div>

            <div
              ref={chatScrollRef}
              className="flex-1 overflow-y-auto space-y-1.5 pr-1 text-left text-xs font-mono-telemetry"
            >
              {chatMessages.length === 0 ? (
                <div className="text-xs text-slate-400 italic py-6 text-center">
                  Type your guesses below to score points!
                </div>
              ) : (
                chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`px-2.5 py-1.5 rounded-xl break-words ${
                      msg.isCorrect
                        ? 'bg-emerald-950/40 border border-emerald-800 text-emerald-300 font-bold'
                        : msg.isClose
                        ? 'bg-amber-950/40 border border-amber-800 text-amber-300 font-bold'
                        : msg.isSystem
                        ? 'bg-orange-500/20 text-orange-300 font-semibold'
                        : 'bg-slate-900 text-slate-200'
                    }`}
                  >
                    {!msg.isSystem && (
                      <span className="font-bold text-slate-400 mr-1.5">
                        {msg.sender}:
                      </span>
                    )}
                    <span>{msg.text}</span>
                  </div>
                ))
              )}
            </div>

            {/* Local Mode Guesser Selector */}
            {isLocalMode && phase === 'drawing' && nonDrawerLocalPlayers.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80 flex items-center gap-1 flex-wrap">
                <span className="text-[10px] text-slate-400 font-bold uppercase mr-1">Guess as:</span>
                {nonDrawerLocalPlayers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setLocalGuesserId(p.id)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                      localGuesserId === p.id
                        ? 'bg-orange-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            )}

            {/* Guess input form */}
            <form onSubmit={handleSendGuess} className="mt-2 pt-2 border-t border-slate-800 flex items-center gap-1.5">
              <input
                type="text"
                value={guessInput}
                onChange={(e) => setGuessInput(e.target.value)}
                disabled={phase !== 'drawing'}
                placeholder={
                  phase !== 'drawing'
                    ? 'Waiting for turn...'
                    : isNetworkDrawer
                    ? 'Chat with players...'
                    : hasGuessedCorrectly
                    ? 'Guessed! Chat safely...'
                    : 'Type your guess here...'
                }
                className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white font-medium focus:outline-none focus:border-orange-500 disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={!guessInput.trim() || phase !== 'drawing'}
                className="p-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white shadow-md shadow-orange-500/25 transition-all cursor-pointer disabled:opacity-40"
                aria-label="Send guess"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>

        {/* Game Over Modal */}
        <GameOverModal
          isOpen={phase === 'game_over'}
          title="🏆 Scribble Match Finished!"
          message={
            sortedPlayers.length > 0
              ? `Winner: ${sortedPlayers[0].name} with ${sortedPlayers[0].score || 0} points!`
              : 'Great match!'
          }
          score={
            sortedPlayers.find((p) => (network ? p.id === network.myId : p.id === 'p1'))?.score || 0
          }
          onRestart={handlePlayAgain}
        />

        {/* Room Management Modal */}
        <MultiplayerRoomModal
          isOpen={showRoomModal}
          onClose={() => setShowRoomModal(false)}
          gameTitle="Scribble: Draw & Guess"
          minPlayers={2}
          maxPlayers={8}
          networkInstance={network || undefined}
          onRoomConnected={(net) => {
            setNetwork(net);
            setPlayers(net.players);
          }}
          onStartLocalGame={(names) => {
            const localPlayers: RoomPlayer[] = names.map((name, i) => ({
              id: `p${i + 1}`,
              name,
              isHost: i === 0,
              avatarColor: PALETTE[(i + 4) % PALETTE.length],
              score: 0,
            }));
            setNetwork(null);
            setPlayers(localPlayers);
            playersRef.current = localPlayers;
            setRound(1);
            roundRef.current = 1;
            setCurrentDrawerIndex(0);
            drawerIdxRef.current = 0;
            setChatMessages([]);
            setGuessedPlayerIds(new Set());
            setTurnDeltas({});
            setWordChoices(getRandomWordOptions(3));
            setLocalPrivacyReady(false);
            setWordPickTimeLeft(WORD_SELECT_DURATION);
            clearCanvasLocal();
            setPhase('word_selection');
          }}
          onStartOnlineGame={(net) => {
            setNetwork(net);
            setPlayers(net.players);
            if (net.isHost && net.networkMode !== 'socketio') {
              net.broadcast({
                type: 'SCRIBBLE_GAME_START',
                senderId: net.myId,
                senderName: net.myName,
                payload: {
                  round: 1,
                  currentDrawerIndex: 0,
                  players: net.players.map((p) => ({ ...p, score: 0 })),
                },
                timestamp: Date.now(),
              });
            }
          }}
        />
      </div>
    </GameLayout>
  );
};
