import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameLayout } from '../../components/GameLayout';
import { GAMES } from '../../lib/gamesRegistry';
import {
  createAiGrid,
  resolvePlayerAiCollisions,
  stepAiRacers,
  type AiRacerState,
} from './aiRacers';
import { preloadAllTeamSprites, preloadRedBullSprites } from './assetLoader';
import { RaceAudioEngine } from './audio';
import {
  GhostRecorder,
  STORAGE_KEYS,
  addLeaderboardEntry,
  createInitialCarState,
  createInitialTimer,
  formatLapTime,
  getThermalLevel,
  loadLeaderboard,
  loadSavedGhost,
  loadSavedRecords,
  saveGhost,
  saveRecords,
  stepPhysics,
} from './physics';
import { PitRadioManager, type RadioMessage } from './radio';
import { renderFrame } from './renderer';
import {
  DS,
  N,
  TEAMS,
  TRACK,
  TRACK_LEN,
  buildMinimapData,
  getCornerNameAt,
  worldPointAt,
} from './trackData';
import type {
  CameraMode,
  ControlInput,
  GameOptions,
  LapTimerState,
  LeaderboardEntry,
  SelectedEntry,
} from './types';

interface HudSnapshot {
  lapText: string;
  lastLap: string;
  bestLap: string;
  idealLap: string;
  sectors: [string, string, string];
  sectorStates: [('none' | 'purple' | 'green' | 'yellow'), ('none' | 'purple' | 'green' | 'yellow'), ('none' | 'purple' | 'green' | 'yellow')];
  speedKmh: number;
  gearText: string;
  tooFast: boolean;
  cornerName: string;
  notice: string;
  noticeGood: boolean;
  carMapPt: { x: number; y: number };
  ghostMapPt: { x: number; y: number } | null;
  aiMapPts: { x: number; y: number; color: string }[];
  playerPos: number;
  totalCars: number;
  raceLap: number;
  totalLaps: number;
  countdownLights: number;
  countdownBanner: string;
}

const QUICK_RACE_LAPS = 3;

interface StandingsRow {
  id: string;
  name: string;
  teamName: string;
  number: number;
  color: string;
  isPlayer: boolean;
  totalDist: number;
  finishTime: number | null;
}

function HelmetBadge({
  primary,
  secondary,
  size = 24,
}: {
  primary: string;
  secondary: string;
  size?: number;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0">
      <circle cx="12" cy="12" r="10" fill={primary} stroke="#0f172a" strokeWidth="2" />
      <path d="M4 11 C7 7, 17 7, 20 11 L20 14 L4 14 Z" fill={secondary} />
      <rect x="6" y="10" width="12" height="4" rx="1.5" fill="#0f172a" />
    </svg>
  );
}

const TUTORIAL_SLIDES = [
  {
    title: 'Throttle & Automatic Gearbox',
    text: (callsign: string) =>
      `${callsign}, radio check. Hold GAS to accelerate out of the corner. The 7-speed gearbox shifts automatically.`,
    mobile: 'GAS — green pedal on the right',
    desktop: '↑ or W',
  },
  {
    title: 'Braking Before the Apex',
    text: () =>
      'Brake in a straight line before turning in. Heavy braking with full steering locks the wheels and makes the car run wide.',
    mobile: 'BRAKE — red pedal next to GAS',
    desktop: '↓ or S',
  },
  {
    title: 'Steering Precision',
    text: () =>
      'Hold LEFT or RIGHT through long sweepers, or tap lightly to make small mid-corner corrections.',
    mobile: '◀ ▶ — left-side steering pedals',
    desktop: '← → or A / D',
  },
  {
    title: 'Thermal Racing Line & Markers',
    text: () =>
      'The racing line reacts to your speed: Green = full throttle, Yellow = near the limit, Red = brake now. Watch the 150 / 100 / 50m boards.',
    mobile: 'Racing Line toggle in ☰ Menu',
    desktop: 'L to toggle line',
  },
  {
    title: 'Curbs, Runoff & Grass',
    text: () =>
      'Clipping the inside curb helps rotation, but riding too much curb or running onto the grass kills grip and top speed.',
    mobile: 'Stay between the white lines',
    desktop: 'Clean track limits = faster laps',
  },
  {
    title: 'Lap & Sector Timing',
    text: (callsign: string) =>
      `Your timed lap begins when crossing Start/Finish. Purple = overall best sector, Green = personal best, Yellow = slower. Have a great session, ${callsign}!`,
    mobile: '↺ Restart button at top-right',
    desktop: 'R to restart flying lap',
  },
];

export function FormulaApex() {
  const gameMeta = GAMES.find((g) => g.id === 'formula-apex') ?? GAMES[0];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimap = useMemo(() => buildMinimapData(), []);

  const [entry, setEntry] = useState<SelectedEntry>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.entry);
      if (raw) {
        const parsed = JSON.parse(raw) as { teamId: string; driverId: string };
        const t = TEAMS.find((x) => x.id === parsed.teamId);
        const d = t?.drivers.find((x) => x.id === parsed.driverId);
        if (t && d) return { team: t, driver: d };
      }
    } catch {
      // ignore
    }
    return { team: TEAMS[0], driver: TEAMS[0].drivers[0] };
  });

  const [options, setOptions] = useState<GameOptions>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.options);
      if (raw) {
        return {
          racingLine: true,
          cameraMode: 'tilt',
          assist: true,
          touchSides: 'normal',
          graphics: 'high',
          ghost: true,
          muted: false,
          radioMuted: false,
          ...(JSON.parse(raw) as Partial<GameOptions>),
        };
      }
    } catch {
      // ignore
    }
    return {
      racingLine: true,
      cameraMode: 'tilt',
      assist: true,
      touchSides: 'normal',
      graphics: 'high',
      ghost: true,
      muted: false,
      radioMuted: false,
    };
  });

  const [gameMode, setGameMode] = useState<'time-trial' | 'quick-race'>('time-trial');
  const [screen, setScreen] = useState<'start' | 'racing' | 'team' | 'tutorial' | 'leaderboard' | 'retired' | 'finished'>('start');
  const [returnScreen, setReturnScreen] = useState<'start' | 'racing'>('start');
  const [menuOpen, setMenuOpen] = useState(false);
  const [retiring, setRetiring] = useState(false);
  const [standings, setStandings] = useState<StandingsRow[]>([]);
  const [tutorialIdx, setTutorialIdx] = useState(0);
  const [nickname, setNickname] = useState(() => {
    try {
      return localStorage.getItem('playbreak-formula-apex-nick') || 'ApexDriver';
    } catch {
      return 'ApexDriver';
    }
  });
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => loadLeaderboard());

  const carRef = useRef(createInitialCarState());
  const timerRef = useRef<LapTimerState>(createInitialTimer(loadSavedRecords()));
  const ghostRef = useRef(new GhostRecorder(loadSavedGhost()));
  const inputRef = useRef<ControlInput>({ left: false, right: false, throttle: false, brake: false });
  const touchStateRef = useRef<ControlInput>({ left: false, right: false, throttle: false, brake: false });
  const optionsRef = useRef(options);
  const entryRef = useRef(entry);
  const pausedRef = useRef(true);
  const audioRef = useRef<RaceAudioEngine | null>(null);
  const radioRef = useRef(new PitRadioManager());
  const [radioMsg, setRadioMsg] = useState<RadioMessage | null>(null);
  const gameModeRef = useRef<'time-trial' | 'quick-race'>('time-trial');
  const aiRacersRef = useRef<AiRacerState[]>([]);
  const countdownTimerRef = useRef(0);
  const countdownLightsRef = useRef(0);
  const countdownBannerRef = useRef('');
  const raceTimeRef = useRef(0);
  const playerTotalDistRef = useRef(0);
  const prevPosRef = useRef(6);

  const [activeTouch, setActiveTouch] = useState<ControlInput>({
    left: false,
    right: false,
    throttle: false,
    brake: false,
  });

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    lapText: 'Warmup',
    lastLap: '-:--.---',
    bestLap: formatLapTime(timerRef.current.bestLap),
    idealLap: formatLapTime(timerRef.current.idealLap),
    sectors: ['S1', 'S2', 'S3'],
    sectorStates: ['none', 'none', 'none'],
    speedKmh: Math.round(carRef.current.v * 3.6),
    gearText: String(carRef.current.gear || 'N'),
    tooFast: false,
    cornerName: getCornerNameAt(carRef.current.s),
    notice: '',
    noticeGood: false,
    carMapPt: worldPointAt(carRef.current.s, 0),
    ghostMapPt: null,
    aiMapPts: [],
    playerPos: 1,
    totalCars: 1,
    raceLap: 1,
    totalLaps: QUICK_RACE_LAPS,
    countdownLights: 0,
    countdownBanner: '',
  }));

  useEffect(() => {
    void preloadRedBullSprites();
    void preloadAllTeamSprites();
  }, []);

  useEffect(() => {
    optionsRef.current = options;
    try {
      localStorage.setItem(STORAGE_KEYS.options, JSON.stringify(options));
    } catch {
      // ignore
    }
    audioRef.current?.setMuted(options.muted);
  }, [options]);

  useEffect(() => {
    entryRef.current = entry;
    try {
      localStorage.setItem(
        STORAGE_KEYS.entry,
        JSON.stringify({ teamId: entry.team.id, driverId: entry.driver.id }),
      );
    } catch {
      // ignore
    }
  }, [entry]);

  useEffect(() => {
    gameModeRef.current = gameMode;
  }, [gameMode]);

  useEffect(() => {
    pausedRef.current = screen !== 'racing' || menuOpen;
  }, [screen, menuOpen]);

  const retiringRef = useRef(false);
  useEffect(() => {
    retiringRef.current = retiring;
  }, [retiring]);

  const retireTimerRef = useRef<number | null>(null);
  const clearRetireTimer = useCallback(() => {
    if (retireTimerRef.current != null) {
      window.clearTimeout(retireTimerRef.current);
      retireTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearRetireTimer, [clearRetireTimer]);

  const computeStandings = useCallback((): StandingsRow[] => {
    const pRow: StandingsRow = {
      id: 'player',
      name: entryRef.current.driver.name,
      teamName: entryRef.current.team.name,
      number: entryRef.current.driver.number,
      color: entryRef.current.team.primary,
      isPlayer: true,
      totalDist: playerTotalDistRef.current,
      finishTime:
        timerRef.current.lapCount >= QUICK_RACE_LAPS ? raceTimeRef.current : null,
    };
    const rows: StandingsRow[] = [
      pRow,
      ...aiRacersRef.current.map((ai) => ({
        id: ai.id,
        name: ai.driverName,
        teamName: ai.team.name,
        number: ai.driverNumber,
        color: ai.team.primary,
        isPlayer: false,
        totalDist: ai.totalDist,
        finishTime: ai.finishTime,
      })),
    ];
    rows.sort((a, b) => {
      if (a.finishTime != null && b.finishTime != null) return a.finishTime - b.finishTime;
      if (a.finishTime != null) return -1;
      if (b.finishTime != null) return 1;
      return b.totalDist - a.totalDist;
    });
    return rows;
  }, []);

  const startSession = useCallback((mode: 'time-trial' | 'quick-race') => {
    clearRetireTimer();
    setRetiring(false);
    setGameMode(mode);
    gameModeRef.current = mode;

    const car = createInitialCarState();
    const t = timerRef.current;
    t.active = false;
    t.elapsed = 0;
    t.sectors = [];
    t.offTrackTime = 0;
    t.lapCount = 0;
    t.lastLap = null;

    if (mode === 'quick-race') {
      car.s = (TRACK_LEN - 50) % TRACK_LEN;
      car.d = -2.8;
      car.v = 0;
      car.psi = 0;
      car.gear = 0;
      car.warmup = false;
      aiRacersRef.current = createAiGrid(entryRef.current);
      countdownTimerRef.current = 3.5;
      countdownLightsRef.current = 1;
      countdownBannerRef.current = 'GRID READY';
      raceTimeRef.current = 0;
      playerTotalDistRef.current = -50;
      prevPosRef.current = 6;
    } else {
      aiRacersRef.current = [];
      countdownTimerRef.current = 0;
      countdownLightsRef.current = 0;
      countdownBannerRef.current = '';
      raceTimeRef.current = 0;
      playerTotalDistRef.current = 0;
    }

    carRef.current = car;
    ghostRef.current.resetCurrent();
    radioRef.current.reset();
    const startMsg = radioRef.current.triggerRaceStart(entryRef.current.driver.name);
    setRadioMsg(startMsg);
    setMenuOpen(false);
    setScreen('racing');
  }, [clearRetireTimer]);

  const restartFlyingLap = useCallback(() => {
    startSession(gameModeRef.current);
  }, [startSession]);

  const handleRetire = useCallback(() => {
    clearRetireTimer();
    setMenuOpen(false);
    setRetiring(true);
    const msg = radioRef.current.triggerRetire(entryRef.current.driver.name);
    setRadioMsg(msg);
    retireTimerRef.current = window.setTimeout(() => {
      setRetiring(false);
      setScreen('retired');
    }, 4600);
  }, [clearRetireTimer]);

  const toggleOption = useCallback(<K extends keyof GameOptions>(key: K, value: GameOptions[K]) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  }, []);

  const cycleCamera = useCallback(() => {
    setOptions((prev) => {
      const order: CameraMode[] = ['tilt', 'look-ahead', 'fixed'];
      const next = order[(order.indexOf(prev.cameraMode) + 1) % order.length];
      return { ...prev, cameraMode: next };
    });
  }, []);

  // Keyboard controls
  useEffect(() => {
    const keyMap: Record<string, keyof ControlInput> = {
      ArrowLeft: 'left',
      ArrowRight: 'right',
      ArrowUp: 'throttle',
      ArrowDown: 'brake',
      a: 'left',
      A: 'left',
      d: 'right',
      D: 'right',
      w: 'throttle',
      W: 'throttle',
      s: 'brake',
      S: 'brake',
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const mapped = keyMap[e.key];
      if (mapped) {
        inputRef.current[mapped] = true;
        if (screen === 'racing') e.preventDefault();
        return;
      }

      if (e.key === 'l' || e.key === 'L') {
        setOptions((p) => ({ ...p, racingLine: !p.racingLine }));
      } else if (e.key === 'm' || e.key === 'M') {
        setOptions((p) => ({ ...p, muted: !p.muted }));
      } else if (e.key === 'c' || e.key === 'C') {
        cycleCamera();
      } else if (e.key === 'r' || e.key === 'R') {
        if (screen === 'racing') restartFlyingLap();
      } else if (e.key === 'h' || e.key === 'H') {
        if (screen === 'racing' || screen === 'start') {
          setReturnScreen(screen);
          setTutorialIdx(0);
          setScreen('tutorial');
        }
      } else if (e.key === 'Escape' && screen === 'racing') {
        setMenuOpen((m) => !m);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const mapped = keyMap[e.key];
      if (mapped) inputRef.current[mapped] = false;
    };

    const onBlur = () => {
      inputRef.current = { left: false, right: false, throttle: false, brake: false };
      touchStateRef.current = { left: false, right: false, throttle: false, brake: false };
      setActiveTouch({ left: false, right: false, throttle: false, brake: false });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [cycleCamera, restartFlyingLap, screen]);

  // Main fixed-timestep simulation + pixel-art render loop
  useEffect(() => {
    const audio = new RaceAudioEngine();
    audio.setMuted(optionsRef.current.muted);
    audioRef.current = audio;

    let rafId = 0;
    let lastTs = performance.now();
    let acc = 0;
    const FIXED_DT = 1 / 120;
    let hudTick = 0;

    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      const frameDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const car = carRef.current;
      const timer = timerRef.current;
      const opts = optionsRef.current;

      if (!pausedRef.current) {
        acc += frameDt;
        const merged: ControlInput = retiringRef.current
          ? { left: false, right: false, throttle: false, brake: car.v > 2 }
          : {
              left: inputRef.current.left || touchStateRef.current.left,
              right: inputRef.current.right || touchStateRef.current.right,
              throttle: inputRef.current.throttle || touchStateRef.current.throttle,
              brake: inputRef.current.brake || touchStateRef.current.brake,
            };

        while (acc >= FIXED_DT) {
          const isQuickRace = gameModeRef.current === 'quick-race';
          const inCountdown = isQuickRace && countdownTimerRef.current > 0;

          if (isQuickRace) {
            if (countdownTimerRef.current > 0) {
              countdownTimerRef.current = Math.max(0, countdownTimerRef.current - FIXED_DT);
              const rem = countdownTimerRef.current;
              if (rem > 2.8) countdownLightsRef.current = 1;
              else if (rem > 2.2) countdownLightsRef.current = 2;
              else if (rem > 1.6) countdownLightsRef.current = 3;
              else if (rem > 1.0) countdownLightsRef.current = 4;
              else if (rem > 0.3) countdownLightsRef.current = 5;
              else countdownLightsRef.current = 0;
              countdownBannerRef.current = rem > 0.3 ? 'STARTING PROCEDURE' : 'LIGHTS OUT!';
              if (rem === 0) {
                countdownBannerRef.current = 'LIGHTS OUT AND AWAY WE GO!';
              }
            } else {
              raceTimeRef.current += FIXED_DT;
              if (raceTimeRef.current > 2.2) countdownBannerRef.current = '';
            }
          }

          const stepInput = inCountdown
            ? { left: false, right: false, throttle: false, brake: true }
            : merged;

          const prevPlayerS = car.s;
          const ev = stepPhysics(car, stepInput, opts, timer, ghostRef.current, FIXED_DT);

          if (isQuickRace && !inCountdown) {
            let ds = car.s - prevPlayerS;
            if (ds < -TRACK_LEN / 2) ds += TRACK_LEN;
            if (ds > TRACK_LEN / 2) ds -= TRACK_LEN;
            playerTotalDistRef.current += ds;

            stepAiRacers(
              aiRacersRef.current,
              car,
              playerTotalDistRef.current,
              raceTimeRef.current,
              QUICK_RACE_LAPS,
              FIXED_DT,
            );
            resolvePlayerAiCollisions(car, aiRacersRef.current);

            const ranked = computeStandings();
            const pos = ranked.findIndex((r) => r.isPlayer) + 1;
            if (pos < prevPosRef.current && raceTimeRef.current > 3) {
              radioRef.current.triggerQuickCall(
                `pos-${pos}`,
                `Clean overtake! Up to P${pos}.`,
                'Copy, pushing forward.',
                'positive',
                entryRef.current.driver.name,
              );
            }
            prevPosRef.current = pos;

            if (ev.lapCompleted != null && timer.lapCount === QUICK_RACE_LAPS - 1) {
              radioRef.current.triggerQuickCall(
                'final-lap',
                'Final lap! Give it everything.',
                'Copy!',
                'positive',
                entryRef.current.driver.name,
              );
            }

            if (ev.lapCompleted != null && timer.lapCount >= QUICK_RACE_LAPS) {
              setStandings(ranked);
              radioRef.current.triggerQuickCall(
                'finish',
                `Checkered flag! P${pos} finish!`,
                'Great race, everyone!',
                'positive',
                entryRef.current.driver.name,
              );
              setScreen('finished');
            }
          }

          let isPurpleSector = false;
          if (ev.hitWall) audio.playWallHit();
          if (ev.sectorCompleted != null) {
            const idx = ev.sectorCompleted;
            const sec = timer.sectors[idx];
            const isBest = timer.bestSectors[idx] === sec;
            isPurpleSector = timer.overallBestSectors[idx] === sec;
            audio.playSectorChime(isBest);
            saveRecords(timer);
          }
          if (ev.lapCompleted != null) {
            audio.playLapChime(ev.newBestLap);
            saveRecords(timer);
            if (ev.newBestLap) {
              saveGhost(ghostRef.current.bestGhost);
            }
            const newEntry: LeaderboardEntry = {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              nickname: nickname.trim() || 'ApexDriver',
              teamId: entryRef.current.team.id,
              teamName: entryRef.current.team.name,
              driverName: entryRef.current.driver.name,
              driverNumber: entryRef.current.driver.number,
              helmetPrimary: entryRef.current.driver.helmetPrimary,
              helmetSecondary: entryRef.current.driver.helmetSecondary,
              lapTime: ev.lapCompleted,
              assist: opts.assist,
              date: new Date().toISOString().slice(0, 10),
            };
            setLeaderboard(addLeaderboardEntry(newEntry));
          }
          const nextRadio = radioRef.current.update(
            FIXED_DT,
            car,
            ev,
            entryRef.current.driver.name,
            isPurpleSector,
          );
          if (hudTick % 6 === 0) {
            setRadioMsg(opts.radioMuted ? null : nextRadio);
          }
          acc -= FIXED_DT;
        }
      }

      audio.update(pausedRef.current, car.rpm, car.throttle, car.slip, car.rumble, car.locked, car.v);

      const canvas = canvasRef.current;
      const ghostSample = timer.active ? ghostRef.current.sampleAt(timer.elapsed) : null;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const rect = canvas.getBoundingClientRect();
          const isPortrait = rect.height > rect.width;
          const targetW = isPortrait ? 360 : 640;
          const targetH = Math.max(240, Math.round(targetW * (rect.height / Math.max(1, rect.width))));
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }
          renderFrame(
            ctx,
            targetW,
            targetH,
            car,
            opts,
            entryRef.current,
            ghostSample,
            frameDt,
            gameModeRef.current === 'quick-race' ? aiRacersRef.current : undefined,
            countdownLightsRef.current,
          );
        }
      }

      hudTick++;
      if (hudTick % 3 === 0) {
        const segIdx = Math.floor(car.s / DS) % N;
        const thermalHere = getThermalLevel(segIdx, car.v);
        const sLabels: [string, string, string] = ['S1', 'S2', 'S3'];
        const sStates: [
          'none' | 'purple' | 'green' | 'yellow',
          'none' | 'purple' | 'green' | 'yellow',
          'none' | 'purple' | 'green' | 'yellow',
        ] = ['none', 'none', 'none'];

        for (let q = 0; q < 3; q++) {
          const val = timer.sectors[q];
          if (val != null) {
            sLabels[q] = `S${q + 1} ${val.toFixed(1)}`;
            if (timer.overallBestSectors[q] != null && val <= timer.overallBestSectors[q]! + 1e-4) {
              sStates[q] = 'purple';
            } else if (timer.bestSectors[q] != null && val <= timer.bestSectors[q]! + 1e-4) {
              sStates[q] = 'green';
            } else {
              sStates[q] = 'yellow';
            }
          }
        }

        const isQuickRace = gameModeRef.current === 'quick-race';
        const ranked = isQuickRace ? computeStandings() : [];
        const pPos = isQuickRace ? ranked.findIndex((r) => r.isPlayer) + 1 : 1;

        setHud({
          lapText: isQuickRace
            ? formatLapTime(raceTimeRef.current)
            : car.warmup
              ? 'Warmup'
              : formatLapTime(timer.elapsed),
          lastLap: formatLapTime(timer.lastLap),
          bestLap: formatLapTime(timer.bestLap),
          idealLap: formatLapTime(timer.idealLap),
          sectors: sLabels,
          sectorStates: sStates,
          speedKmh: Math.round(car.v * 3.6),
          gearText: car.gear === 0 ? 'N' : String(car.gear),
          tooFast: thermalHere === 2 && Math.abs(TRACK.curva[segIdx]) > 0.004,
          cornerName: getCornerNameAt(car.s),
          notice: car.notice,
          noticeGood: car.noticeGood,
          carMapPt: worldPointAt(car.s, 0),
          ghostMapPt: ghostSample ? worldPointAt(ghostSample.s, 0) : null,
          aiMapPts: isQuickRace
            ? aiRacersRef.current.map((ai) => ({ ...worldPointAt(ai.s, 0), color: ai.team.primary }))
            : [],
          playerPos: pPos,
          totalCars: isQuickRace ? 6 : 1,
          raceLap: Math.min(QUICK_RACE_LAPS, timer.lapCount + 1),
          totalLaps: QUICK_RACE_LAPS,
          countdownLights: countdownLightsRef.current,
          countdownBanner: countdownBannerRef.current,
        });
      }
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      audio.dispose();
      audioRef.current = null;
    };
  }, [computeStandings, nickname]);

  const setTouchControl = (key: keyof ControlInput, pressed: boolean) => {
    touchStateRef.current[key] = pressed;
    setActiveTouch({ ...touchStateRef.current });
  };

  // Minimap SVG path
  const minimapPath = useMemo(() => {
    const pad = 8;
    const size = 84;
    const spanX = Math.max(1, minimap.maxX - minimap.minX);
    const spanY = Math.max(1, minimap.maxY - minimap.minY);
    const scale = (size - pad * 2) / Math.max(spanX, spanY);
    const toSvg = (x: number, y: number) => ({
      sx: pad + (x - minimap.minX) * scale,
      sy: pad + (minimap.maxY - y) * scale,
    });
    const d = minimap.points
      .filter((_, idx) => idx % 4 === 0)
      .map((p, idx) => {
        const { sx, sy } = toSvg(p.x, p.y);
        return `${idx === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`;
      })
      .join(' ');
    return { d: `${d} Z`, toSvg };
  }, [minimap]);

  const carSvg = minimapPath.toSvg(hud.carMapPt.x, hud.carMapPt.y);
  const ghostSvg = hud.ghostMapPt ? minimapPath.toSvg(hud.ghostMapPt.x, hud.ghostMapPt.y) : null;
  const startSvg = minimapPath.toSvg(minimap.points[0].x, minimap.points[0].y);

  const steerButtons = (
    <div className="flex gap-2">
      <button
        type="button"
        aria-label="Steer Left"
        onPointerDown={(e) => {
          e.preventDefault();
          setTouchControl('left', true);
        }}
        onPointerUp={() => setTouchControl('left', false)}
        onPointerCancel={() => setTouchControl('left', false)}
        onPointerLeave={() => setTouchControl('left', false)}
        className={`h-14 w-16 rounded-xl border-2 text-2xl font-bold select-none touch-none transition ${
          activeTouch.left
            ? 'border-white bg-white/35 text-white'
            : 'border-white/30 bg-slate-900/75 text-white/90'
        }`}
      >
        ◀
      </button>
      <button
        type="button"
        aria-label="Steer Right"
        onPointerDown={(e) => {
          e.preventDefault();
          setTouchControl('right', true);
        }}
        onPointerUp={() => setTouchControl('right', false)}
        onPointerCancel={() => setTouchControl('right', false)}
        onPointerLeave={() => setTouchControl('right', false)}
        className={`h-14 w-16 rounded-xl border-2 text-2xl font-bold select-none touch-none transition ${
          activeTouch.right
            ? 'border-white bg-white/35 text-white'
            : 'border-white/30 bg-slate-900/75 text-white/90'
        }`}
      >
        ▶
      </button>
    </div>
  );

  const pedalButtons = (
    <div className="flex gap-2">
      <button
        type="button"
        aria-label="Brake"
        onPointerDown={(e) => {
          e.preventDefault();
          setTouchControl('brake', true);
        }}
        onPointerUp={() => setTouchControl('brake', false)}
        onPointerCancel={() => setTouchControl('brake', false)}
        onPointerLeave={() => setTouchControl('brake', false)}
        className={`h-14 w-20 rounded-xl border-2 text-xs font-extrabold tracking-wide select-none touch-none transition ${
          activeTouch.brake
            ? 'border-white bg-red-500/80 text-white'
            : 'border-red-400/50 bg-red-950/75 text-red-100'
        }`}
      >
        BRAKE
      </button>
      <button
        type="button"
        aria-label="Accelerate"
        onPointerDown={(e) => {
          e.preventDefault();
          setTouchControl('throttle', true);
        }}
        onPointerUp={() => setTouchControl('throttle', false)}
        onPointerCancel={() => setTouchControl('throttle', false)}
        onPointerLeave={() => setTouchControl('throttle', false)}
        className={`h-14 w-24 rounded-xl border-2 text-xs font-extrabold tracking-wide select-none touch-none transition ${
          activeTouch.throttle
            ? 'border-white bg-emerald-500/80 text-white'
            : 'border-emerald-400/50 bg-emerald-950/75 text-emerald-100'
        }`}
      >
        GAS
      </button>
    </div>
  );

  return (
    <GameLayout
      game={gameMeta}
      onRestart={restartFlyingLap}
    >
      <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-2 select-none">
        {/* Main Game Viewport */}
        <div
          className="relative w-full overflow-hidden rounded-xl border border-slate-700/70 bg-[#101418] shadow-2xl"
          style={{ height: 'min(74vh, 660px)', minHeight: '380px' }}
        >
          <canvas
            ref={canvasRef}
            onPointerDown={() => {
              if (menuOpen) setMenuOpen(false);
            }}
            className="h-full w-full block"
            style={{ imageRendering: 'pixelated' }}
          />

          {/* Top-Left Compact Telemetry Card */}
          <div
            className="pointer-events-none absolute top-2 left-2 z-10 min-w-[144px] rounded-lg bg-[#0a0e14]/78 px-2 py-1.5 font-mono text-[11px] text-slate-100 backdrop-blur-xs"
            style={{ borderLeft: `4px solid ${entry.team.primary}` }}
          >
            <div className="mb-0.5 flex items-center gap-1.5 text-[10px] font-bold">
              {entry.team.emblemUrl ? (
                <img
                  src={entry.team.emblemUrl}
                  alt={entry.team.name}
                  className="h-3.5 w-auto object-contain"
                  style={{ imageRendering: 'pixelated' }}
                />
              ) : (
                <HelmetBadge primary={entry.driver.helmetPrimary} secondary={entry.driver.helmetSecondary} size={14} />
              )}
              <span>#{entry.driver.number} {entry.driver.name}</span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <div className="text-base font-extrabold tracking-tight text-white">{hud.lapText}</div>
              {gameMode === 'quick-race' && (
                <div className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                  P{hud.playerPos}/{hud.totalCars} · L{hud.raceLap}/{hud.totalLaps}
                </div>
              )}
            </div>
            <div className="mt-0.5 flex justify-between gap-2 text-[10px] text-slate-300">
              <span>Last</span>
              <span className="font-semibold text-white">{hud.lastLap}</span>
            </div>
            <div className="flex justify-between gap-2 text-[10px] text-slate-300">
              <span>Best</span>
              <span className="font-semibold text-emerald-400">{hud.bestLap}</span>
            </div>
            <div className="flex justify-between gap-2 text-[10px] text-slate-300">
              <span>Ideal</span>
              <span className="font-semibold text-purple-300">{hud.idealLap}</span>
            </div>
            <div className="mt-1 flex gap-1 text-[9px] font-bold">
              {hud.sectors.map((label, idx) => {
                const st = hud.sectorStates[idx];
                const cls =
                  st === 'purple'
                    ? 'bg-purple-600 text-white'
                    : st === 'green'
                      ? 'bg-emerald-400 text-slate-950'
                      : st === 'yellow'
                        ? 'bg-amber-300 text-slate-950'
                        : 'bg-white/10 text-slate-300';
                return (
                  <span key={idx} className={`rounded px-1 py-0.5 ${cls}`}>
                    {label}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Top-Center Corner Name & Contextual Notice */}
          <div className="pointer-events-none absolute top-[136px] left-1/2 z-10 -translate-x-1/2 text-center font-mono sm:top-2">
            {hud.cornerName && (
              <div className="rounded bg-black/55 px-2.5 py-0.5 text-xs font-bold text-white shadow">
                {hud.cornerName}
              </div>
            )}
            {hud.notice && (
              <div
                className={`mt-2 rounded px-2.5 py-1 text-xs font-extrabold shadow ${
                  hud.noticeGood ? 'bg-emerald-950/85 text-emerald-300' : 'bg-red-950/85 text-amber-300'
                }`}
              >
                {hud.notice}
              </div>
            )}
          </div>

          {/* Quick Race 5-Light Countdown Banner */}
          {screen === 'racing' && gameMode === 'quick-race' && hud.countdownBanner && (
            <div className="pointer-events-none absolute top-[134px] left-1/2 z-20 -translate-x-1/2 rounded-xl border border-slate-700 bg-[#0a0e14]/90 px-3 py-1.5 text-center font-mono shadow-xl sm:top-14">
              <div className="mb-1 flex justify-center gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <span
                    key={n}
                    className={`h-3.5 w-3.5 rounded-full border border-slate-600 ${
                      hud.countdownLights >= n ? 'bg-red-500 shadow-[0_0_8px_#ef4444]' : 'bg-slate-800'
                    }`}
                  />
                ))}
              </div>
              <div className="text-xs font-extrabold tracking-wider text-amber-300">
                {hud.countdownBanner}
              </div>
            </div>
          )}

          {/* Top-Right Compact Minimap, Menu & Restart */}
          <div className="absolute top-2 right-2 z-20 flex flex-col items-end gap-1 font-mono">
            <div className="rounded-lg bg-[#0a0e14]/78 p-1">
              <svg width="72" height="72" viewBox="0 0 84 84">
                <path d={minimapPath.d} fill="none" stroke="#64748b" strokeWidth="3" />
                <circle cx={startSvg.sx} cy={startSvg.sy} r="2.5" fill="#ffffff" />
                {ghostSvg && <circle cx={ghostSvg.sx} cy={ghostSvg.sy} r="3" fill="#60a5fa" opacity="0.8" />}
                {hud.aiMapPts.map((pt, i) => {
                  const sPt = minimapPath.toSvg(pt.x, pt.y);
                  return <circle key={i} cx={sPt.sx} cy={sPt.sy} r="2.6" fill={pt.color} stroke="#0f172a" strokeWidth="0.6" />;
                })}
                <circle cx={carSvg.sx} cy={carSvg.sy} r="3.6" fill={entry.team.primary} stroke="#ffffff" strokeWidth="1" />
              </svg>
            </div>

            <button
              type="button"
              onClick={() => setMenuOpen((m) => !m)}
              className={`w-[78px] rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                menuOpen ? 'bg-red-600 text-white' : 'bg-[#0a0e14]/85 text-slate-100 hover:bg-slate-800'
              }`}
            >
              {menuOpen ? '✕ Close' : '☰ Menu'}
            </button>

            <button
              type="button"
              onClick={restartFlyingLap}
              className="w-[78px] rounded-lg bg-amber-400 px-2 py-1.5 text-[11px] font-extrabold text-slate-950 shadow hover:bg-amber-300 active:translate-y-0.5"
            >
              ↺ Restart
            </button>

            {menuOpen && (
              <div className="mt-1 grid max-h-[300px] w-48 grid-cols-1 gap-1 overflow-y-auto rounded-xl border border-slate-700 bg-[#0f141c]/95 p-1.5 text-left text-[11px] shadow-2xl sm:max-h-none sm:w-64 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setReturnScreen('racing');
                    setScreen('leaderboard');
                  }}
                  className="rounded bg-slate-800 px-2.5 py-1.5 font-semibold text-white hover:bg-slate-700"
                >
                  Leaderboard
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setReturnScreen('racing');
                    setTutorialIdx(0);
                    setScreen('tutorial');
                  }}
                  className="rounded bg-slate-800 px-2.5 py-1.5 font-semibold text-white hover:bg-slate-700"
                >
                  How to Play (H)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setReturnScreen('racing');
                    setScreen('team');
                  }}
                  className="rounded bg-slate-800 px-2.5 py-1.5 font-semibold text-white hover:bg-slate-700"
                >
                  Team / Driver
                </button>
                <button
                  type="button"
                  onClick={() => toggleOption('racingLine', !options.racingLine)}
                  className={`rounded px-2.5 py-1.5 font-semibold ${
                    options.racingLine ? 'bg-slate-800 text-emerald-300' : 'bg-slate-800/60 text-slate-400 line-through'
                  }`}
                >
                  Racing Line (L)
                </button>
                <button
                  type="button"
                  onClick={cycleCamera}
                  className="rounded bg-slate-800 px-2.5 py-1.5 font-semibold text-white hover:bg-slate-700"
                >
                  Camera (C): {options.cameraMode === 'tilt' ? 'Tilt' : options.cameraMode === 'look-ahead' ? 'Look Ahead' : 'Fixed'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleOption('assist', !options.assist)}
                  className="rounded bg-slate-800 px-2.5 py-1.5 font-semibold text-white hover:bg-slate-700"
                >
                  Turn Assist: {options.assist ? 'On' : 'Off (+2%)'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleOption('touchSides', options.touchSides === 'normal' ? 'swapped' : 'normal')}
                  className="rounded bg-slate-800 px-2.5 py-1.5 font-semibold text-white hover:bg-slate-700"
                >
                  Touch Sides: {options.touchSides === 'normal' ? 'Normal' : 'Swapped'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleOption('graphics', options.graphics === 'high' ? 'low' : 'high')}
                  className="rounded bg-slate-800 px-2.5 py-1.5 font-semibold text-white hover:bg-slate-700"
                >
                  Graphics: {options.graphics === 'high' ? 'High' : 'Low'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleOption('ghost', !options.ghost)}
                  className={`rounded px-2.5 py-1.5 font-semibold ${
                    options.ghost ? 'bg-slate-800 text-sky-300' : 'bg-slate-800/60 text-slate-400 line-through'
                  }`}
                >
                  Ghost Car
                </button>
                <button
                  type="button"
                  onClick={() => toggleOption('muted', !options.muted)}
                  className={`rounded px-2.5 py-1.5 font-semibold ${
                    !options.muted ? 'bg-slate-800 text-white' : 'bg-slate-800/60 text-slate-400 line-through'
                  }`}
                >
                  Engine Audio (M)
                </button>
                <button
                  type="button"
                  onClick={() => toggleOption('radioMuted', !options.radioMuted)}
                  className={`rounded px-2.5 py-1.5 font-semibold ${
                    !options.radioMuted ? 'bg-slate-800 text-emerald-300' : 'bg-slate-800/60 text-slate-400 line-through'
                  }`}
                >
                  Pit Radio: {options.radioMuted ? 'Muted' : 'On'}
                </button>
                <button
                  type="button"
                  onClick={handleRetire}
                  className="rounded bg-red-900/80 px-2.5 py-1.5 font-extrabold text-red-100 hover:bg-red-700"
                >
                  Retire Car
                </button>
              </div>
            )}
          </div>

          {/* Pit Wall & Driver Radio Panel (never covers road/car) */}
          {screen === 'racing' && (!options.radioMuted || retiring) && radioMsg && (
            <div
              className="pointer-events-none absolute top-[170px] left-2 z-10 max-w-[235px] rounded-lg bg-[#0a0e14]/88 px-2.5 py-1.5 font-mono text-[10px] text-slate-100 shadow-lg sm:top-auto sm:bottom-2 sm:max-w-[270px]"
              style={{
                borderLeft: `3px solid ${
                  radioMsg.speaker === 'engineer'
                    ? '#22d3ee'
                    : entry.team.primary
                }`,
              }}
            >
              <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider">
                <span
                  className={`h-1.5 w-1.5 animate-pulse rounded-full ${
                    radioMsg.priority === 'warning'
                      ? 'bg-amber-400'
                      : radioMsg.priority === 'positive'
                        ? 'bg-emerald-400'
                        : 'bg-cyan-400'
                  }`}
                />
                <span className={radioMsg.speaker === 'engineer' ? 'text-cyan-300' : 'text-amber-300'}>
                  {radioMsg.speakerLabel}
                </span>
              </div>
              <div className="mt-0.5 leading-snug text-slate-100">{radioMsg.text}</div>
            </div>
          )}

          {/* Bottom-Center Speedometer & Gear */}
          <div
            className={`pointer-events-none absolute bottom-2 left-1/2 z-10 -translate-x-1/2 rounded-lg px-3 py-1 font-mono text-center transition ${
              hud.tooFast ? 'bg-red-700/90 text-white' : 'bg-[#0a0e14]/80 text-white'
            }`}
          >
            <span className="text-2xl font-extrabold">{hud.speedKmh}</span>{' '}
            <small className="text-[11px] opacity-80">km/h</small> ·{' '}
            <small className="text-[11px] opacity-80">gear</small>{' '}
            <span className="text-lg font-extrabold text-amber-300">{hud.gearText}</span>
          </div>

          {/* Retired Session Summary Overlay */}
          {screen === 'retired' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#06090d]/85 p-4 font-mono">
              <div
                className="w-full max-w-sm rounded-2xl bg-[#141b24] p-5 text-slate-100 shadow-2xl"
                style={{ borderTop: `5px solid ${entry.team.primary}` }}
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  Pit Box · Session Retired
                </div>
                <h2 className="mt-1 text-lg font-extrabold text-white">
                  #{entry.driver.number} {entry.driver.name}
                </h2>
                <p className="text-xs text-slate-400">{entry.team.name} · Interlagos</p>

                <div className="mt-3 space-y-1.5 rounded-xl bg-slate-900/80 p-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Laps Completed</span>
                    <span className="font-bold text-white">{timerRef.current.lapCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Best Lap</span>
                    <span className="font-bold text-emerald-400">{hud.bestLap}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Last Lap</span>
                    <span className="font-bold text-white">{hud.lastLap}</span>
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={restartFlyingLap}
                    className="w-full rounded-xl bg-red-600 py-2.5 text-xs font-extrabold text-white hover:bg-red-500"
                  >
                    Rejoin Track
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen('start')}
                    className="w-full rounded-xl bg-slate-800 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
                  >
                    Back to Main Menu
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Start Overlay */}
          {screen === 'start' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#06090d]/85 p-3">
              <div className="max-h-full w-full max-w-md overflow-y-auto rounded-2xl border border-slate-700 bg-[#141b24] p-4 font-mono text-slate-100 shadow-2xl sm:p-5">
                <h2 className="text-xl font-extrabold text-white">Formula Apex</h2>
                <p className="mt-0.5 text-xs text-slate-400">Interlagos Time Trial · 4.309 km · 13 Corners</p>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
                  <li>• Brake in a straight line at the 150 / 100 / 50m boards before turning in.</li>
                  <li>• Clip inside curbs for rotation, but stay off the grass to keep speed.</li>
                  <li>
                    • Thermal Racing Line:{' '}
                    <span className="font-bold text-emerald-400">Green = Throttle</span>,{' '}
                    <span className="font-bold text-amber-300">Yellow = Limit</span>,{' '}
                    <span className="font-bold text-red-400">Red = Brake</span>.
                  </li>
                </ul>
                <p className="mt-3 rounded-lg bg-slate-900/70 p-2 text-[11px] text-slate-300">
                  <b>Desktop:</b> Arrow Keys or WASD · <b>L</b> Line · <b>C</b> Camera · <b>M</b> Sound · <b>R</b> Restart
                </p>

                <div className="mt-3 rounded-xl bg-slate-900/80 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {entry.driver.portraitUrl ? (
                        <img
                          src={entry.driver.portraitUrl}
                          alt={entry.driver.name}
                          className="h-12 w-10 object-contain"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      ) : (
                        <HelmetBadge primary={entry.driver.helmetPrimary} secondary={entry.driver.helmetSecondary} size={26} />
                      )}
                      <div>
                        <div className="flex items-center gap-1.5 font-bold text-white">
                          {entry.team.emblemUrl && (
                            <img
                              src={entry.team.emblemUrl}
                              alt={entry.team.name}
                              className="h-4 w-auto object-contain"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          )}
                          <span>#{entry.driver.number} {entry.driver.name}</span>
                        </div>
                        <div className="text-[11px] text-slate-400">{entry.team.name}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setReturnScreen('start');
                        setScreen('team');
                      }}
                      className="rounded bg-slate-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-600"
                    >
                      Change
                    </button>
                  </div>
                  {entry.team.sideCarUrl && (
                    <div className="mt-2 flex justify-center border-t border-slate-800 pt-2">
                      <img
                        src={entry.team.sideCarUrl}
                        alt={`${entry.team.name} car`}
                        className="h-14 w-auto object-contain"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    </div>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => startSession('time-trial')}
                    className="w-full rounded-xl bg-red-600 py-3 text-sm font-extrabold text-white shadow hover:bg-red-500"
                  >
                    Time Trial
                  </button>
                  <button
                    type="button"
                    onClick={() => startSession('quick-race')}
                    className="w-full rounded-xl bg-amber-400 py-3 text-sm font-extrabold text-slate-950 shadow hover:bg-amber-300"
                  >
                    Quick Race (6 Cars)
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReturnScreen('start');
                      setTutorialIdx(0);
                      setScreen('tutorial');
                    }}
                    className="rounded-lg bg-slate-800 py-2 text-xs font-bold text-white hover:bg-slate-700"
                  >
                    How to Play
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReturnScreen('start');
                      setScreen('leaderboard');
                    }}
                    className="rounded-lg bg-slate-800 py-2 text-xs font-bold text-white hover:bg-slate-700"
                  >
                    Leaderboard
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Team & Driver Selection Overlay */}
          {screen === 'team' && (
            <div className="absolute inset-0 z-30 overflow-y-auto bg-[#0c1016]/95 p-4 font-mono">
              <div className="mx-auto max-w-4xl">
                <div className="mb-3 flex items-center justify-between border-b border-slate-700 pb-2">
                  <div>
                    <h2 className="text-lg font-extrabold text-white">Select Team & Driver</h2>
                    <p className="text-xs text-slate-400">Original Bored Have Fun Formula Apex Grid</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScreen(returnScreen)}
                    className="rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-600"
                  >
                    Done
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {TEAMS.map((team) => (
                    <div
                      key={team.id}
                      className="rounded-xl bg-[#161d27] p-3"
                      style={{ borderTop: `4px solid ${team.primary}` }}
                    >
                      <div className="mb-2">
                        <div className="text-[10px] font-bold tracking-widest text-slate-400">{team.shortName}</div>
                        <div className="text-sm font-extrabold text-white">{team.name}</div>
                      </div>
                      <div className="mt-2 space-y-1.5">
                        {team.drivers.map((drv) => {
                          const selected = entry.driver.id === drv.id;
                          return (
                            <button
                              key={drv.id}
                              type="button"
                              onClick={() => setEntry({ team, driver: drv })}
                              className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition ${
                                selected
                                  ? 'bg-slate-700 ring-2 ring-white text-white'
                                  : 'bg-[#0f141c] text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              {drv.portraitUrl ? (
                                <img
                                  src={drv.portraitUrl}
                                  alt={drv.name}
                                  className="h-8 w-6 shrink-0 object-contain"
                                  style={{ imageRendering: 'pixelated' }}
                                />
                              ) : (
                                <HelmetBadge primary={drv.helmetPrimary} secondary={drv.helmetSecondary} size={20} />
                              )}
                              <span className="font-extrabold text-amber-300">#{drv.number}</span>
                              <span className="truncate font-semibold">{drv.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Pit Radio Tutorial Overlay */}
          {screen === 'tutorial' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#06090d]/90 p-4 font-mono">
              <div
                className="w-full max-w-xl rounded-2xl bg-[#161d27] p-5 shadow-2xl"
                style={{ borderTop: `6px solid ${entry.team.primary}` }}
              >
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <div className="flex items-center gap-2 font-bold uppercase tracking-wider">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" />
                    Pit Radio · #{entry.driver.number} {entry.driver.name}
                  </div>
                  {entry.driver.portraitUrl ? (
                    <img
                      src={entry.driver.portraitUrl}
                      alt={entry.driver.name}
                      className="h-14 w-11 object-contain"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  ) : (
                    <HelmetBadge primary={entry.driver.helmetPrimary} secondary={entry.driver.helmetSecondary} size={26} />
                  )}
                </div>

                <h3 className="mt-2 text-base font-extrabold text-white">
                  {TUTORIAL_SLIDES[tutorialIdx].title}
                </h3>
                <p className="mt-2 rounded-xl bg-slate-100 p-3 text-sm font-semibold text-slate-900">
                  {TUTORIAL_SLIDES[tutorialIdx].text(entry.driver.callsign)}
                </p>

                <div className="mt-3 space-y-1 text-xs text-slate-300">
                  <div>
                    <span className="text-slate-400">Desktop: </span>
                    <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-bold text-white">
                      {TUTORIAL_SLIDES[tutorialIdx].desktop}
                    </kbd>
                  </div>
                  <div>
                    <span className="text-slate-400">Mobile: </span>
                    <span className="font-semibold text-white">{TUTORIAL_SLIDES[tutorialIdx].mobile}</span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setScreen(returnScreen)}
                    className="text-xs font-bold text-slate-400 hover:text-white"
                  >
                    Skip
                  </button>
                  <div className="flex gap-2">
                    {tutorialIdx > 0 && (
                      <button
                        type="button"
                        onClick={() => setTutorialIdx((i) => i - 1)}
                        className="rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-600"
                      >
                        Back
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (tutorialIdx === TUTORIAL_SLIDES.length - 1) {
                          setScreen(returnScreen);
                        } else {
                          setTutorialIdx((i) => i + 1);
                        }
                      }}
                      className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-extrabold text-white hover:bg-red-500"
                    >
                      {tutorialIdx === TUTORIAL_SLIDES.length - 1 ? "Let's Go!" : 'Next'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Quick Race Finish Standings Overlay */}
          {screen === 'finished' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#06090d]/90 p-4 font-mono">
              <div
                className="w-full max-w-lg rounded-2xl bg-[#161d27] p-5 text-slate-100 shadow-2xl"
                style={{ borderTop: `6px solid ${entry.team.primary}` }}
              >
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Checkered Flag · Interlagos ({QUICK_RACE_LAPS} Laps)
                </div>
                <h2 className="mt-1 text-xl font-extrabold text-white">Race Standings</h2>
                <ol className="mt-3 space-y-1.5 text-xs">
                  {standings.map((row, idx) => (
                    <li
                      key={row.id}
                      className={`flex items-center gap-2 rounded-lg px-3 py-2 ${
                        row.isPlayer ? 'bg-emerald-950/70 ring-1 ring-emerald-400 text-white' : 'bg-slate-900/75 text-slate-200'
                      }`}
                    >
                      <span className="w-7 font-extrabold text-amber-300">P{idx + 1}</span>
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: row.color }} />
                      <span className="font-bold">#{row.number} {row.name}</span>
                      <span className="flex-1 truncate text-[10px] text-slate-400">{row.teamName}</span>
                      <span className="font-bold text-emerald-300">
                        {row.finishTime != null ? formatLapTime(row.finishTime) : 'Racing'}
                      </span>
                    </li>
                  ))}
                </ol>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setScreen('start')}
                    className="rounded-lg bg-slate-700 py-2.5 text-xs font-bold text-white hover:bg-slate-600"
                  >
                    Main Menu
                  </button>
                  <button
                    type="button"
                    onClick={() => startSession('quick-race')}
                    className="rounded-lg bg-amber-400 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
                  >
                    Race Again
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Local Leaderboard Overlay */}
          {screen === 'leaderboard' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#06090d]/90 p-4 font-mono">
              <div
                className="flex max-h-full w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-2xl bg-[#161d27] p-5 shadow-2xl"
                style={{ borderTop: `6px solid ${entry.team.primary}` }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-extrabold text-white">Local Lap Records</h2>
                    <p className="text-[11px] text-slate-400">Saved locally on this browser · Interlagos</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScreen(returnScreen)}
                    className="rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-600"
                  >
                    Close
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-300" htmlFor="apex-nick">
                    Driver Tag:
                  </label>
                  <input
                    id="apex-nick"
                    type="text"
                    maxLength={18}
                    value={nickname}
                    onChange={(e) => {
                      setNickname(e.target.value);
                      try {
                        localStorage.setItem('playbreak-formula-apex-nick', e.target.value);
                      } catch {
                        // ignore
                      }
                    }}
                    className="flex-1 rounded-lg border border-slate-600 bg-[#0d1219] px-2.5 py-1 text-xs text-white"
                  />
                </div>

                {leaderboard.length === 0 ? (
                  <p className="rounded-lg bg-slate-900/70 p-4 text-center text-xs text-slate-400">
                    Complete a timed lap to record your first official Interlagos benchmark!
                  </p>
                ) : (
                  <ol className="space-y-1 text-xs">
                    {leaderboard.slice(0, 12).map((row, idx) => (
                      <li
                        key={row.id}
                        className="flex items-center gap-2 rounded-lg bg-slate-900/70 px-2.5 py-1.5 text-slate-100"
                      >
                        <span className="w-6 text-right font-bold text-amber-300">{idx + 1}.</span>
                        <HelmetBadge primary={row.helmetPrimary} secondary={row.helmetSecondary} size={18} />
                        <span className="flex-1 truncate font-semibold">
                          {row.nickname} <span className="text-slate-400">({row.teamName})</span>
                        </span>
                        <span className="text-[10px] text-slate-400">{row.assist ? 'Assist' : 'Pro'}</span>
                        <span className="font-extrabold text-emerald-400">{formatLapTime(row.lapTime)}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Dedicated Mobile / Touch Controls Bar (below canvas so it never covers the car) */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#101418] px-3 py-2 sm:hidden">
          {options.touchSides === 'normal' ? (
            <>
              {steerButtons}
              {pedalButtons}
            </>
          ) : (
            <>
              {pedalButtons}
              {steerButtons}
            </>
          )}
        </div>
      </div>
    </GameLayout>
  );
}

export default FormulaApex;
