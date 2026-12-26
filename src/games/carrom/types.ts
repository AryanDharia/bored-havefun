export type CarromMode = 'ai' | 'local2p' | 'practice';
export type CarromDifficulty = 'easy' | 'medium' | 'hard';
export type CoinKind = 'white' | 'black' | 'queen' | 'striker';
export type PlayerTurn = 'p1' | 'p2';
export type QueenStatus =
  | 'on_board'
  | 'pending_p1'
  | 'pending_p2'
  | 'covered_p1'
  | 'covered_p2';

export type CarromPhase =
  | 'menu'
  | 'aiming'
  | 'moving'
  | 'ai_thinking'
  | 'gameover';

export interface CarromBody {
  id: string;
  kind: CoinKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  pocketed: boolean;
}

export interface PocketEffect {
  x: number;
  y: number;
  color: string;
  life: number;
}

export interface TurnSummary {
  pocketedWhite: number;
  pocketedBlack: number;
  pocketedQueen: boolean;
  strikerPocketed: boolean;
}

export interface CarromState {
  mode: CarromMode;
  difficulty: CarromDifficulty;
  phase: CarromPhase;
  turn: PlayerTurn;
  queenStatus: QueenStatus;
  coins: CarromBody[];
  striker: CarromBody;
  strikerX: number;
  shotsTaken: number;
  p1Score: number;
  p2Score: number;
  p1ReturnedCoins: number;
  p2ReturnedCoins: number;
  turnSummary: TurnSummary;
  statusMessage: string;
  winner: PlayerTurn | 'practice_clear' | null;
  effects: PocketEffect[];
}
