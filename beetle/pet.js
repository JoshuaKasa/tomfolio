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
    this.duration = kind === 'stretch' ? 1.16 : 1.65 + Math.random() * 0.45;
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

class BeetlePet extends BeetleWalker {
  static fleeDuration = 1.1;

  constructor() {
    super(-1.2);
    this.clicks = 0;
    this.threshold = 3 + Math.floor(Math.random() * 3);
    this.fleeTime = 0;
    this.probing = false;
    this.plumes = [];
    this.defense = this.groom = null;
    this.nextGroom = 3 + Math.random() * 3;
    this.groomSide = Math.random() < 0.5 ? -1 : 1;
    this.groomIndex = 0;
    this.untilStretch = 2 + Math.floor(Math.random() * 2);
    this.bend = 0;
  }

  // The walker can be carried across the viewport, but chooses resting
  // spots only in the free margin alongside the portfolio.
  setSpace(width, height, home) {
    const previous = this.home;
    const wasHome = !previous || this.bounds === previous;
    const offsetX = previous ? this.position.x - previous.x : (Math.random() * 2 - 1) * home.rx;
    const offsetY = previous ? this.position.y - previous.y : (Math.random() * 2 - 1) * home.ry;
    super.resize(width, height);
    this.screen = this.bounds;
    this.home = home;
    if (wasHome) {
      this.bounds = home;
      this.position.x = home.x + this.clamp(offsetX, home.rx);
      this.position.y = home.y + this.clamp(offsetY, home.ry);
      this.destination = null;
      this.speed = this.yawRate = 0;
      this.gait.moveTo(this.position);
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
    this.aimAt(tx, ty);
  }

  get outside() {
    return Math.abs(this.position.x) > this.limitX || Math.abs(this.position.y) > this.limitY;
  }

  walk(dt) {
    if (this.defense) {
      this.defense.steer(this.position, dt);
      return;
    }
    if (!this.destination && this.rest <= dt) {
      const { x, y, rx, ry } = this.home;
      const atHome = Math.abs(this.position.x - x) <= rx && Math.abs(this.position.y - y) <= ry;
      this.bounds = atHome ? this.home : this.screen;
      // Break up long walks with a short exploratory step and a pause.
      this.probing = this.bounds === this.home && !this.probing && Math.random() < 0.38;
      if (this.probing) {
        const heading = this.position.angle + (Math.random() - 0.5) * 1.4;
        const stride = 55 + Math.random() * 65;
        this.aimAt(
          x + this.clamp(this.position.x - x + stride * Math.cos(heading), rx),
          y + this.clamp(this.position.y - y + stride * Math.sin(heading), ry),
        );
      } else {
        this.aimAt(x + (Math.random() * 2 - 1) * rx * 0.9, y + (Math.random() * 2 - 1) * ry * 0.9);
      }
    }
    const arriving = this.probing && this.destination;
    super.walk(dt);
    if (arriving && !this.destination) this.rest = 0.25 + 0.35 * Math.random();
  }

  drop(x, y) {
    this.bounds = this.screen;
    this.probing = false;
    this.position.x = this.clamp(x, this.limitX);
    this.position.y = this.clamp(y, this.limitY);
    this.gait = new BeetleGait(this.position);
    this.speed = this.yawRate = this.fleeTime = this.bend = 0;
    this.defense = this.destination = this.groom = null;
    this.rest = 0.45;
    this.nextGroom = 4;
  }

  flee(dx, dy) {
    // Prefer open space away from the contact, with room for a U-turn.
    const { x, y, angle } = this.position;
    const heading = Math.hypot(dx, dy) < 3 ? angle : Math.atan2(-dy, -dx);
    const left = Math.min(x, this.home.x - this.home.rx);
    if (!this.outside) this.bounds = this.screen;
    let best = -Infinity;
    for (let i = 0; i < 12; i++) {
      const a = heading + i * Math.PI / 6;
      const tx = this.clamp(x + 360 * Math.cos(a), this.limitX);
      const ty = this.clamp(y + 360 * Math.sin(a), this.limitY);
      const score = Math.hypot(tx - x, ty - y) + 115 * Math.cos(a - heading)
        + 65 * Math.cos(a - angle) - Math.max(0, left - tx);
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
    if (this.clicks !== this.threshold - 1 || !this.fleeTime) return null;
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
    this.groom = null;
    this.probing = false;
    this.bend = 0;
    this.nextGroom = 5;
    this.clicks++;
    if (this.clicks < this.threshold) {
      this.flee(dx, dy);
      return;
    }

    this.clicks = 0;
    this.speed = this.yawRate = this.fleeTime = 0;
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
    this.nextGroom = 3 + Math.random() * 4;
  }

  tick(dt) {
    if (this.defense) {
      this.defend(dt);
    } else if (this.groom) {
      this.groom.time += dt;
      this.bend = this.groom.bend;
      if (this.groom.time >= this.groom.duration) this.groom = null;
    } else {
      this.nextGroom -= dt;
      this.fleeTime = Math.max(0, this.fleeTime - dt);
      if (this.nextGroom <= 0 && !this.destination && !this.speed) this.beginGroom();
    }
    if (this.groom) this.rest = 0.25;
    super.advance(dt * (1 + 0.75 * Math.min(1, this.fleeTime * 3)));
  }

  paint(ctx, pickup) {
    const { groom, bend } = this;
    const crouch = pickup?.crouch ?? this.defense?.crouch ?? 0;
    return super.draw(ctx, 'walk', { groom, bend, crouch, pickup });
  }
}
