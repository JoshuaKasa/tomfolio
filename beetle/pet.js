// A damped pendulum about the grip. Vertical motion also loads the
// spring along the body, so lifting and lowering feel different.
class BeetleSwing {
  constructor({ x, y }, origin) {
    this.x = x;
    this.y = y;
    this.offsetX = origin.x - x;
    this.offsetY = origin.y * beetleSprite.pitch - y;
    this.time = this.angle = this.bounce = 0;
    this.vx = this.vy = 0;
    this.spin = 1.8;
    this.speed = 22;
  }

  get takingOff() {
    return this.time < 0.14;
  }

  // Crouch on planted feet, spring up, then settle into the grip.
  get crouch() {
    return Math.max(0, 1 - Math.abs(this.time - 0.05) / 0.05);
  }

  get leap() {
    const t = Math.max(0, Math.min(1, (this.time - 0.065) / 0.075));
    return 1 - (1 - t) ** 2;
  }

  get hop() {
    const t = Math.min(1, Math.max(0, (this.time - 0.14) / 0.31));
    return -44 * Math.cos(t * Math.PI * 1.65) * (1 - t) ** 2;
  }

  advance({ x, y }, dt) {
    // Smooth coalesced pointer events before limiting the response, so a
    // quick flick still has momentum on the next few animation frames.
    const response = 1 - Math.exp(-dt * 22);
    this.vx += ((x - this.x) / dt - this.vx) * response;
    this.vy += ((y - this.y) / dt - this.vy) * response;
    this.x = x;
    this.y = y;
    this.time += dt;
    const tilt = 0.96 * Math.tanh((this.vx - 0.32 * this.vy) / 850);
    const stretch = -5 * Math.tanh(this.vy / 730);
    const steps = Math.ceil(120 * dt);
    const step = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.spin += (105 * (tilt - this.angle) - 6.8 * this.spin) * step;
      this.angle += this.spin * step;
      this.speed += (210 * (stretch - this.bounce) - 11 * this.speed) * step;
      this.bounce += this.speed * step;
    }
  }
}

// Poses adapted from G. viridula, Fig. 2 (PMCID PMC3081763).
// The working feet share a contact point. Slide each tarsus through
// that point and solve back to its hip without moving the support feet.
class BeetleGroom {
  constructor(side, kind) {
    this.side = side;
    this.kind = kind;
    this.time = 0;
    this.duration = kind === 'stretch' ? 2 : 2.5 + Math.random() * 1.5;
  }

  get weight() {
    const t = Math.max(0, Math.min(1, this.time / 0.3, (this.duration - this.time) / 0.3));
    return t * t * (3 - 2 * t);
  }

  get stroke() {
    return Math.sin(this.time * (this.kind === 'antenna' ? 12 : 20));
  }

  get bend() {
    const range = this.kind === 'stretch' ? 0.26 * Math.sin(this.time * 8) : this.kind === 'rear' ? 0.16 : 0.06;
    return this.weight * this.side * range;
  }

  get comb() {
    return this.kind === 'antenna' ? this.weight * (0.87 + 0.12 * this.stroke) : 0;
  }

  pose(legs, angle, antenna) {
    if (this.kind === 'stretch') return;
    const { side, weight, stroke } = this;
    const rub = (index, contact, tilt, fraction) => {
      const pair = legPairs[index];
      const leg = legs[2 * index + Number(side > 0)];
      const { ankle, toe } = leg;
      const length = Math.hypot(...pair.toe);
      const old = Math.atan2(toe.y - ankle.y, toe.x - ankle.x);
      const rotation = angle + side * tilt;
      const delta = rotation - old;
      const heading = old + Math.atan2(Math.sin(delta), Math.cos(delta)) * weight;
      const reach = Math.sqrt(length ** 2 - 4);
      const mix = (a, b) => a + (b - a) * weight;
      const dz = mix(ankle.z - toe.z, 2);
      const span = Math.sqrt(length ** 2 - dz ** 2);
      leg.ankle = {
        x: mix(ankle.x, contact.x - fraction * reach * Math.cos(rotation)),
        y: mix(ankle.y, contact.y - fraction * reach * Math.sin(rotation)),
        z: mix(ankle.z, contact.z + fraction * 2) + 3 * Math.sin(Math.PI * weight),
      };
      leg.toe = {
        x: leg.ankle.x + span * Math.cos(heading),
        y: leg.ankle.y + span * Math.sin(heading),
        z: leg.ankle.z - dz,
      };
      leg.knee = solveKnee(leg.hip, leg.ankle, { pair, side, flex: 0 });
    };

    if (this.kind === 'antenna') {
      rub(0, antenna, -0.5, 0.7);
      return;
    }
    const rear = this.kind === 'rear';
    const contact = { ...rotate([rear ? -16 : 15, 35 + 1.5 * stroke], side, angle), z: 7 };
    rub(rear ? 1 : 0, contact, 2.92, 0.52 + stroke * 0.33);
    rub(rear ? 2 : 1, contact, 0.16, 0.52 + stroke * 0.29);
  }
}

// Pauses run in real seconds, independently of the faster gait clock.
class BeetlePause {
  constructor(kind, duration) {
    this.kind = kind;
    this.duration = duration;
    this.time = 0;
    this.alert = 0;
    this.attention = 0;
    this.flickAt = 1.5 + Math.random() * 3;
    this.side = Math.random() < 0.5 ? -1 : 1;
  }

  advance(dt) {
    this.time += dt;
    this.alert = Math.max(0, this.alert - dt);
    this.attention = Math.min(1, this.attention + dt * 6, this.alert / 0.45);
    if (this.time > this.flickAt + 0.9) {
      this.flickAt = this.time + 2 + Math.random() * 5;
      this.side = Math.random() < 0.5 ? -1 : 1;
    }
  }

  get activity() {
    // Let both antennae settle, and raise them again just before walking.
    const edge = Math.min(this.time, this.duration - this.time);
    const baseline = this.kind === 'rest' ? 0 : 0.55;
    return Math.max(baseline, 1 - edge / 0.4, this.attention);
  }

  get flick() {
    const t = (this.time - this.flickAt) / 0.9;
    return t > 0 && t < 1 ? 0.34 * Math.sin(Math.PI * t) ** 2 * (1 - this.activity) : 0;
  }

  get still() {
    return this.activity === 0 && this.flick === 0;
  }
}

class BeetlePet extends BeetleWalker {
  static fleeDuration = 1.1;

  constructor() {
    super(-1.2);
    this.clicks = 0;
    this.threshold = 3 + Math.floor(Math.random() * 3);
    this.fleeTime = 0;
    this.probing = false;
    this.obstacles = [];
    this.route = [];
    this.plumes = [];
    this.defense = this.groom = this.pause = null;
    this.exploreFor = 3 + Math.random() * 3;
    this.groomSide = Math.random() < 0.5 ? -1 : 1;
    this.groomIndex = 0;
    this.untilStretch = 2 + Math.floor(Math.random() * 2);
    this.bend = 0;
  }

  setSpace(width, height) {
    super.resize(width, height);
    this.screen = this.bounds;
    this.route.length = 0;
  }

  // Distances are measured on the same ground plane as the feet.
  clearance(x, y) {
    let gap = Infinity;
    for (const rect of this.obstacles) {
      gap = Math.min(gap, Math.max(rect.left - x, x - rect.right, rect.top - y, y - rect.bottom));
    }
    return gap;
  }

  freeSpot(near) {
    let best;
    let score = -Infinity;
    for (let i = 0; i < 40; i++) {
      const x = (Math.random() * 2 - 1) * this.limitX;
      const y = (Math.random() * 2 - 1) * this.limitY;
      const gap = this.clearance(x, y);
      if (!near && gap >= 76) return { x, y };
      const distance = near ? Math.hypot(x - near.x, y - near.y) : 0;
      const value = Math.min(gap, 76) * 25 - distance;
      if (value > score) {
        best = { x, y };
        score = value;
      }
    }
    return best;
  }

  // A narrow passage between paragraphs is preferable to walking over text.
  // Keep the cost finite so a dense column can never trap the beetle on one side.
  pathCost(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    const steps = Math.min(120, Math.ceil(length / 18));
    let cost = length;
    for (let i = 1; i <= steps; i++) {
      const gap = this.clearance(a.x + dx * i / steps, a.y + dy * i / steps);
      if (gap < 74) cost += length / steps * (gap < 32 ? 16 : (74 - gap) / 18);
    }
    return cost;
  }

  pathBetween(start, goal) {
    let cost = this.pathCost(start, goal);
    let path = [goal];
    if (cost > Math.hypot(goal.x - start.x, goal.y - start.y) + 35) {
      // Try gaps between sections, then detours around the sides of controls.
      const detour = (a, b) => {
        const total = this.pathCost(start, a) + this.pathCost(a, b) + this.pathCost(b, goal);
        if (total + 20 < cost) {
          cost = total;
          path = [a, b, goal];
        }
      };
      const rows = Math.max(1, Math.min(90, Math.ceil(this.limitY / 10)));
      const cols = Math.max(1, Math.min(90, Math.ceil(this.limitX / 10)));
      for (let i = 0; i <= rows; i++) {
        const y = this.limitY * (2 * i / rows - 1);
        detour({ x: start.x, y }, { x: goal.x, y });
      }
      for (let i = 0; i <= cols; i++) {
        const x = this.limitX * (2 * i / cols - 1);
        detour({ x, y: start.y }, { x, y: goal.y });
      }
    }
    return path;
  }

  travelTo(goal) {
    const path = this.pathBetween(this.position, goal);
    // A long detour around the main column can still run into a floating
    // control. Refine its legs once without continually steering mid-stride.
    this.route = path.length === 1 ? path : path.flatMap((end, i) =>
      this.pathBetween(i ? path[i - 1] : this.position, end));
    this.nextLeg();
  }

  nextLeg() {
    const { x, y } = this.route.shift();
    this.aimAt(x, y);
  }

  updateObstacles(rects) {
    this.obstacles = rects;
    if (this.outside || this.defense || this.fleeTime) return;
    const goal = this.route.at(-1) || this.destination;
    if (goal) {
      this.travelTo(this.clearance(goal.x, goal.y) < 60 ? this.freeSpot(goal) : goal);
    } else if (this.clearance(this.position.x, this.position.y) < 55) {
      this.groom = this.pause = null;
      this.bend = this.rest = 0;
      this.travelTo(this.freeSpot(this.position));
    }
  }

  // Start one canvas radius beyond a random edge. Allow the first stride
  // outside the normal walking bounds, but keep the destination on screen.
  enter(width, height) {
    const fromSide = Math.random() < 0.5;
    const sign = Math.random() < 0.5 ? -1 : 1;
    const along = Math.random() * 2 - 1;
    const rx = width / 2 + 80;
    const ry = (height / 2 + 70) / beetleSprite.pitch;
    const x = fromSide ? sign * rx : along * this.limitX;
    const y = fromSide ? along * this.limitY : sign * ry;
    const depth = 60 + Math.random() * 120;
    const drift = (Math.random() * 2 - 1) * 130;
    const tx = fromSide ? sign * (this.limitX - depth) : this.clamp(x + drift, this.limitX);
    const ty = fromSide ? this.clamp(y + drift, this.limitY) : sign * (this.limitY - depth);
    this.bounds = { x: 0, y: 0, rx, ry };
    this.position = { x, y, angle: Math.atan2(ty - y, tx - x) };
    this.gait = new BeetleGait(this.position);
    this.speed = this.cruiseSpeed;
    this.rest = 0;
    const arrival = { x: tx, y: ty };
    const goal = this.clearance(tx, ty) < 65 ? this.freeSpot(arrival) : arrival;
    this.aimAt(goal.x, goal.y);
  }

  get outside() {
    return Math.abs(this.position.x) > this.limitX || Math.abs(this.position.y) > this.limitY;
  }

  walk(dt) {
    if (this.defense) {
      this.defense.steer(this.position, dt);
      return;
    }
    if (this.groom || this.pause) return;
    if (!this.destination && this.rest <= dt) {
      this.bounds = this.screen;
      // Break up long walks with a short exploratory step and a pause.
      this.probing = !this.probing && Math.random() < 0.38;
      if (this.probing) {
        const heading = this.position.angle + (Math.random() - 0.5) * 1.4;
        const stride = 55 + Math.random() * 65;
        const x = this.clamp(this.position.x + stride * Math.cos(heading), this.limitX);
        const y = this.clamp(this.position.y + stride * Math.sin(heading), this.limitY);
        if (this.clearance(x, y) >= 70) this.aimAt(x, y);
        else this.probing = false;
      }
      if (!this.probing) this.travelTo(this.freeSpot());
    }
    // Start turning before a corner rather than stopping at each waypoint.
    while (this.route.length) {
      const { x, y } = this.destination;
      if (Math.hypot(x - this.position.x, y - this.position.y) >= 14) break;
      this.nextLeg();
    }
    const arriving = this.destination;
    super.walk(dt);
    if (arriving && !this.destination && !this.fleeTime) {
      this.rest = 0;
      if (this.exploreFor > 0) this.pause = new BeetlePause('hesitate', 0.5 + Math.random() * 1.5);
      else if (Math.random() < 0.92) this.beginGroom();
      else this.beginPause();
    }
  }

  drop(x, y) {
    this.route.length = 0;
    this.bounds = this.screen;
    this.probing = false;
    this.position.x = this.clamp(x, this.limitX);
    this.position.y = this.clamp(y, this.limitY);
    this.gait = new BeetleGait(this.position);
    this.speed = this.yawRate = this.fleeTime = this.bend = 0;
    this.defense = this.destination = this.groom = this.pause = null;
    this.rest = 0.45;
    this.exploreFor = 4;
  }

  flee(dx, dy, warning = false) {
    this.pause = null;
    this.warning = warning;
    this.exploreFor = 5;
    // Prefer open space away from the contact, with room for a U-turn.
    const { x, y, angle } = this.position;
    const heading = Math.hypot(dx, dy) < 3 ? angle : Math.atan2(-dy, -dx);
    this.route.length = 0;
    if (!this.outside) this.bounds = this.screen;
    let best = -Infinity;
    for (let i = 0; i < 12; i++) {
      const a = heading + i * Math.PI / 6;
      const tx = this.clamp(x + 360 * Math.cos(a), this.limitX);
      const ty = this.clamp(y + 360 * Math.sin(a), this.limitY);
      const distance = Math.hypot(tx - x, ty - y);
      const score = distance + 115 * Math.cos(a - heading) + 65 * Math.cos(a - angle)
        - (this.pathCost(this.position, { x: tx, y: ty }) - distance);
      if (score > best) {
        best = score;
        this.aimAt(tx, ty);
      }
    }
    this.rest = 0;
    this.fleeTime = BeetlePet.fleeDuration;
  }

  // Only the escape immediately before a discharge carries a warning.
  get warningAge() {
    if (!this.warning || !this.fleeTime) return null;
    return BeetlePet.fleeDuration - this.fleeTime;
  }

  get warningScale() {
    const age = this.warningAge;
    if (age === null || age >= 0.48) return 1;
    // One strong pop, then a smaller dip and a final settling bounce.
    return 1 + 0.46 * Math.exp(-7.3 * age) * Math.sin(Math.PI * age / 0.16);
  }

  startle(dx, dy) {
    if (this.defense) return;
    this.groom = this.pause = null;
    this.probing = false;
    this.bend = 0;
    this.clicks++;
    if (this.clicks < this.threshold) {
      this.flee(dx, dy, this.clicks === this.threshold - 1);
      return;
    }

    this.clicks = 0;
    this.speed = this.yawRate = this.fleeTime = 0;
    this.route.length = 0;
    this.destination = null;
    this.defense = new BeetleDefense(dx, dy);
  }

  // Sugiura, PeerJ 11657, video S1 at 11.2 s. Let the feet settle
  // briefly after locking the target, then release two rapid pulses.
  defend(dt) {
    const attack = this.defense;
    attack.time += dt;
    const recovery = Math.min(1, Math.max(0, (attack.burstAge - 0.15) / 0.23));
    this.bend = attack.bend * (1 - recovery);
    if (attack.burstAge >= 0 && !attack.fired) {
      attack.fired = true;
      this.plumes.push(attack.fire(this.position));
    }
    if (recovery === 1) {
      this.defense = null;
      this.flee(attack.dx, attack.dy);
    }
  }

  beginGroom() {
    // Every six washes reach both antennae and every pair of legs.
    const side = this.groomSide;
    if (this.untilStretch === 0) {
      this.groom = new BeetleGroom(side, 'stretch');
      this.untilStretch = 2 + Math.floor(Math.random() * 3);
    } else {
      this.groom = new BeetleGroom(side, ['front', 'rear', 'antenna'][this.groomIndex % 3]);
      this.groomIndex++;
      this.groomSide *= -1;
      this.untilStretch--;
    }
  }

  beginPause() {
    // Read the visitor's local clock at each stop, including after a timezone change.
    const now = new Date();
    const hour = now.getHours() + now.getMinutes() / 60;
    const night = (1 + Math.cos((hour - 1) * Math.PI / 12)) / 2;
    this.exploreFor = 3 + Math.random() * 2.5 + night;
    if (Math.random() < 0.26 + 0.6 * night) {
      this.pause = new BeetlePause('observe', 2 + Math.random() * 3);
      return;
    }
    const { x, y } = this.position;
    const secluded = Math.min(this.limitX - Math.abs(x), this.limitY - Math.abs(y)) < 125
      && this.clearance(x, y) > 90;
    const long = secluded && Math.random() < 0.25 * (1 - night);
    const duration = long ? 20 + Math.random() * 25 : 5 + Math.random() * 15;
    this.pause = new BeetlePause('rest', duration);
  }

  tick(dt) {
    if (this.defense) {
      this.defend(dt);
    } else if (this.groom) {
      this.groom.time += dt;
      this.bend = this.groom.bend;
      if (this.groom.time >= this.groom.duration) {
        this.groom = null;
        this.beginPause();
      }
    } else if (this.pause) {
      this.pause.advance(dt);
      if (this.pause.still) return;
      if (this.pause.time >= this.pause.duration) this.pause = null;
    } else {
      if (this.destination) this.exploreFor -= dt;
      this.fleeTime = Math.max(0, this.fleeTime - dt);
    }
    super.advance(dt * (1 + 0.75 * Math.min(1, this.fleeTime * 3)));
  }

  paint(ctx, pickup) {
    const { groom, bend } = this;
    const crouch = pickup?.crouch ?? this.defense?.crouch ?? 0;
    return super.draw(ctx, 'walk', { groom, bend, crouch, pickup, pause: this.pause });
  }
}
