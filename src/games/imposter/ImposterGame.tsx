import React, { useEffect, useRef, useState } from 'react';
import { GameLayout } from '../../components/GameLayout';
import { GAMES } from '../../lib/gamesRegistry';
import { sounds } from '../../lib/audio';
import { getRandomWord, IMPOSTER_CATEGORIES } from './wordBank';
import {
  checkImposterWordGuess,
  clampImposterCount,
  createEmptyRoleHistory,
  getAllowedImposterCounts,
  makePlayerKey,
  selectFairImposters,
  shuffleIndices,
  tallyPlayerVotes,
  type ImposterRoleHistory,
} from './imposterEngine';
import confetti from 'canvas-confetti';
import {
  Eye,
  EyeOff,
  Send,
  Vote,
  RotateCcw,
  Sparkles,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  MessageSquare,
  Users,
  Timer,
  Play,
  Pause,
} from 'lucide-react';
import { navigate } from '../../lib/router';

type GamePhase =
  | 'setup'
  | 'roleReveal'
  | 'discussion'
  | 'voting'
  | 'voteResults'
  | 'imposterGuess'
  | 'winner';

type DiscussionMode = 'talk' | 'text';

interface Player {
  id: number;
  name: string;
  isImposter: boolean;
  eliminated: boolean;
  clue?: string;
  votedForId?: number;
}

interface DiscussionMessage {
  id: number;
  playerName: string;
  text: string;
}

const AVATAR_COLORS = [
  'bg-orange-500/25 border-orange-400/50 text-orange-200',
  'bg-sky-500/25 border-sky-400/50 text-sky-200',
  'bg-emerald-500/25 border-emerald-400/50 text-emerald-200',
  'bg-purple-500/25 border-purple-400/50 text-purple-200',
  'bg-amber-500/25 border-amber-400/50 text-amber-200',
  'bg-rose-500/25 border-rose-400/50 text-rose-200',
  'bg-teal-500/25 border-teal-400/50 text-teal-200',
  'bg-indigo-500/25 border-indigo-400/50 text-indigo-200',
];

const TIMER_PRESETS = [
  { label: 'Off', seconds: 0 },
  { label: '1:00', seconds: 60 },
  { label: '1:30', seconds: 90 },
  { label: '2:00', seconds: 120 },
  { label: '3:00', seconds: 180 },
];

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export const ImposterGame: React.FC = () => {
  const gameInfo = GAMES.find((g) => g.id === 'imposter') || {
    id: 'imposter',
    name: 'Imposter',
    description: 'Social deduction party game. Find who doesn’t know the secret word!',
    icon: '🕵️‍♂️',
    category: 'Party',
    playerCount: '3–8 Players',
    difficulty: 'Casual',
    tier: 3,
    howToPlay: [
      'Everyone knows the secret word except the Imposter(s).',
      'Take turns giving a 1-word or short clue aloud around the table.',
      'Discuss together and privately vote for who you think is the Imposter.',
      'If caught, the Imposter gets one final chance to guess the secret word!',
    ],
    controls: [{ key: 'Pass & Play', action: 'Private reveal & voting' }],
    tags: ['imposter', 'party', 'social', 'words'],
  };

  // Setup state
  const [playerCount, setPlayerCount] = useState<number>(4);
  const [playerNames, setPlayerNames] = useState<string[]>([
    'Aryan',
    'Rahul',
    'Sam',
    'Alex',
    'Maya',
    'Leo',
    'Zack',
    'Elena',
  ]);
  const [imposterCount, setImposterCount] = useState<number>(1);
  const [selectedCategoryName, setSelectedCategoryName] = useState<string>('random');
  const [discussionMode, setDiscussionMode] = useState<DiscussionMode>('talk');
  const [discussionTimerPreset, setDiscussionTimerPreset] = useState<number>(120);

  // Persistent fair role-assignment history across rounds of the current match
  const roleHistoryRef = useRef<ImposterRoleHistory>(createEmptyRoleHistory());
  const roundLockRef = useRef<boolean>(false);
  const [roundNumber, setRoundNumber] = useState<number>(0);

  // Round game state
  const [phase, setPhase] = useState<GamePhase>('setup');
  const [players, setPlayers] = useState<Player[]>([]);
  const [speakingOrder, setSpeakingOrder] = useState<number[]>([]);
  const [secretCategory, setSecretCategory] = useState<{ name: string; icon: string }>({
    name: 'Food',
    icon: '🍕',
  });
  const [secretWord, setSecretWord] = useState<string>('');

  // Role reveal sub-states
  const [revealPlayerIdx, setRevealPlayerIdx] = useState<number>(0);
  const [isRoleRevealed, setIsRoleRevealed] = useState<boolean>(false);

  // Discussion phase sub-states (Talk Together default, Text Discussion optional)
  const [timerSecondsLeft, setTimerSecondsLeft] = useState<number>(120);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [textMessages, setTextMessages] = useState<DiscussionMessage[]>([]);
  const [selectedSpeakerId, setSelectedSpeakerId] = useState<number>(0);
  const [textInput, setTextInput] = useState<string>('');
  const nextMsgIdRef = useRef<number>(1);

  // Voting phase sub-states
  const [votingQueueIdx, setVotingQueueIdx] = useState<number>(0);
  const [isVoteScreenRevealed, setIsVoteScreenRevealed] = useState<boolean>(false);
  const [selectedVoteTargetId, setSelectedVoteTargetId] = useState<number | null>(null);

  // Vote Results & Tie state
  const [voteCounts, setVoteCounts] = useState<Record<number, number>>({});
  const [accusedPlayer, setAccusedPlayer] = useState<Player | null>(null);
  const [tiedPlayerIds, setTiedPlayerIds] = useState<number[]>([]);

  // Imposter Guess state
  const [caughtImposterId, setCaughtImposterId] = useState<number | null>(null);
  const [imposterGuessInput, setImposterGuessInput] = useState<string>('');
  const [isImposterGuessRevealed, setIsImposterGuessRevealed] = useState<boolean>(false);

  // Winner state
  const [winnerTeam, setWinnerTeam] = useState<'citizens' | 'imposter'>('citizens');
  const [winReason, setWinReason] = useState<string>('');

  const allowedImposterCounts = getAllowedImposterCounts(playerCount);

  // Keep imposterCount valid whenever playerCount changes
  useEffect(() => {
    const clamped = clampImposterCount(imposterCount, playerCount);
    if (clamped !== imposterCount) {
      setImposterCount(clamped);
    }
  }, [playerCount, imposterCount]);

  // Optional discussion countdown timer
  useEffect(() => {
    if (phase !== 'discussion' || !timerRunning || timerSecondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setTimerSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, timerRunning, timerSecondsLeft]);

  const activePlayers = players.filter((p) => !p.eliminated);
  const remainingImposters = activePlayers.filter((p) => p.isImposter);
  const allImposters = players.filter((p) => p.isImposter);

  // -------------------------------------------------------------
  // START ROUND / NEW MATCH
  // -------------------------------------------------------------
  const startNewRound = (resetHistory = false) => {
    if (roundLockRef.current) return;
    roundLockRef.current = true;
    window.setTimeout(() => {
      roundLockRef.current = false;
    }, 250);

    sounds.playClick();

    if (resetHistory) {
      roleHistoryRef.current = createEmptyRoleHistory();
    }

    // 1. Pick Category & Secret Word
    let chosenCategory = { name: '', icon: '' };
    let chosenWord = '';

    if (selectedCategoryName === 'random') {
      const generated = getRandomWord();
      chosenCategory = { name: generated.category, icon: generated.icon };
      chosenWord = generated.word;
    } else {
      const foundCat =
        IMPOSTER_CATEGORIES.find((c) => c.name === selectedCategoryName) ||
        IMPOSTER_CATEGORIES[0];
      const randomWord = foundCat.words[Math.floor(Math.random() * foundCat.words.length)];
      chosenCategory = { name: foundCat.name, icon: foundCat.icon };
      chosenWord = randomWord;
    }

    setSecretCategory(chosenCategory);
    setSecretWord(chosenWord);

    // 2. Fair, unpredictable Imposter role selection
    const activeNames = playerNames.slice(0, playerCount).map((nm, idx) => nm.trim() || `Player ${idx + 1}`);
    const playerKeys = activeNames.map((nm, idx) => makePlayerKey(idx, nm));
    const clampedImpCount = clampImposterCount(imposterCount, playerCount);

    const { imposterIndices, nextHistory } = selectFairImposters(
      playerKeys,
      clampedImpCount,
      roleHistoryRef.current,
    );
    roleHistoryRef.current = nextHistory;
    const imposterSet = new Set(imposterIndices);

    const initialPlayers: Player[] = activeNames.map((name, idx) => ({
      id: idx,
      name,
      isImposter: imposterSet.has(idx),
      eliminated: false,
      clue: '',
      votedForId: undefined,
    }));

    setPlayers(initialPlayers);
    setSpeakingOrder(shuffleIndices(initialPlayers.length));
    setRoundNumber(nextHistory.roundsPlayed);

    // Reset sub-states
    setRevealPlayerIdx(0);
    setIsRoleRevealed(false);
    setTimerSecondsLeft(discussionTimerPreset);
    setTimerRunning(false);
    setTextMessages([]);
    setSelectedSpeakerId(0);
    setTextInput('');
    setVotingQueueIdx(0);
    setIsVoteScreenRevealed(false);
    setSelectedVoteTargetId(null);
    setVoteCounts({});
    setAccusedPlayer(null);
    setTiedPlayerIds([]);
    setCaughtImposterId(null);
    setImposterGuessInput('');
    setIsImposterGuessRevealed(false);

    setPhase('roleReveal');
  };

  const handleReturnToSetup = () => {
    sounds.playClick();
    roleHistoryRef.current = createEmptyRoleHistory();
    setRoundNumber(0);
    setTimerRunning(false);
    setPhase('setup');
  };

  // -------------------------------------------------------------
  // ROLE REVEAL STEP
  // -------------------------------------------------------------
  const handleRevealRole = () => {
    sounds.playClick();
    setIsRoleRevealed(true);
  };

  const handleNextPlayerRole = () => {
    sounds.playClick();
    if (revealPlayerIdx + 1 < players.length) {
      setRevealPlayerIdx(revealPlayerIdx + 1);
      setIsRoleRevealed(false);
    } else {
      // All players have viewed their role -> go straight to Discussion (Talk Together default!)
      setTimerSecondsLeft(discussionTimerPreset);
      setTimerRunning(discussionTimerPreset > 0);
      setPhase('discussion');
    }
  };

  // -------------------------------------------------------------
  // DISCUSSION PHASE (Talk Together default, Text optional)
  // -------------------------------------------------------------
  const handleAddOptionalMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = textInput.trim();
    if (!trimmed) return;
    const speaker = activePlayers.find((p) => p.id === selectedSpeakerId) || activePlayers[0];
    if (!speaker) return;

    sounds.playClick();
    setTextMessages((prev) => [
      ...prev,
      { id: nextMsgIdRef.current++, playerName: speaker.name, text: trimmed },
    ]);
    setPlayers((prev) =>
      prev.map((p) => (p.id === speaker.id ? { ...p, clue: trimmed } : p)),
    );
    setTextInput('');
  };

  const beginVotingPhase = (sourcePlayers?: Player[]) => {
    sounds.playClick();
    setTimerRunning(false);
    // Clear any previous votes cleanly so duplicate/stale votes can never carry over
    const base = sourcePlayers ?? players;
    setPlayers(base.map((p) => ({ ...p, votedForId: undefined })));
    setVotingQueueIdx(0);
    setIsVoteScreenRevealed(false);
    setSelectedVoteTargetId(null);
    setTiedPlayerIds([]);
    setAccusedPlayer(null);
    setPhase('voting');
  };

  // -------------------------------------------------------------
  // PRIVATE VOTING STEP
  // -------------------------------------------------------------
  const eligibleVoters = activePlayers;
  const currentVotingPlayer = eligibleVoters[votingQueueIdx];

  const handleRevealVotingScreen = () => {
    sounds.playClick();
    setIsVoteScreenRevealed(true);
    setSelectedVoteTargetId(null);
  };

  const handleCastVote = () => {
    if (!currentVotingPlayer) return;
    if (selectedVoteTargetId === null || selectedVoteTargetId === currentVotingPlayer.id) return;
    // Duplicate-vote guard
    if (currentVotingPlayer.votedForId !== undefined) return;

    sounds.playClick();
    const voterId = currentVotingPlayer.id;
    const updated = players.map((p) =>
      p.id === voterId ? { ...p, votedForId: selectedVoteTargetId } : p,
    );
    setPlayers(updated);

    if (votingQueueIdx + 1 < eligibleVoters.length) {
      setVotingQueueIdx(votingQueueIdx + 1);
      setIsVoteScreenRevealed(false);
      setSelectedVoteTargetId(null);
    } else {
      const stillActive = updated.filter((p) => !p.eliminated);
      const tally = tallyPlayerVotes(stillActive);
      setVoteCounts(tally.counts);
      setTiedPlayerIds(tally.tiedIds);
      setAccusedPlayer(
        tally.accusedId !== null ? updated.find((p) => p.id === tally.accusedId) || null : null,
      );
      setPhase('voteResults');
    }
  };

  const handleBreakTieRandomly = () => {
    if (tiedPlayerIds.length === 0) return;
    sounds.playClick();
    const luckyId = tiedPlayerIds[Math.floor(Math.random() * tiedPlayerIds.length)];
    const chosen = players.find((p) => p.id === luckyId) || null;
    setAccusedPlayer(chosen);
    setTiedPlayerIds([]);
  };

  const handleFullRevote = () => {
    beginVotingPhase();
  };

  // -------------------------------------------------------------
  // POST-VOTING ACTION
  // -------------------------------------------------------------
  const handleProceedAfterResults = () => {
    sounds.playClick();
    if (!accusedPlayer) return;

    if (accusedPlayer.isImposter) {
      setCaughtImposterId(accusedPlayer.id);
      setIsImposterGuessRevealed(false);
      setImposterGuessInput('');
      setPhase('imposterGuess');
    } else {
      const impNames = allImposters.map((p) => p.name).join(' & ');
      setWinnerTeam('imposter');
      setWinReason(
        `The group falsely accused ${accusedPlayer.name}! The real Imposter${allImposters.length > 1 ? 's were' : ' was'} ${impNames}.`,
      );
      sounds.playGameOver();
      setPhase('winner');
    }
  };

  // -------------------------------------------------------------
  // IMPOSTER FINAL GUESS STEP
  // -------------------------------------------------------------
  const handleSubmitImposterGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!imposterGuessInput.trim()) return;

    sounds.playClick();
    const caught = players.find((p) => p.id === caughtImposterId) || remainingImposters[0];
    const isCorrect = checkImposterWordGuess(imposterGuessInput, secretWord);

    if (isCorrect) {
      setWinnerTeam('imposter');
      setWinReason(
        `${caught?.name ?? 'The Imposter'} was caught, but correctly guessed the secret word "${secretWord}"!`,
      );
      sounds.playWin();
      setPhase('winner');
      return;
    }

    // Wrong guess -> eliminate this caught Imposter
    const nextPlayers = players.map((p) =>
      p.id === caught?.id ? { ...p, eliminated: true, votedForId: undefined } : { ...p, votedForId: undefined },
    );
    setPlayers(nextPlayers);

    const impostersLeft = nextPlayers.filter((p) => !p.eliminated && p.isImposter);
    if (impostersLeft.length > 0) {
      // Multi-imposter game continues until all Imposters are caught!
      setCaughtImposterId(null);
      setAccusedPlayer(null);
      setTiedPlayerIds([]);
      setTimerSecondsLeft(discussionTimerPreset);
      setTimerRunning(discussionTimerPreset > 0);
      setPhase('discussion');
    } else {
      const impNames = allImposters.map((p) => p.name).join(' & ');
      setWinnerTeam('citizens');
      setWinReason(
        `Citizens caught ${allImposters.length > 1 ? 'all Imposters' : 'the Imposter'} (${impNames})! Final guess "${imposterGuessInput.trim()}" was incorrect.`,
      );
      sounds.playWin();
      confetti({ particleCount: 120, spread: 70, origin: { y: 0.6 } });
      setPhase('winner');
    }
  };

  const currentRevealPlayer = players[revealPlayerIdx];
  const caughtImposterPlayer = players.find((p) => p.id === caughtImposterId) || null;
  const coImpostersForReveal =
    currentRevealPlayer && currentRevealPlayer.isImposter
      ? allImposters.filter((p) => p.id !== currentRevealPlayer.id)
      : [];

  return (
    <GameLayout game={gameInfo} onRestart={handleReturnToSetup}>
      <div className="w-full max-w-2xl mx-auto flex flex-col items-center px-4 py-6 select-none font-body">
        {/* ========================================================= */}
        {/* PHASE 1: SETUP PHASE                                      */}
        {/* ========================================================= */}
        {phase === 'setup' && (
          <div className="w-full arcade-card rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl">
            <div className="text-center mb-6">
              <span className="text-4xl mb-2 inline-block">🕵️‍♂️</span>
              <h1 className="font-display text-3xl sm:text-4xl font-black text-white tracking-tight">
                IMPOSTER
              </h1>
              <p className="text-sm text-slate-400 mt-1 max-w-md mx-auto">
                Pass the phone to secretly reveal roles, talk together in real life, and vote out the Imposter!
              </p>
            </div>

            {/* Player Count Selector */}
            <div className="mb-5">
              <label className="text-xs font-mono-telemetry uppercase text-slate-400 mb-2 flex items-center justify-between">
                <span>Number of Players:</span>
                <span className="text-orange-400 font-bold">{playerCount} PLAYERS</span>
              </label>
              <div className="grid grid-cols-6 gap-2">
                {[3, 4, 5, 6, 7, 8].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setPlayerCount(count);
                    }}
                    className={`py-2.5 rounded-xl text-sm font-display font-bold transition-all cursor-pointer ${
                      playerCount === count
                        ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/25 scale-105'
                        : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700/80 border border-slate-700'
                    }`}
                  >
                    {count}P
                  </button>
                ))}
              </div>
            </div>

            {/* Imposter Count & Discussion Mode Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
              <div>
                <label className="block text-xs font-mono-telemetry uppercase text-slate-400 mb-2">
                  Imposters:
                </label>
                <div className="flex gap-2">
                  {allowedImposterCounts.map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setImposterCount(cnt);
                      }}
                      className={`flex-1 py-2.5 rounded-xl text-xs font-display font-bold transition-all cursor-pointer ${
                        imposterCount === cnt
                          ? 'bg-rose-600 text-white shadow-md shadow-rose-600/25'
                          : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 border border-slate-700'
                      }`}
                    >
                      {cnt} {cnt === 1 ? 'Imposter' : 'Imposters'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono-telemetry uppercase text-slate-400 mb-2">
                  Discussion Style:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setDiscussionMode('talk');
                    }}
                    className={`py-2.5 px-2 rounded-xl text-xs font-display font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      discussionMode === 'talk'
                        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/25'
                        : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 border border-slate-700'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    Talk Together
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setDiscussionMode('text');
                    }}
                    className={`py-2.5 px-2 rounded-xl text-xs font-display font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      discussionMode === 'text'
                        ? 'bg-sky-600 text-white shadow-md shadow-sky-600/25'
                        : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 border border-slate-700'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Text Chat
                  </button>
                </div>
              </div>
            </div>

            {/* Player Names Configuration */}
            <div className="mb-5">
              <label className="block text-xs font-mono-telemetry uppercase text-slate-400 mb-2">
                Player Names:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-48 overflow-y-auto pr-1">
                {Array.from({ length: playerCount }).map((_, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-6 text-xs font-mono-telemetry text-slate-500 text-right">
                      #{idx + 1}
                    </span>
                    <input
                      type="text"
                      maxLength={18}
                      value={playerNames[idx] || ''}
                      onChange={(e) => {
                        const copy = [...playerNames];
                        copy[idx] = e.target.value;
                        setPlayerNames(copy);
                      }}
                      placeholder={`Player ${idx + 1}`}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-100 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Category & Optional Timer */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-7">
              <div className="sm:col-span-2">
                <label className="block text-xs font-mono-telemetry uppercase text-slate-400 mb-2">
                  Word Category:
                </label>
                <select
                  value={selectedCategoryName}
                  onChange={(e) => setSelectedCategoryName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 text-sm focus:outline-none focus:border-orange-500 cursor-pointer"
                >
                  <option value="random">🎲 Random Category (Recommended)</option>
                  {IMPOSTER_CATEGORIES.map((cat) => (
                    <option key={cat.name} value={cat.name}>
                      {cat.icon} {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-mono-telemetry uppercase text-slate-400 mb-2">
                  Timer (Optional):
                </label>
                <select
                  value={discussionTimerPreset}
                  onChange={(e) => setDiscussionTimerPreset(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 text-sm focus:outline-none focus:border-orange-500 cursor-pointer"
                >
                  {TIMER_PRESETS.map((t) => (
                    <option key={t.seconds} value={t.seconds}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Start Button */}
            <button
              type="button"
              onClick={() => startNewRound(true)}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-98 text-white font-display font-bold text-base shadow-xl shadow-orange-500/25 flex items-center justify-center gap-2.5 cursor-pointer transition-all"
            >
              <Sparkles className="w-5 h-5" />
              <span>Start Secret Round</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* ========================================================= */}
        {/* PHASE 2: PRIVATE ROLE REVEAL                              */}
        {/* ========================================================= */}
        {phase === 'roleReveal' && currentRevealPlayer && (
          <div className="w-full arcade-card rounded-3xl p-6 sm:p-8 text-center border border-slate-800 shadow-2xl">
            <div className="text-xs font-mono-telemetry text-slate-400 uppercase tracking-wider mb-2">
              Round {roundNumber} • Private Role Reveal • Player {revealPlayerIdx + 1} of {players.length}
            </div>

            {!isRoleRevealed ? (
              <div className="py-6">
                <div className="w-20 h-20 mx-auto mb-4 rounded-3xl bg-orange-950/50 border border-orange-500/30 flex items-center justify-center text-4xl shadow-inner animate-pulse">
                  📱
                </div>
                <h3 className="text-sm font-mono-telemetry uppercase text-slate-400 mb-1">
                  Pass the device to:
                </h3>
                <h2 className="font-display text-4xl sm:text-5xl font-black text-white tracking-tight mb-4">
                  {currentRevealPlayer.name}
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 max-w-sm mx-auto mb-8">
                  Keep the screen hidden from everyone else before tapping reveal!
                </p>

                <button
                  type="button"
                  onClick={handleRevealRole}
                  className="px-8 py-4 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-98 text-white font-display font-bold text-base shadow-xl shadow-orange-500/25 flex items-center justify-center gap-2.5 mx-auto cursor-pointer transition-all"
                >
                  <Eye className="w-5 h-5" />
                  <span>Reveal My Secret Role</span>
                </button>
              </div>
            ) : (
              <div className="py-4 animate-fadeIn">
                <h3 className="text-xs font-mono-telemetry uppercase text-slate-400 mb-1">
                  Role for {currentRevealPlayer.name}
                </h3>

                {currentRevealPlayer.isImposter ? (
                  <div className="my-6 p-6 rounded-2xl bg-rose-950/40 border-2 border-rose-500/60 shadow-xl">
                    <span className="text-5xl inline-block mb-3 animate-bounce">🕵️‍♂️</span>
                    <h2 className="font-display text-3xl sm:text-4xl font-black text-rose-300 tracking-tight mb-2">
                      YOU ARE THE IMPOSTER!
                    </h2>
                    <p className="text-xs font-mono-telemetry uppercase text-rose-400 font-bold mb-3">
                      Category: {secretCategory.icon} {secretCategory.name}
                    </p>
                    {coImpostersForReveal.length > 0 && (
                      <p className="text-xs font-bold text-amber-300 mb-3">
                        Partner Imposter{coImpostersForReveal.length > 1 ? 's' : ''}:{' '}
                        {coImpostersForReveal.map((p) => p.name).join(', ')}
                      </p>
                    )}
                    <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 text-xs sm:text-sm text-slate-300 leading-relaxed max-w-md mx-auto">
                      <p className="font-bold text-white mb-1">⚠️ You do NOT know the secret word.</p>
                      <p>
                        Listen to the group, fake confidence, and blend in. If caught, you get one guess at the secret word!
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="my-6 p-6 rounded-2xl bg-emerald-950/40 border-2 border-emerald-500/60 shadow-xl">
                    <span className="text-5xl inline-block mb-3">🛡️</span>
                    <h2 className="font-display text-2xl sm:text-3xl font-black text-emerald-300 tracking-tight mb-1">
                      YOU ARE INNOCENT
                    </h2>
                    <p className="text-xs font-mono-telemetry uppercase text-emerald-400 font-bold mb-4">
                      Category: {secretCategory.icon} {secretCategory.name}
                    </p>

                    <div className="p-5 rounded-2xl bg-slate-900 border border-emerald-500/30 mb-4 inline-block min-w-[240px]">
                      <span className="text-[11px] font-mono-telemetry text-slate-400 uppercase tracking-widest block mb-1">
                        SECRET WORD
                      </span>
                      <span className="font-display text-3xl sm:text-4xl font-black text-white tracking-wider">
                        {secretWord}
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 max-w-sm mx-auto leading-relaxed">
                      Give a subtle clue that proves you know the word without giving it away to the Imposter!
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleNextPlayerRole}
                  className="px-8 py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-98 text-white font-display font-bold text-sm shadow-md flex items-center justify-center gap-2 mx-auto cursor-pointer transition-all"
                >
                  <EyeOff className="w-4 h-4 text-slate-400" />
                  <span>
                    {revealPlayerIdx + 1 < players.length
                      ? 'Hide & Pass to Next Player'
                      : 'Done! Start Discussion'}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* PHASE 3: DISCUSSION (Talk Together default / Text optional)*/}
        {/* ========================================================= */}
        {phase === 'discussion' && (
          <div className="w-full arcade-card rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl">
            {/* Top Status & Mode Toggle (never resets round/roles!) */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4 mb-5">
              <div>
                <span className="text-xs font-mono-telemetry text-amber-400 uppercase tracking-wider">
                  Round {roundNumber} • {secretCategory.icon} {secretCategory.name}
                  {remainingImposters.length > 1
                    ? ` • ${remainingImposters.length} Imposters Left`
                    : ''}
                </span>
                <h2 className="font-display text-xl sm:text-2xl font-black text-white mt-0.5">
                  Discuss among yourselves. Who do you think is the Imposter?
                </h2>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 mb-5">
              Talk it out, defend your clues, and decide together. Start voting when your group is ready.
            </p>

            {/* Optional Mode Switcher */}
            <div className="flex items-center justify-between gap-2 mb-5">
              <div className="inline-flex rounded-xl bg-slate-900 p-1 border border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setDiscussionMode('talk');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                    discussionMode === 'talk'
                      ? 'bg-emerald-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  Talk Together
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setDiscussionMode('text');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                    discussionMode === 'text'
                      ? 'bg-sky-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Text Discussion
                </button>
              </div>

              {/* Optional Discussion Timer Controls */}
              {discussionTimerPreset > 0 && (
                <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
                  <Timer className={`w-3.5 h-3.5 ${timerSecondsLeft <= 15 && timerSecondsLeft > 0 ? 'text-rose-400 animate-pulse' : 'text-amber-400'}`} />
                  <span className="font-mono-telemetry text-xs font-bold text-white min-w-[36px] text-center">
                    {formatTimer(timerSecondsLeft)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTimerRunning((r) => !r)}
                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    aria-label={timerRunning ? 'Pause timer' : 'Start timer'}
                  >
                    {timerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setTimerSecondsLeft(discussionTimerPreset);
                    }}
                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    aria-label="Reset timer"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>

            {/* Players Grid (Avatars & Suggested Verbal Clue Order) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
              {speakingOrder
                .map((idx) => players[idx])
                .filter((p): p is Player => Boolean(p) && !p.eliminated)
                .map((p, orderIdx) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-col items-center text-center"
                  >
                    <div
                      className={`w-11 h-11 rounded-full border flex items-center justify-center font-display font-black text-sm mb-1.5 ${
                        AVATAR_COLORS[p.id % AVATAR_COLORS.length]
                      }`}
                    >
                      {getInitials(p.name)}
                    </div>
                    <span className="font-display font-bold text-sm text-white truncate w-full">
                      {p.name}
                    </span>
                    <span className="text-[10px] font-mono-telemetry text-slate-500 mt-0.5">
                      Speak #{orderIdx + 1}
                    </span>
                  </div>
                ))}
            </div>

            {/* Optional Text Discussion Panel (NEVER required, NEVER blocks voting) */}
            {discussionMode === 'text' && (
              <div className="mb-6 p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
                <div className="text-[11px] font-mono-telemetry uppercase text-sky-400 mb-2">
                  Optional Text Notes / Clues (Not required)
                </div>

                {textMessages.length > 0 && (
                  <div className="max-h-36 overflow-y-auto space-y-1.5 mb-3 pr-1">
                    {textMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className="px-3 py-1.5 rounded-lg bg-slate-950/70 border border-slate-800 text-xs flex gap-2"
                      >
                        <span className="font-display font-bold text-orange-300 shrink-0">
                          {msg.playerName}:
                        </span>
                        <span className="text-slate-200">{msg.text}</span>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleAddOptionalMessage} className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={selectedSpeakerId}
                    onChange={(e) => setSelectedSpeakerId(Number(e.target.value))}
                    className="px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs cursor-pointer"
                  >
                    {activePlayers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    maxLength={80}
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="Type an optional clue or note..."
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 text-xs focus:outline-none focus:border-sky-500"
                  />
                  <button
                    type="submit"
                    disabled={!textInput.trim()}
                    className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Post
                  </button>
                </form>
              </div>
            )}

            {/* Primary Action: Host can open voting anytime without typing anything */}
            <button
              type="button"
              onClick={() => beginVotingPhase()}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-98 text-white font-display font-bold text-base shadow-xl shadow-orange-500/25 flex items-center justify-center gap-2.5 cursor-pointer transition-all"
            >
              <Vote className="w-5 h-5" />
              <span>Open Voting</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* ========================================================= */}
        {/* PHASE 4: PRIVATE VOTING                                   */}
        {/* ========================================================= */}
        {phase === 'voting' && currentVotingPlayer && (
          <div className="w-full arcade-card rounded-3xl p-6 sm:p-8 text-center border border-slate-800 shadow-2xl">
            <div className="text-xs font-mono-telemetry text-slate-400 uppercase tracking-wider mb-3">
              Private Voting • Voter {votingQueueIdx + 1} of {eligibleVoters.length}
            </div>

            {/* Voter Status Pills (shows who voted without leaking targets) */}
            <div className="flex flex-wrap justify-center gap-1.5 mb-5">
              {eligibleVoters.map((p, idx) => {
                const hasVoted = p.votedForId !== undefined;
                const isCurrent = idx === votingQueueIdx;
                return (
                  <span
                    key={p.id}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-mono-telemetry border ${
                      hasVoted
                        ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                        : isCurrent
                          ? 'bg-orange-500/20 border-orange-400/60 text-orange-200 font-bold'
                          : 'bg-slate-900 border-slate-800 text-slate-500'
                    }`}
                  >
                    {hasVoted ? '✓ ' : ''}{p.name}
                  </span>
                );
              })}
            </div>

            {!isVoteScreenRevealed ? (
              <div className="py-6">
                <div className="w-20 h-20 mx-auto mb-4 rounded-3xl bg-orange-950/50 border border-orange-500/30 flex items-center justify-center text-4xl shadow-inner animate-pulse">
                  🗳️
                </div>
                <h3 className="text-sm font-mono-telemetry uppercase text-slate-400 mb-1">
                  Pass the device to:
                </h3>
                <h2 className="font-display text-4xl sm:text-5xl font-black text-white tracking-tight mb-4">
                  {currentVotingPlayer.name}
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 max-w-sm mx-auto mb-8">
                  Vote privately! No one else will see who you suspect.
                </p>

                <button
                  type="button"
                  onClick={handleRevealVotingScreen}
                  className="px-8 py-4 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-98 text-white font-display font-bold text-base shadow-xl shadow-orange-500/25 flex items-center justify-center gap-2.5 mx-auto cursor-pointer transition-all"
                >
                  <Vote className="w-5 h-5" />
                  <span>Vote Privately</span>
                </button>
              </div>
            ) : (
              <div className="py-4 animate-fadeIn">
                <h2 className="font-display text-2xl font-black text-white mb-1">
                  Who is the Imposter?
                </h2>
                <p className="text-xs text-slate-400 mb-6">
                  {currentVotingPlayer.name}, tap the player you suspect the most:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
                  {eligibleVoters.map((candidate) => {
                    const isSelf = candidate.id === currentVotingPlayer.id;
                    const isSelected = selectedVoteTargetId === candidate.id;

                    return (
                      <button
                        key={candidate.id}
                        type="button"
                        disabled={isSelf}
                        onClick={() => {
                          sounds.playClick();
                          setSelectedVoteTargetId(candidate.id);
                        }}
                        className={`p-4 rounded-2xl border text-left transition-all flex items-center gap-3 ${
                          isSelf
                            ? 'opacity-40 bg-slate-950 border-slate-900 cursor-not-allowed'
                            : isSelected
                              ? 'bg-orange-500/25 border-orange-500 ring-2 ring-orange-500/50 shadow-lg text-white scale-102 cursor-pointer'
                              : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-200 cursor-pointer'
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-full border shrink-0 flex items-center justify-center font-display font-black text-xs ${
                            AVATAR_COLORS[candidate.id % AVATAR_COLORS.length]
                          }`}
                        >
                          {getInitials(candidate.name)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-base truncate">
                              {candidate.name} {isSelf && '(You)'}
                            </span>
                            {isSelected && <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0" />}
                          </div>
                          {candidate.clue && (
                            <p className="text-xs text-slate-400 italic truncate">
                              Note: "{candidate.clue}"
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleCastVote}
                  disabled={selectedVoteTargetId === null}
                  className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 disabled:opacity-40 disabled:cursor-not-allowed active:scale-98 text-white font-display font-bold text-sm shadow-xl shadow-orange-500/25 flex items-center justify-center gap-2 mx-auto cursor-pointer transition-all"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {votingQueueIdx + 1 < eligibleVoters.length
                      ? 'Confirm Vote & Pass Device'
                      : 'Submit Final Vote & Reveal Results'}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* PHASE 5: VOTING RESULTS & TIE RESOLUTION                  */}
        {/* ========================================================= */}
        {phase === 'voteResults' && (
          <div className="w-full arcade-card rounded-3xl p-6 sm:p-8 text-center border border-slate-800 shadow-2xl">
            <span className="text-4xl mb-2 inline-block">🗳️</span>
            <h2 className="font-display text-3xl font-black text-white tracking-tight mb-2">
              VOTING RESULTS
            </h2>
            <p className="text-xs font-mono-telemetry text-slate-400 uppercase tracking-wider mb-6">
              Category: {secretCategory.icon} {secretCategory.name}
            </p>

            <div className="space-y-2.5 mb-7 max-w-md mx-auto">
              {activePlayers.map((p) => {
                const votes = voteCounts[p.id] || 0;
                const isAccused = accusedPlayer?.id === p.id;
                const isTied = tiedPlayerIds.includes(p.id);

                return (
                  <div
                    key={p.id}
                    className={`p-3.5 rounded-xl border flex items-center justify-between ${
                      isAccused
                        ? 'bg-rose-950/40 border-rose-500 text-white shadow-lg'
                        : isTied
                          ? 'bg-amber-950/30 border-amber-500/50 text-white'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3 text-left">
                      <div
                        className={`w-9 h-9 rounded-full border flex items-center justify-center font-display font-black text-xs ${
                          AVATAR_COLORS[p.id % AVATAR_COLORS.length]
                        }`}
                      >
                        {getInitials(p.name)}
                      </div>
                      <span className="font-display font-bold text-base">{p.name}</span>
                    </div>
                    <span className="font-mono-telemetry font-bold text-sm px-2.5 py-1 rounded bg-slate-800 border border-slate-700">
                      {votes} {votes === 1 ? 'vote' : 'votes'}
                    </span>
                  </div>
                );
              })}
            </div>

            {tiedPlayerIds.length > 1 ? (
              <div className="p-5 rounded-2xl bg-amber-950/40 border border-amber-500/50 max-w-md mx-auto">
                <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto mb-2" />
                <h3 className="font-display font-bold text-amber-300 text-lg mb-1">
                  Tie Detected!
                </h3>
                <p className="text-xs text-slate-300 mb-4">
                  {tiedPlayerIds
                    .map((id) => players.find((p) => p.id === id)?.name)
                    .filter(Boolean)
                    .join(' & ')}{' '}
                  tied for the highest votes.
                </p>
                <div className="flex flex-col sm:flex-row gap-2 justify-center">
                  <button
                    type="button"
                    onClick={handleBreakTieRandomly}
                    className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-display font-bold text-xs shadow-md cursor-pointer transition-all"
                  >
                    ⚡ Sudden-Death Tiebreaker
                  </button>
                  <button
                    type="button"
                    onClick={handleFullRevote}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-display font-bold text-xs cursor-pointer transition-all"
                  >
                    🔄 Run Full Revote
                  </button>
                </div>
              </div>
            ) : accusedPlayer ? (
              <div>
                <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 mb-6 max-w-md mx-auto">
                  <span className="text-xs font-mono-telemetry text-slate-400 uppercase tracking-widest block mb-1">
                    MOST ACCUSED PLAYER
                  </span>
                  <span className="font-display text-3xl font-black text-rose-400 tracking-tight block">
                    {accusedPlayer.name}
                  </span>
                  <span className="text-xs text-slate-400 mt-1 block">
                    Received {voteCounts[accusedPlayer.id] || 0}{' '}
                    {(voteCounts[accusedPlayer.id] || 0) === 1 ? 'vote' : 'votes'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleProceedAfterResults}
                  className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-98 text-white font-display font-bold text-base shadow-xl shadow-orange-500/25 flex items-center justify-center gap-2 mx-auto cursor-pointer transition-all"
                >
                  <span>Reveal If {accusedPlayer.name} Is An Imposter</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            ) : null}
          </div>
        )}

        {/* ========================================================= */}
        {/* PHASE 6: IMPOSTER'S FINAL GUESS CHANCE                    */}
        {/* ========================================================= */}
        {phase === 'imposterGuess' && caughtImposterPlayer && (
          <div className="w-full arcade-card rounded-3xl p-6 sm:p-8 text-center border-2 border-rose-500/60 shadow-2xl">
            <div className="text-xs font-mono-telemetry text-rose-400 uppercase tracking-wider mb-2">
              🚨 IMPOSTER CAUGHT! FINAL RECKONING
            </div>

            {!isImposterGuessRevealed ? (
              <div className="py-6">
                <div className="w-20 h-20 mx-auto mb-4 rounded-3xl bg-rose-950/60 border border-rose-500/40 flex items-center justify-center text-4xl shadow-inner animate-pulse">
                  🕵️‍♂️
                </div>
                <h3 className="text-sm font-mono-telemetry uppercase text-slate-400 mb-1">
                  Pass the device to the caught Imposter:
                </h3>
                <h2 className="font-display text-4xl sm:text-5xl font-black text-rose-300 tracking-tight mb-4">
                  {caughtImposterPlayer.name}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 max-w-sm mx-auto mb-8">
                  You were caught! You get ONE final chance to guess the secret word and steal the victory.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setIsImposterGuessRevealed(true);
                  }}
                  className="px-8 py-4 rounded-2xl bg-rose-600 hover:bg-rose-500 active:scale-98 text-white font-display font-bold text-base shadow-xl shadow-rose-600/30 flex items-center justify-center gap-2 mx-auto cursor-pointer transition-all"
                >
                  <span>I Am Ready to Guess</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <div className="py-4 animate-fadeIn">
                <h2 className="font-display text-3xl font-black text-white mb-2">
                  Guess the Secret Word!
                </h2>
                <p className="text-xs font-mono-telemetry text-amber-400 uppercase tracking-widest mb-6">
                  Category: {secretCategory.icon} {secretCategory.name}
                </p>

                <form onSubmit={handleSubmitImposterGuess} className="max-w-md mx-auto mb-6">
                  <div className="mb-4">
                    <input
                      type="text"
                      maxLength={40}
                      value={imposterGuessInput}
                      onChange={(e) => setImposterGuessInput(e.target.value)}
                      placeholder="Enter secret word..."
                      autoFocus
                      className="w-full px-5 py-4 rounded-2xl bg-slate-900 border-2 border-slate-700 text-white text-lg font-display font-bold text-center focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/30"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={!imposterGuessInput.trim()}
                    className="w-full py-4 rounded-2xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed active:scale-98 text-white font-display font-bold text-base shadow-xl shadow-rose-600/30 flex items-center justify-center gap-2 cursor-pointer transition-all"
                  >
                    <span>Submit Final Guess</span>
                  </button>
                </form>

                <p className="text-[11px] text-slate-500">
                  Minor plural differences and leading "the" are accepted.
                </p>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* PHASE 7: WINNER SCREEN                                    */}
        {/* ========================================================= */}
        {phase === 'winner' && (
          <div className="w-full arcade-card rounded-3xl p-6 sm:p-8 text-center border border-slate-800 shadow-2xl animate-fadeIn">
            {winnerTeam === 'citizens' ? (
              <div className="mb-6">
                <span className="text-6xl inline-block mb-3 animate-bounce">🎉</span>
                <h1 className="font-display text-4xl sm:text-5xl font-black text-emerald-400 tracking-tight mb-2">
                  CITIZENS WIN!
                </h1>
                <p className="text-sm sm:text-base text-slate-300 max-w-md mx-auto leading-relaxed">
                  {winReason}
                </p>
              </div>
            ) : (
              <div className="mb-6">
                <span className="text-6xl inline-block mb-3 animate-pulse">😈</span>
                <h1 className="font-display text-4xl sm:text-5xl font-black text-rose-400 tracking-tight mb-2">
                  IMPOSTER{allImposters.length > 1 ? 'S' : ''} WIN!
                </h1>
                <p className="text-sm sm:text-base text-slate-300 max-w-md mx-auto leading-relaxed">
                  {winReason}
                </p>
              </div>
            )}

            <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 mb-6 max-w-sm mx-auto">
              <span className="text-[11px] font-mono-telemetry text-slate-400 uppercase tracking-widest block mb-1">
                SECRET WORD ({secretCategory.icon} {secretCategory.name})
              </span>
              <span className="font-display text-3xl font-black text-white tracking-wider block">
                {secretWord}
              </span>
              <span className="text-xs text-slate-400 mt-2 block">
                Imposter{allImposters.length > 1 ? 's' : ''}:{' '}
                <strong className="text-rose-400">
                  {allImposters.map((p) => p.name).join(', ')}
                </strong>
              </span>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 max-w-md mx-auto">
              <button
                type="button"
                onClick={() => startNewRound(false)}
                className="w-full sm:w-auto flex-1 py-3.5 px-6 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-98 text-white font-display font-bold text-sm shadow-xl shadow-orange-500/25 flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again (Same Players)</span>
              </button>

              <button
                type="button"
                onClick={handleReturnToSetup}
                className="w-full sm:w-auto py-3.5 px-6 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-display font-bold text-sm cursor-pointer transition-all"
              >
                New Match
              </button>

              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  navigate('/');
                }}
                className="w-full sm:w-auto py-3.5 px-6 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white font-display font-bold text-sm cursor-pointer transition-all"
              >
                Back to Games
              </button>
            </div>
          </div>
        )}
      </div>
    </GameLayout>
  );
};
