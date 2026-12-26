import { COURSES } from '../src/games/mini-golf/courses';
import {
  BALL_RADIUS,
  computeAimPreview,
  createMiniGolfState,
  formatScoreDiff,
  getGolfScoreLabel,
  launchBall,
  stepMiniGolfPhysics,
} from '../src/games/mini-golf/physics';

let passed = 0;
let failed = 0;

function assert(cond: boolean, label: string) {
  if (cond) {
    console.log(`  ✅ PASS: ${label}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${label}`);
    failed++;
  }
}

console.log('====================================================');
console.log('⛳ MINI GOLF ARCADE PHYSICS & COURSE AUDIT');
console.log('====================================================\n');

// 1. Course count & integrity
assert(COURSES.length >= 9, `At least 9 playable courses exist (found ${COURSES.length})`);
for (const c of COURSES) {
  const teeInBounds =
    c.tee.x > BALL_RADIUS &&
    c.tee.x < c.worldW - BALL_RADIUS &&
    c.tee.y > BALL_RADIUS &&
    c.tee.y < c.worldH - BALL_RADIUS;
  const holeInBounds =
    c.hole.x > c.holeRadius &&
    c.hole.x < c.worldW - c.holeRadius &&
    c.hole.y > c.holeRadius &&
    c.hole.y < c.worldH - c.holeRadius;
  assert(teeInBounds && holeInBounds, `Hole ${c.id} (${c.name}) tee & cup sit inside world bounds`);
  assert(c.par >= 2 && c.par <= 5, `Hole ${c.id} has valid par (${c.par})`);
  assert(c.walls.length >= 4, `Hole ${c.id} has closed outer boundary walls (${c.walls.length})`);
}

// 2. Golf scoring terminology
assert(getGolfScoreLabel(1, 3) === 'Hole-in-One!', '1 stroke returns Hole-in-One!');
assert(getGolfScoreLabel(2, 4) === 'Eagle!', '2 under par returns Eagle!');
assert(getGolfScoreLabel(2, 3) === 'Birdie!', '1 under par returns Birdie!');
assert(getGolfScoreLabel(3, 3) === 'Par', 'Even par returns Par');
assert(getGolfScoreLabel(4, 3) === 'Bogey', '1 over par returns Bogey');
assert(getGolfScoreLabel(5, 3) === 'Double Bogey', '2 over par returns Double Bogey');
assert(formatScoreDiff(0) === 'E' && formatScoreDiff(-2) === '-2' && formatScoreDiff(3) === '+3', 'formatScoreDiff formats E, -2, +3');

// 3. Shot power & friction deceleration
const h1 = COURSES[0];
const sWeak = createMiniGolfState(h1, 'classic', 0);
const sStrong = createMiniGolfState(h1, 'classic', 0);
launchBall(sWeak, 0, -1, 0.25);
launchBall(sStrong, 0, -1, 0.85);
assert(sWeak.strokes === 1 && sStrong.strokes === 1, 'launchBall increments stroke count');
const weakStartY = sWeak.ball.y;
const strongStartY = sStrong.ball.y;
for (let i = 0; i < 60; i++) {
  stepMiniGolfPhysics(sWeak, h1, 1 / 60);
  stepMiniGolfPhysics(sStrong, h1, 1 / 60);
}
const weakDist = weakStartY - sWeak.ball.y;
const strongDist = strongStartY - sStrong.ball.y;
assert(strongDist > weakDist, `Stronger shot travels farther (${strongDist.toFixed(1)} > ${weakDist.toFixed(1)})`);

// Let weak shot come to a natural stop
for (let i = 0; i < 240; i++) stepMiniGolfPhysics(sWeak, h1, 1 / 60);
assert(sWeak.phase === 'aiming' && sWeak.ball.vx === 0 && sWeak.ball.vy === 0, 'Friction slows ball to a crisp stop and returns to aiming');

// 4. Wall collision & anti-tunneling at max speed
const sWall = createMiniGolfState(h1, 'classic', 0);
launchBall(sWall, 1, 0, 1.0);
for (let i = 0; i < 40; i++) stepMiniGolfPhysics(sWall, h1, 0.016);
assert(sWall.ball.x > 110 && sWall.ball.x < 350, 'High-speed ball does not tunnel through outer wall');
assert(sWall.ball.vx < 0, 'Ball reflects cleanly off right wall');

// 5. Bumper bounce on Hole 2
const h2 = COURSES[1];
const sBumper = createMiniGolfState(h2, 'classic', 1);
sBumper.ball.x = h2.bumpers[0].x;
sBumper.ball.y = h2.bumpers[0].y + 50;
launchBall(sBumper, 0, -1, 0.7);
let bumperHit = false;
for (let i = 0; i < 40; i++) {
  const evs = stepMiniGolfPhysics(sBumper, h2, 0.016);
  if (evs.some((e) => e.type === 'bumper')) bumperHit = true;
}
assert(bumperHit, 'Bumper collision emits bumper event on Hole 2');

// 6. Slope effect on Hole 5
const h5 = COURSES[4];
const sSlope = createMiniGolfState(h5, 'classic', 4);
sSlope.ball.x = 180;
sSlope.ball.y = 430;
sSlope.ball.vx = 0;
sSlope.ball.vy = 0;
sSlope.phase = 'rolling';
stepMiniGolfPhysics(sSlope, h5, 0.05);
assert(sSlope.ball.vy > 0, 'Uphill ramp accelerates ball back downhill');

// 7. Windmill rotation & blade collision on Hole 6
const h6 = COURSES[5];
const sWm = createMiniGolfState(h6, 'classic', 5);
const initAngle = sWm.windmills[0].angle;
stepMiniGolfPhysics(sWm, h6, 0.25);
assert(sWm.windmills[0].angle !== initAngle, 'Windmill rotates continuously over time');

// 8. Moving obstacle updates on Hole 7 (step 8 frames of 0.05s = 0.4s; engine caps single-frame dt to 0.05s)
const h7 = COURSES[6];
const sMv = createMiniGolfState(h7, 'classic', 6);
const initObsX = sMv.movingObstacles[0].curX ?? 0;
for (let i = 0; i < 8; i++) {
  stepMiniGolfPhysics(sMv, h7, 0.05);
}
const nextObsX = sMv.movingObstacles[0].curX ?? 0;
assert(Math.abs(nextObsX - initObsX) > 10, 'Moving obstacle oscillates smoothly along track');

// 9. Water hazard penalty on Hole 4
const h4 = COURSES[3];
const sWater = createMiniGolfState(h4, 'classic', 3);
sWater.ball.x = 230;
sWater.ball.y = 380; // Inside lagoon, between the two bridges
sWater.ball.vx = 0;
sWater.ball.vy = -50;
sWater.phase = 'rolling';
const wEvents = stepMiniGolfPhysics(sWater, h4, 0.02);
assert(wEvents.some((e) => e.type === 'water'), 'Ball in lagoon between bridges triggers water hazard');
assert(sWater.strokes === 1, 'Water hazard applies +1 penalty stroke in Classic mode');

// 10. Bridge safely carries ball over water on Hole 4
const sBridge = createMiniGolfState(h4, 'classic', 3);
sBridge.ball.x = 145;
sBridge.ball.y = 380; // On left wooden bridge over water
sBridge.ball.vx = 0;
sBridge.ball.vy = -60;
sBridge.phase = 'rolling';
const bEvents = stepMiniGolfPhysics(sBridge, h4, 0.02);
assert(!bEvents.some((e) => e.type === 'water'), 'Bridge protects ball from water hazard beneath it');

// 11. Hole detection & scorecard progression
const sSink = createMiniGolfState(h1, 'classic', 0);
sSink.ball.x = h1.hole.x;
sSink.ball.y = h1.hole.y + 8;
sSink.ball.vx = 0;
sSink.ball.vy = -80;
sSink.strokes = 1;
sSink.phase = 'rolling';
let sunkEvent = false;
for (let i = 0; i < 60; i++) {
  const evs = stepMiniGolfPhysics(sSink, h1, 0.016);
  if (evs.some((e) => e.type === 'hole')) sunkEvent = true;
}
assert(sunkEvent, 'Ball entering cup at moderate speed emits hole event');
assert(sSink.phase === 'hole_complete', 'After cup animation, state advances to hole_complete');
assert(sSink.scorecard.length === 1 && sSink.scorecard[0].label === 'Hole-in-One!', 'Scorecard records Hole-in-One entry');

// 12. Aim preview wall reflection
const preview = computeAimPreview(230, 300, 1, 0, 0.9, h1.walls, 260);
assert(preview.length === 3, `Aim preview computes 1 wall reflection (points=${preview.length})`);

console.log('\n====================================================');
console.log(`SUMMARY: ${passed} PASSED, ${failed} FAILED`);
console.log('====================================================');
process.exit(failed > 0 ? 1 : 0);
