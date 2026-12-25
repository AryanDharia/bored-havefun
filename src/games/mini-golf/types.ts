export type GameMode = 'classic' | 'quick' | 'practice';

export type GamePhase =
  | 'menu'
  | 'aiming'
  | 'rolling'
  | 'sunk'
  | 'hole_complete'
  | 'course_complete';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WallSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  restitution?: number;
  material?: 'wood' | 'stone' | 'rail' | 'bank';
}

export interface Bumper {
  x: number;
  y: number;
  r: number;
  bounce: number;
  color?: string;
  hitTimer?: number;
}

export interface SlopeZone {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Acceleration force vector in px/s² applied to the ball */
  fx: number;
  fy: number;
  label?: 'ramp' | 'slope' | 'bank';
}

export type SurfaceType = 'sand' | 'water' | 'bridge' | 'tunnel' | 'boost';

export interface SurfaceZone {
  x: number;
  y: number;
  w: number;
  h: number;
  type: SurfaceType;
  /** Direction vector for boost pads */
  dirX?: number;
  dirY?: number;
  /** Boost acceleration in px/s² */
  strength?: number;
  /** Visual style for tunnel */
  orientation?: 'vertical' | 'horizontal';
}

export interface MovingObstacle {
  id: string;
  w: number;
  h: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  /** Speed factor (cycles/sec multiplier) */
  speed: number;
  /** Initial phase in radians */
  phase: number;
  /** Runtime center position */
  curX?: number;
  curY?: number;
  /** Runtime velocity for impulse transfer */
  vx?: number;
  vy?: number;
}

export interface Windmill {
  id: string;
  x: number;
  y: number;
  bladeLength: number;
  bladeThickness: number;
  bladeCount: number;
  /** Angular speed in rad/s */
  speed: number;
  /** Initial angle in radians */
  angle: number;
  color?: string;
}

export interface DecoProp {
  x: number;
  y: number;
  type: 'tree' | 'bush' | 'flower' | 'rock' | 'lantern' | 'pond_lily';
  scale?: number;
  color?: string;
}

export interface CourseDef {
  id: number;
  name: string;
  subtitle: string;
  par: number;
  worldW: number;
  worldH: number;
  tee: Vec2;
  hole: Vec2;
  holeRadius: number;
  fairwayRects: Rect[];
  walls: WallSegment[];
  bumpers: Bumper[];
  slopes: SlopeZone[];
  surfaces: SurfaceZone[];
  movingObstacles: MovingObstacle[];
  windmills: Windmill[];
  props: DecoProp[];
}

export interface BallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  safeX: number;
  safeY: number;
  inSand: boolean;
  inTunnel: boolean;
  sunkProgress: number; // 0 = rolling, 0..1 = falling into cup
  trail: { x: number; y: number; alpha: number }[];
}

export interface AimState {
  active: boolean;
  anchorX: number;
  anchorY: number;
  currentX: number;
  currentY: number;
  dx: number; // Normalized shot direction X
  dy: number; // Normalized shot direction Y
  power: number; // 0..1
}

export interface ScorecardEntry {
  holeId: number;
  name: string;
  par: number;
  strokes: number;
  diff: number;
  label: string;
}

export interface MiniGolfBestRecords {
  classicBestTotal: number | null;
  classicBestDiff: number | null;
  holeBests: Record<number, number>;
  holesInOne: number;
}

export type PhysicsEventType =
  | 'hit'
  | 'wall'
  | 'bumper'
  | 'windmill'
  | 'moving'
  | 'sand'
  | 'water'
  | 'oob'
  | 'lip'
  | 'hole'
  | 'boost';

export interface PhysicsEvent {
  type: PhysicsEventType;
  x: number;
  y: number;
  intensity?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
  gravity?: number;
}

export interface MiniGolfState {
  mode: GameMode;
  phase: GamePhase;
  courseIndex: number;
  strokes: number;
  penaltyStrokes: number;
  scorecard: ScorecardEntry[];
  ball: BallState;
  aim: AimState;
  movingObstacles: MovingObstacle[];
  windmills: Windmill[];
  bumpers: Bumper[];
  simTime: number;
  rollTime: number;
  sunkTimer: number;
  hazardMessage: string | null;
  hazardTimer: number;
  particles: Particle[];
  screenShake: number;
  lastScoreLabel: string | null;
  cameraY: number;
}
