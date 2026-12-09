export type SurfaceType = 'asphalt' | 'curb' | 'runoff' | 'grass';

export type CameraMode = 'fixed' | 'tilt' | 'look-ahead';
export type GraphicsQuality = 'high' | 'low';
export type TouchSideMode = 'normal' | 'swapped';

export interface DriverProfile {
  id: string;
  name: string;
  callsign: string;
  number: number;
  country: string;
  helmetPrimary: string;
  helmetSecondary: string;
  helmetVisor: string;
  portraitUrl?: string;
}

export interface TeamProfile {
  id: string;
  shortName: string;
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  spriteFolder: string;
  emblemUrl?: string;
  sideCarUrl?: string;
  drivers: [DriverProfile, DriverProfile];
}

export interface SelectedEntry {
  team: TeamProfile;
  driver: DriverProfile;
}

export interface CarState {
  /** Longitudinal distance along centerline (m) */
  s: number;
  /** Lateral offset from centerline (m, + = left, - = right) */
  d: number;
  /** Heading angle relative to track tangent (rad) */
  psi: number;
  /** Forward speed (m/s) */
  v: number;
  /** Raw steering filter position (-1..1, + = left) */
  steerPos: number;
  /** Steering filter angular velocity */
  steerVel: number;
  /** Smoothed steering input used in physics */
  steerSmooth: number;
  /** Throttle (0..1) */
  throttle: number;
  /** Brake (0..1) */
  brake: number;
  /** Curb rumble intensity (0..1) */
  rumble: number;
  /** Accumulated time on curb (s) */
  curbTime: number;
  /** Front lateral slip intensity (0..1) */
  slip: number;
  /** Wheel lockup flag */
  locked: boolean;
  /** Rear snap / oversteer intensity (0..1) */
  oversteer: number;
  /** Previous smoothed throttle for lift-off oversteer */
  prevThrottle: number;
  /** True when near racing line without sliding */
  onLine: boolean;
  /** Current surface under car */
  surface: SurfaceType;
  /** Camera roll angle (rad) */
  roll: number;
  /** Camera look-ahead yaw (rad) */
  lookAhead: number;
  /** Marshal yellow-flag countdown (s) */
  alertTimer: number;
  /** Checkered-flag countdown (s) */
  checkeredTimer: number;
  /** True during warmup run before first finish-line crossing */
  warmup: boolean;
  /** Contextual HUD notice */
  notice: string;
  noticeGood: boolean;
  noticeTimer: number;
  /** 1..7 or 0 for Neutral */
  gear: number;
  /** Normalized engine RPM (0.25..1.0) */
  rpm: number;
}

export interface ControlInput {
  left: boolean;
  right: boolean;
  throttle: boolean;
  brake: boolean;
}

export interface GameOptions {
  racingLine: boolean;
  cameraMode: CameraMode;
  assist: boolean;
  touchSides: TouchSideMode;
  graphics: GraphicsQuality;
  ghost: boolean;
  muted: boolean;
  radioMuted: boolean;
}

export interface LapRecords {
  bestLap: number | null;
  lastLap: number | null;
  bestSectors: [number | null, number | null, number | null];
  currentSectors: (number | null)[];
  lapCount: number;
}

export interface LapTimerState {
  active: boolean;
  elapsed: number;
  sectors: number[];
  lapCount: number;
  lastLap: number | null;
  offTrackTime: number;
  bestLap: number | null;
  bestSectors: [number | null, number | null, number | null];
  overallBestSectors: [number | null, number | null, number | null];
  idealLap: number | null;
}

export interface GhostSample {
  s: number;
  d: number;
  psi: number;
}

export interface LeaderboardEntry {
  id: string;
  nickname: string;
  teamId: string;
  teamName: string;
  driverName: string;
  driverNumber: number;
  helmetPrimary: string;
  helmetSecondary: string;
  lapTime: number;
  assist: boolean;
  date: string;
}

export interface MinimapData {
  points: { x: number; y: number }[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  startIndex: number;
}
