import { ENVELOPE, engineAccel, maxBrake } from './physics';
import { DS, HALF_WIDTH, N, TEAMS, TRACK, TRACK_LEN, curvatureAt, heightAt } from './trackData';
import type { CarState, SelectedEntry, TeamProfile } from './types';

export type AiPersonality = 'aggressive' | 'smooth' | 'defender' | 'challenger' | 'consistent';

export interface AiRacerState {
  id: string;
  driverName: string;
  driverNumber: number;
  team: TeamProfile;
  personality: AiPersonality;
  /** Track progress (m) */
  s: number;
  /** Lateral offset (m) */
  d: number;
  /** Heading relative to track tangent (rad) */
  psi: number;
  /** Speed (m/s) */
  v: number;
  /** Visual steering (-1..1) */
  steer: number;
  /** Completed laps */
  laps: number;
  /** Total race distance covered (m) */
  totalDist: number;
  /** Base pace multiplier relative to thermal envelope */
  paceFactor: number;
  /** Preferred lateral overtaking offset */
  laneOffset: number;
  laneTimer: number;
  finished: boolean;
  finishTime: number | null;
}

const PERSONALITIES: {
  personality: AiPersonality;
  pace: number;
}[] = [
  { personality: 'aggressive', pace: 0.96 },
  { personality: 'smooth', pace: 0.94 },
  { personality: 'challenger', pace: 0.92 },
  { personality: 'defender', pace: 0.90 },
  { personality: 'consistent', pace: 0.88 },
];

export function createAiGrid(playerEntry: SelectedEntry): AiRacerState[] {
  const candidates = TEAMS.filter((t) => t.id !== playerEntry.team.id);
  const racers: AiRacerState[] = [];

  for (let i = 0; i < 5; i++) {
    const team = candidates[i % candidates.length];
    const driver =
      team.drivers[0].number === playerEntry.driver.number
        ? team.drivers[1]
        : team.drivers[0];
    const profile = PERSONALITIES[i % PERSONALITIES.length];
    // Staggered grid slots P1..P5 ahead of Player (P6)
    // P1 is 10m behind finish line, P2 is 18m, ..., P5 is 42m; Player starts at 50m behind finish line
    const gridS = (TRACK_LEN - (10 + i * 8)) % TRACK_LEN;
    const gridD = (i % 2 === 0 ? 1 : -1) * 2.8;

    racers.push({
      id: `ai-${i}-${driver.id}`,
      driverName: driver.name,
      driverNumber: driver.number,
      team,
      personality: profile.personality,
      s: gridS,
      d: gridD,
      psi: 0,
      v: 0,
      steer: 0,
      laps: 0,
      totalDist: -(10 + i * 8),
      paceFactor: profile.pace,
      laneOffset: 0,
      laneTimer: 0,
      finished: false,
      finishTime: null,
    });
  }
  return racers;
}

function forwardDist(fromS: number, toS: number): number {
  let ds = toS - fromS;
  if (ds < -TRACK_LEN / 2) ds += TRACK_LEN;
  if (ds > TRACK_LEN / 2) ds -= TRACK_LEN;
  return ds;
}

export function stepAiRacers(
  aiList: AiRacerState[],
  playerCar: CarState,
  playerTotalDist: number,
  raceTime: number,
  totalLaps: number,
  dt: number,
): void {
  for (let idx = 0; idx < aiList.length; idx++) {
    const ai = aiList[idx];
    const seg = Math.floor(ai.s / DS) % N;
    const lookSeg = (seg + 5) % N;

    // Target speed from canonical thermal envelope + personality pace
    let targetSpeed = Math.min(89, ENVELOPE[lookSeg] * ai.paceFactor);

    // Check traffic ahead (other AI cars & player) for overtaking or spacing
    ai.laneTimer = Math.max(0, ai.laneTimer - dt);
    let blockedAhead = false;
    let avoidSteer = 0;

    for (let j = 0; j < aiList.length; j++) {
      if (j === idx) continue;
      const other = aiList[j];
      const ds = forwardDist(ai.s, other.s);
      const dd = other.d - ai.d;
      if (ds > 0 && ds < 14 && Math.abs(dd) < 2.4) {
        blockedAhead = true;
        if (ai.laneTimer === 0) {
          ai.laneOffset = other.d > 0 ? -2.8 : 2.8;
          ai.laneTimer = 2.0;
        }
        if (ds < 6.5) targetSpeed = Math.min(targetSpeed, other.v * 0.94);
      }
      if (Math.abs(ds) < 4.5 && Math.abs(dd) < 2.2) {
        avoidSteer -= Math.sign(dd || 1) * 1.4;
      }
    }

    const pDs = forwardDist(ai.s, playerCar.s);
    const pDd = playerCar.d - ai.d;
    if (pDs > 0 && pDs < 14 && Math.abs(pDd) < 2.4) {
      blockedAhead = true;
      if (ai.laneTimer === 0) {
        ai.laneOffset = playerCar.d > 0 ? -2.8 : 2.8;
        ai.laneTimer = 2.0;
      }
      if (pDs < 6.5) targetSpeed = Math.min(targetSpeed, playerCar.v * 0.95);
    }
    if (Math.abs(pDs) < 4.5 && Math.abs(pDd) < 2.2) {
      avoidSteer -= Math.sign(pDd || 1) * 1.6;
    }

    if (!blockedAhead && ai.laneTimer === 0) {
      ai.laneOffset *= Math.max(0, 1 - dt * 1.5);
    }

    // Gentle rubber-band only within realistic racing bounds so pack stays competitive
    const gapToPlayer = ai.totalDist - playerTotalDist;
    let paceAdjust = 1.0;
    if (gapToPlayer > 180) paceAdjust = 0.93;
    else if (gapToPlayer < -180) paceAdjust = 1.05;
    targetSpeed *= paceAdjust;

    // Longitudinal throttle/brake
    const speedDiff = targetSpeed - ai.v;
    const throttle = speedDiff > 0.5 ? Math.min(1, speedDiff / 6) : 0;
    const brake = speedDiff < -1.5 ? Math.min(1, -speedDiff / 10) : 0;
    const slope = (heightAt(ai.s + 2) - heightAt(ai.s - 2)) / 4;
    let accel = engineAccel(ai.v, throttle) - brake * maxBrake(ai.v) - 9.81 * slope;
    if (Math.abs(ai.d) > HALF_WIDTH + 0.5) accel -= 4;
    ai.v = Math.max(0, Math.min(91, ai.v + accel * dt));

    // Look-ahead lateral steering toward racing line + overtake offset
    const targetD = Math.max(
      -(HALF_WIDTH - 1.1),
      Math.min(HALF_WIDTH - 1.1, TRACK.linha[lookSeg] + ai.laneOffset),
    );
    const dErr = targetD - ai.d + avoidSteer;
    const desiredPsi = Math.max(-0.45, Math.min(0.45, dErr * 0.14));
    const psiErr = desiredPsi - ai.psi;
    ai.psi += psiErr * Math.min(1, dt * 5.5);
    ai.steer += (Math.max(-1, Math.min(1, psiErr * 3.5 + curvatureAt(ai.s) * 28)) - ai.steer) * Math.min(1, dt * 8);

    const k = curvatureAt(ai.s);
    const sDot = (ai.v * Math.cos(ai.psi)) / Math.max(0.35, 1 - k * ai.d);
    const prevS = ai.s;
    ai.s = (ai.s + sDot * dt + TRACK_LEN) % TRACK_LEN;
    ai.d += ai.v * Math.sin(ai.psi) * dt;
    ai.d = Math.max(-(HALF_WIDTH + 1.2), Math.min(HALF_WIDTH + 1.2, ai.d));
    ai.totalDist += sDot * dt;

    // Lap counting
    if (prevS > TRACK_LEN - 60 && ai.s < 60 && ai.totalDist > 200) {
      ai.laps += 1;
      if (!ai.finished && ai.laps >= totalLaps) {
        ai.finished = true;
        ai.finishTime = raceTime;
      }
    }
  }
}

export function resolvePlayerAiCollisions(
  playerCar: CarState,
  aiList: AiRacerState[],
): boolean {
  let bumped = false;
  for (const ai of aiList) {
    const ds = forwardDist(ai.s, playerCar.s);
    const dd = playerCar.d - ai.d;
    if (Math.abs(ds) < 4.2 && Math.abs(dd) < 1.85) {
      // Gentle side/rear bump separation
      const pushDir = dd >= 0 ? 1 : -1;
      playerCar.d += pushDir * 0.18;
      ai.d -= pushDir * 0.12;
      if (ds < 0 && playerCar.v > ai.v) {
        // Player rear-ended AI
        playerCar.v = Math.max(ai.v * 0.86, playerCar.v * 0.88);
      } else if (ds > 0 && ai.v > playerCar.v) {
        ai.v *= 0.9;
      }
      bumped = true;
    }
  }
  return bumped;
}
