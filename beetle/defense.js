// The legs steer the thorax, the waist flexes, and the terminal jet can
// swivel independently, including forwards over the beetle's back.
class BeetleDefense {
  static trackingTime = 0.46;
  static lockTime = 0.12;
  static pulseGap = 0.105;

  constructor(dx, dy) {
    this.time = this.bend = this.turn = 0;
    this.track(dx, dy);
  }

  get aiming() {
    return this.time < BeetleDefense.trackingTime;
  }

  get burstAge() {
    return this.time - BeetleDefense.trackingTime - BeetleDefense.lockTime;
  }

  get crouch() {
    // Brace, then release the weight in two beats with the pulses.
    if (this.burstAge < 0) return Math.min(0.9, this.time * 2);
    const t = this.burstAge / (2 * BeetleDefense.pulseGap);
    return t < 1 ? 0.9 * (1 - t) * Math.cos(t * 2 * Math.PI) ** 2 : 0;
  }

  track(dx, dy) {
    if (!this.aiming) return;
    this.dx = dx;
    this.dy = dy;
  }

  // Solve the abdominal chain from tip to root in the ground plane.
  // Limit flex at the waist, then take up the residual yaw by stepping
  // around the planted feet. Close contacts need only the tip to swivel.
  steer(position, dt) {
    if (!this.aiming) return;
    const { angle } = position;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const back = -this.dx * c - this.dy * s;
    const across = this.dx * s - this.dy * c;
    const waist = Math.atan2(across, back + 11.5);
    const close = Math.hypot(back, across) < 45;
    const side = Math.sign(Math.abs(across) < 3 ? this.bend : across) || 1;
    const flex = close ? side * 0.29 : Math.max(-0.4, Math.min(0.4, waist));
    this.bend += (flex - this.bend) * (1 - Math.exp(-dt * 10));

    const tailBack = 55 * Math.cos(this.bend) - 11.5;
    const tailAcross = 55 * Math.sin(this.bend);
    const error = Math.atan2(tailBack * across - tailAcross * back, tailBack * back + tailAcross * across);
    const rate = close ? 0 : Math.max(-2, Math.min(2, error * 3.8));
    this.turn += (rate - this.turn) * (1 - Math.exp(-dt * 14));
    position.angle += this.turn * dt;
  }

  fire({ angle, x, y }) {
    const { pitch } = beetleSprite;
    const offset = rotate([11.5 - 55 * Math.cos(this.bend), -55 * Math.sin(this.bend)], 1, angle);
    const dx = this.dx - offset.x;
    const dy = (this.dy - offset.y) * pitch;
    const distance = Math.hypot(dx, dy);
    const direction = distance ? Math.atan2(dy, dx) : angle + Math.PI + this.bend;
    return new BeetlePlume(x + offset.x, (y + offset.y) * pitch, direction, distance);
  }
}

// Liquid beads outrun the mist. The spray widens as the particles
// separate, while each individual wisp keeps its original size.
class BeetlePlume {
  constructor(x, y, angle, distance) {
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.time = 0;
    this.sin = Math.sin(angle);
    this.cos = Math.cos(angle);
    this.pulses = [0, BeetleDefense.pulseGap];
    this.particles = [];
    this.reach = Math.min(400, Math.max(220, distance + 36));
    const drops = 14;
    const wisps = 66;
    for (const delay of this.pulses) {
      for (let i = 0; i < drops + wisps; i++) {
        const drop = i < drops;
        const life = drop ? 0.38 + Math.random() * 0.38 : 1.25 + Math.random() * 0.65;
        // Distribute the mist along the jet, with more mass near its head.
        const band = drop ? 0 : Math.sqrt((i - drops + Math.random()) / wisps);
        const travel = this.reach * (drop ? 0.68 + Math.random() * 0.44 : 0.23 + band * 0.8);
        this.particles.push({
          drop, life, travel,
          // Keep the original 22 wisps per pulse until the jet breaks up.
          diffuse: !drop && (i - drops) % 3 !== 0,
          delay: delay + Math.random() * 0.078,
          spread: (Math.random() + Math.random() - 1) * (drop ? 0.17 : 0.13),
          curl: 16 * band ** 3,
          lift: 7 + 12 * Math.random(),
          size: Math.round(drop ? 3 + Math.random() * 6 : 36 + Math.random() * 18),
          x: 0, y: 0, erosion: 0, opacity: 0,
        });
      }
    }
  }

  touches(x, y) {
    // Test the pointer in the same rotated space as the visible droplets.
    const dx = x - this.x;
    const dy = y - this.y;
    const along = dx * this.cos + dy * this.sin;
    const across = dy * this.cos - dx * this.sin;
    return this.particles.some(p => {
      if (p.opacity < 0.16) return false;
      const rx = p.size * 0.45 + 4;
      const ry = p.drop ? rx : rx * 0.63;
      return ((along - p.x) / rx) ** 2 + ((across - p.y) / ry) ** 2 <= 1;
    });
  }

  advance(dt) {
    this.time += dt;
    let active = false;
    for (const p of this.particles) {
      const t = this.time - p.delay;
      if (t < p.life) active = true;
      if (t <= 0 || t >= p.life) {
        p.opacity = 0;
        continue;
      }
      const progress = t / p.life;
      const fade = Math.min(1, t * 14) * (1 - progress * progress);
      const forward = p.travel * (1 - Math.exp(-t * (p.drop ? 5 : 3.6)));
      // Resolve gravity and buoyancy in screen space, even for a vertical jet.
      const vertical = p.drop ? 42 * t * t : -p.lift * t * t / (0.3 + t);
      p.x = forward + vertical * this.sin;
      p.y = forward * p.spread + vertical * this.cos;
      if (p.drop) {
        p.opacity = fade * 0.96;
        continue;
      }

      // The leading edge rolls outwards and brakes. Limit it to one
      // partial turn so the thinning mist never starts orbiting in place.
      const roll = 2.4 * (1 - Math.exp(-2.8 * Math.max(0, t - 0.12)));
      p.x -= p.curl * (1 - Math.cos(roll));
      p.y += Math.tanh(18 * p.spread) * p.curl * Math.sin(roll);

      // Spread the mist along and across the jet after the two pulses.
      // Fill the gaps with fine droplets instead of inflating the artwork.
      const expansion = 1 - Math.exp(-5 * Math.max(0, t - 0.22) ** 2);
      p.x += (forward - 0.4 * this.reach) * 0.46 * expansion;
      p.y += forward * p.spread * 1.65 * expansion;
      p.erosion = Math.min(1, Math.max(0, (progress - 0.14) / 0.56));
      const density = p.diffuse ? expansion : 1;
      p.opacity = fade * density * (0.8 - 0.35 * progress) * (1 - 4 * Math.abs(p.spread));
    }
    return active;
  }
}
