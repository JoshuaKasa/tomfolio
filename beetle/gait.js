// Gait timings adapted from frames 189–255 of Shinji Sugiura's video S1
// (2021, https://doi.org/10.7717/peerj.11657/supp-1).
// CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
// Body axes are forward, outward, up. Resting tips mark the stroke centres.
// For each landmark, project the two intermediate frames onto its path
// from lift-off to landing. Mirror each pair to fill occlusions. The
// projection gives timing, while the sprite determines the segment lengths.
const legPairs = [
  // Front R 190–193. At 191 only the knee is visible. Use its timing
  // for the other two joints. Front L 225–227 gives the turning stance.
  { hip: [24, 7], tip: [43, 26], toe: [10.5, 5], femur: 16, tibia: 18, bend: 0.11, roll: 0.38,
    start: 0.08, swing: 0.92, clearance: 3.8, steer: 0.16, arc: -0.18,
    travel: curve(0.26, 0.91), ankle: curve(0.26, 0.93), knee: curve(0.26, 0.83) },
  // Middle R 199–202 and L 241–244, mixed 2:1 on straight paths.
  // Smooth the small reversal of the inner ankle near touchdown.
  { hip: [4, 7], tip: [-1, 42], toe: [-2, 13], femur: 16, tibia: 20, bend: -0.89, roll: 0.24,
    start: 0.11, swing: 0.78, clearance: 4.2, steer: 0, arc: -0.46,
    travel: curve(0.25, 0.9), ankle: curve(0.49, 0.96), knee: curve(0.25, 0.81),
    inside: { travel: curve(0.72, 0.92), ankle: curve(0.94, 0.96), knee: curve(0.11, 0.67) } },
  // Rear L 193–196 for the return, checked against R 196–198.
  // L 191–193 and R 193–196 set the extension during push-off.
  { hind: true, hip: [-9, 7], tip: [-52, 34], toe: [-16, 13], femur: 24, tibia: 24, bend: -1.18, roll: 0.03,
    start: 0, swing: 0.91, clearance: 6.4, steer: 0, arc: 0.02,
    travel: curve(0.31, 0.73), ankle: curve(0.37, 0.8), knee: curve(0.52, 0.93) },
];
const runningCurve = curve(0.3, 0.7);

function rotate([x, y], side, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: x * c - side * y * s, y: x * s + side * y * c };
}

// Two-link IK. The knee lies on a circle normal to the hip-to-ankle axis.
// Tilt the bend plane outwards so the feet clear the shell in a turn.
function solveKnee(hip, ankle, { pair, side, flex }) {
  const { femur, tibia } = pair;
  const bend = pair.bend + flex;
  const dx = ankle.x - hip.x;
  const dy = ankle.y - hip.y;
  const dz = ankle.z - hip.z;
  const horizontal = Math.hypot(dx, dy) || 0.001;
  const distance = Math.hypot(horizontal, dz);
  const along = (femur ** 2 - tibia ** 2 + distance ** 2) / (2 * distance);
  const radius = Math.sqrt(Math.max(0, femur ** 2 - along ** 2));
  const lateral = radius * Math.sin(bend) * side;
  const up = radius * Math.cos(bend);
  const reach = (along - up * dz / horizontal) / distance;
  return {
    x: hip.x + dx * reach - dy * lateral / horizontal,
    y: hip.y + dy * reach + dx * lateral / horizontal,
    z: hip.z + (dz * along + horizontal * up) / distance,
  };
}

function contact(position, pair, side, steering = 0) {
  // The forefoot points slightly further into the turn than the ankle.
  const lead = steering * pair.steer;
  const offset = rotate(pair.tip, side, position.angle + lead);
  return { x: position.x + offset.x, y: position.y + offset.y, angle: position.angle + 2 * lead };
}

// Monotone cubic interpolation, with zero speed at lift-off and landing.
function curve(a, b) {
  const knots = [0, a, b, 1];
  const slopes = [0, 2 * a * (b - a) / b, 2 * (1 - b) * (b - a) / (1 - a), 0];
  return { knots, slopes };
}

function progress({ knots, slopes }, phase) {
  const i = Math.min(2, Math.floor(phase * 3));
  const t = phase * 3 - i;
  return knots[i] + (knots[i + 1] - knots[i]) * t * t * (3 - 2 * t)
    + t * (1 - t) * ((1 - t) * slopes[i] - t * slopes[i + 1]);
}

// Project a curved path to the middle of the next stance. On a tight bend
// the inner middle foot barely travels while the outside feet sweep forward.
function predict(position, vx, vy, turn, lead) {
  const angle = turn * lead;
  const c = Math.cos(angle / 2);
  const s = Math.sin(angle / 2);
  return {
    x: position.x + (c * vx - s * vy) * lead,
    y: position.y + (s * vx + c * vy) * lead,
    angle: position.angle + angle,
  };
}

function transfer(leg, target, phase, next, dt, run) {
  if (phase === 0) {
    leg.start = leg.foot;
    leg.end = target;
    leg.run = run;
  }
  // Commit to a landing progressively, even on a mid-step reversal.
  const weight = dt * 60 * Math.max(0, 1 - phase / 0.8) ** 3;
  leg.end.x += (target.x - leg.end.x) * weight;
  leg.end.y += (target.y - leg.end.y) * weight;
  leg.end.angle += (target.angle - leg.end.angle) * weight;
  swingFoot(leg, next);
}

function swingFoot(leg, phase) {
  const { pair, side, start, end, run } = leg;
  // Spread a fast return over more of the airborne phase. Keep the timing
  // chosen at lift-off so a zoom or a change of speed cannot jump the foot.
  const delay = pair.start * (1 - 0.85 * run);
  const swing = pair.swing + (1 - pair.swing) * 0.85 * run;
  const p = phase === 1 ? 1 : Math.max(0, Math.min(1, (phase - delay) / swing));
  const even = run ? progress(runningCurve, p) : 0;
  const inside = pair.inside ? Math.max(0, Math.min(1, side * (end.angle - start.angle) / 0.4)) : 0;
  const sample = joint => {
    const forward = progress(pair[joint], p);
    const path = inside ? forward + (progress(pair.inside[joint], p) - forward) * inside : forward;
    return path + (even - path) * 0.65 * run;
  };
  const t = sample('travel');
  const angle = start.angle + (end.angle - start.angle) * t;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  // Project the ankle's lead onto the tangent of the tarsus. Use the
  // knee's lead to tilt the IK plane, limiting flex on sudden reversals.
  const tip = rotate(pair.toe, side, angle);
  const kneeLead = sample('knee') - t;
  const ankleLead = sample('ankle') - t;
  const lead = ankleLead + 0.3 * kneeLead;
  const path = Math.hypot(dx, dy);
  const lever = (dx * tip.y - dy * tip.x) / (path || 1);
  leg.trail = Math.atan(lead * path * lever / (lever ** 2 + 25));
  const stride = dx * Math.cos(angle) + dy * Math.sin(angle);
  leg.flex = -0.4 * Math.tanh((kneeLead - ankleLead) * stride / (0.4 * pair.femur));
  // Height is inferred from a single oblique view. Lift before reaching
  // maximum forward speed, then lower the tip for the next contact.
  const arch = 16 * p ** 2 * (1 - p) ** 2 * (1.45 - 0.9 * p);
  leg.lift = Math.min(pair.clearance, path * 0.23) * arch;
  leg.drop = leg.lift * (0.65 - 0.55 * t);
  const arc = side * leg.lift * pair.arc;
  leg.foot = {
    x: start.x + dx * t - Math.sin(angle) * arc,
    y: start.y + dy * t + Math.cos(angle) * arc,
    angle,
  };
}

// Solve from the fixed contact towards the body on all six legs.
function footPose({ pair, side, foot, lift, drop, trail }, origin, body) {
  const toe = { x: foot.x - origin.x, y: foot.y - origin.y, z: lift };
  const forward = (foot.x - body.x) * Math.cos(body.angle) + (foot.y - body.y) * Math.sin(body.angle);
  const roll = pair.roll * Math.tanh((pair.tip[0] - forward) / 10);
  let angle = foot.angle + side * roll + trail;
  if (pair.hind) {
    // Pivot the tarsus about the planted tip as the knee straightens.
    const hip = rotate(pair.hip, side, body.angle);
    const x = foot.x - body.x - hip.x;
    const y = foot.y - body.y - hip.y;
    const aligned = Math.atan2(y, x) - side * Math.atan2(pair.toe[1], pair.toe[0]);
    const blend = Math.min(1, Math.max(0, (Math.hypot(x, y) - 53) / 12));
    angle += Math.atan2(Math.sin(aligned - angle), Math.cos(aligned - angle)) * blend;
  }
  const tarsus = rotate(pair.toe, side, angle);
  const reach = Math.sqrt(1 - drop ** 2 / (pair.toe[0] ** 2 + pair.toe[1] ** 2));
  const ankle = { x: toe.x - tarsus.x * reach, y: toe.y - tarsus.y * reach, z: lift + drop };
  return { ankle, toe };
}

// Measure a planted hind tip in body coordinates. Positive excess means
// the leg is stretched, crossed under the abdomen, splayed or folded.
function hindExcess({ foot, pair, side }, body, straight) {
  const x = foot.x - body.x;
  const y = foot.y - body.y;
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const forward = c * x + s * y;
  const out = side * (c * y - s * x);
  const reach = Math.hypot(forward - pair.hip[0], out - pair.hip[1]);
  return Math.max(reach - (straight ? 64 : 61), 10 - out, out - 48, forward + 30);
}

function hindContact(position, { pair, side }, turn, vx, vy) {
  // Mirror the same placement on both bends. The outer leg pushes back,
  // the inner leg steps forward unless the body is backing into the turn.
  const bend = Math.max(-1, Math.min(1, side * turn / 0.6));
  const inside = Math.max(0, bend);
  const velocity = vx * Math.cos(position.angle) + vy * Math.sin(position.angle);
  const reverse = Math.min(1, Math.max(0, -velocity / 35));
  const shift = 6 * Math.min(0, bend) - 26 * inside * reverse;
  const forward = pair.tip[0] + 12 * inside + 2 * reverse + shift;
  const out = pair.tip[1] + 4 * inside + 8 * reverse + shift;
  const offset = rotate([forward, out], side, position.angle);
  return { x: position.x + offset.x, y: position.y + offset.y, angle: position.angle };
}

class BeetleGait {
  constructor(position) {
    this.previous = { ...position };
    this.group = 0;
    this.phase = 1;
    this.legs = legPairs.flatMap((pair, index) => [-1, 1].map(side => ({
      pair, side,
      group: (index + Number(side > 0)) % 2,
      foot: contact(position, pair, side),
      lift: 0,
      drop: 0,
      trail: 0,
      flex: 0,
    })));
    this.hind = this.legs.filter(leg => leg.pair.hind);
    this.hindPhase = 1;
    this.settled = false;
  }

  // A change of canvas scale moves the local origin without taking a step.
  moveTo(position) {
    this.settled = false;
    const dx = position.x - this.previous.x;
    const dy = position.y - this.previous.y;
    for (const { foot, start, end } of this.legs) {
      for (const point of [foot, start, end]) {
        if (!point) continue;
        point.x += dx;
        point.y += dy;
      }
    }
    Object.assign(this.previous, position);
  }

  // Transfer a little weight towards the planted tripod, returning to centre at rest.
  get sway() {
    const lift = this.legs.reduce((sum, leg) => sum + leg.lift, 0);
    return (this.group ? 1 : -1) * lift * 0.0007;
  }

  // A planted tip can fall about half a stroke behind its resting point.
  // The front and middle feet set the tripod rhythm.
  timeToTransfer(position, vx, vy, turn, duration, remaining, stride) {
    const support = this.phase === 1 ? this.group : 1 - this.group;
    let time = duration * remaining;
    for (const { pair, side, foot, group } of this.legs) {
      if (group !== support || pair.hind) continue;
      const offset = rotate(pair.tip, side, position.angle);
      const dx = vx - offset.y * turn;
      const dy = vy + offset.x * turn;
      const rate = Math.hypot(dx, dy);
      if (rate < 1) continue;
      const ahead = ((foot.x - position.x - offset.x) * dx + (foot.y - position.y - offset.y) * dy) / rate;
      time = Math.min(time, (stride / 2 + 1 + ahead) / rate);
    }
    return Math.max(time, 0.135 * remaining);
  }

  stepHind(position, dt, { vx, vy, turn, duration, time, remaining, run }) {
    const forward = vx * Math.cos(position.angle) + vy * Math.sin(position.angle);
    const straight = Math.abs(turn) < 0.12 && forward > 20;
    const group = this.phase === 1 ? 1 - this.group : this.group;
    if (this.hindPhase === 1) {
      // Keep at least one hind foot planted. On a bend the other foot
      // can wait through several front steps before it has to move.
      let priority = 0;
      for (const leg of this.hind) {
        const inStep = this.phase === 1 && leg.group === group && (straight || forward > 50);
        const excess = Math.max(hindExcess(leg, position, straight), inStep ? 0.1 : 0);
        if (excess > priority) {
          this.movingHind = leg;
          priority = excess;
        }
      }
      if (!priority) return;
      this.hindPhase = 0;
    }

    // Shorten the swing if the opposite foot is about to overextend or
    // pass under the shell. Its world-space contact stays fixed throughout.
    const leg = this.movingHind;
    const support = this.hind.find(other => other !== leg);
    const dx = support.foot.x - position.x;
    const dy = support.foot.y - position.y;
    const out = support.side * (dy * Math.cos(position.angle) - dx * Math.sin(position.angle));
    const speed = Math.hypot(vx, vy) + Math.abs(turn) * 12;
    const reachTime = ((straight ? 76 : 74) - Math.hypot(dx, dy)) / Math.max(1, speed);
    const tuckTime = (out - 12) / Math.max(1, -support.side * turn * 55);
    const limit = Math.min(reachTime, tuckTime);
    const phase = this.hindPhase;
    const paired = straight && leg.group === group && phase === (this.phase === 1 ? 0 : this.phase)
      && limit >= time;
    // At cruising speed allow a quicker recovery on the first step out of a bend.
    const minSwing = straight ? 0.045 : 0.09;
    const seconds = Math.max(minSwing, Math.min(straight ? 0.34 : 0.27, duration, limit / (1 - phase)));
    const landing = paired ? time : seconds * (1 - phase);
    const lead = landing + (straight ? duration * 0.5 : seconds * 0.15);
    const future = predict(position, vx, vy, turn, lead);
    const target = hindContact(future, leg, turn, vx, vy);
    this.hindPhase = Math.min(1, phase + (paired ? dt * remaining / time : dt / seconds));
    transfer(leg, target, phase, this.hindPhase, dt, run);
  }

  update(position, dt, run = 0) {
    // Once all feet have settled, only a new body pose can trigger another step.
    if (this.settled && position.x === this.previous.x && position.y === this.previous.y
      && position.angle === this.previous.angle) return;
    this.settled = false;
    // At full speed allow three more pixels per transfer. Slow the gait
    // clock by the same ratio to keep the feet anchored at ground contact.
    const stride = 21 + 3 * run;
    dt *= 21 / stride;
    const vx = (position.x - this.previous.x) / dt;
    const vy = (position.y - this.previous.y) / dt;
    const turn = (position.angle - this.previous.angle) / dt;
    Object.assign(this.previous, position);

    const speed = Math.hypot(vx, vy) + Math.abs(turn) * 78;
    const duration = Math.max(0.135, Math.min(0.34, stride / speed));
    const remaining = this.phase === 1 ? 1 : 1 - this.phase;
    const time = this.timeToTransfer(position, vx, vy, turn, duration, remaining, stride);
    const planted = this.hindPhase === 1;
    this.stepHind(position, dt, { vx, vy, turn, duration, time, remaining, run });
    const lead = time + duration * 0.5;
    const predicted = predict(position, vx, vy, turn, lead);
    if (this.phase === 1) {
      const needsStep = this.legs.some(({ pair, side, foot }) => {
        if (pair.hind) return false;
        const target = contact(predicted, pair, side);
        return Math.hypot(target.x - foot.x, target.y - foot.y) > 4;
      });
      if (!needsStep) {
        this.settled = speed === 0 && planted && this.hindPhase === 1;
        return;
      }
      this.group = 1 - this.group;
      this.phase = 0;
    }
    const next = Math.min(1, this.phase + dt * remaining / time);
    for (const leg of this.legs) {
      if (leg.pair.hind || leg.group !== this.group) continue;
      const target = contact(predicted, leg.pair, leg.side, turn * duration);
      transfer(leg, target, this.phase, next, dt, run);
    }
    this.phase = next;
  }

  pose(position) {
    return this.legs.map(leg => {
      const { pair, side } = leg;
      const hip = { ...rotate(pair.hip, side, position.angle), z: 7 };
      // Only the canvas origin is pixel-snapped. Keep the IK continuous.
      hip.x += this.previous.x - position.x;
      hip.y += this.previous.y - position.y;
      const { ankle, toe } = footPose(leg, position, this.previous);
      const knee = solveKnee(hip, ankle, leg);
      return { hip, knee, ankle, toe };
    });
  }
}
