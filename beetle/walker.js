// Shared movement for the portfolio and the interactive sprite demo.
// Positions and contacts use the sprite's ground plane, before projection.
class BeetleWalker {
  static baseSpeed = 62;

  constructor(angle = 0.55) {
    this.position = { x: 0, y: 0, angle };
    this.gait = new BeetleGait(this.position);
    this.speed = 0;
    this.yawRate = 0;
    this.destination = null;
    this.rest = 0.8;
    this.elapsed = 0;
    this.scale = 1;
    this.cruiseSpeed = BeetleWalker.baseSpeed;
  }

  clamp(value, limit) {
    return Math.max(-limit, Math.min(value, limit));
  }

  resize(width, height, scale = 1) {
    const ratio = this.scale / scale;
    const previousSpeed = this.cruiseSpeed;
    this.scale = scale;
    this.tempo = Math.sqrt(4 / scale);
    // Compensate for both the animation clock and the canvas zoom.
    const screenSpeed = 4 * BeetleWalker.baseSpeed * (1 + (4 - scale) / 20);
    this.cruiseSpeed = screenSpeed / (scale * this.tempo);
    this.speed *= this.cruiseSpeed / previousSpeed;
    this.limitX = Math.max(0, width / (2 * scale) - 76);
    this.limitY = Math.max(0, (height / (2 * scale) - 60) / beetleSprite.pitch);
    this.bounds = { x: 0, y: 0, rx: this.limitX, ry: this.limitY };

    // Keep a planted foot and any chosen destination in place on zoom.
    const { position, destination } = this;
    position.x = this.clamp(position.x * ratio, this.limitX);
    position.y = this.clamp(position.y * ratio, this.limitY);
    this.gait.moveTo(position);
    if (destination) {
      destination.x = this.clamp(destination.x * ratio, this.limitX);
      destination.y = this.clamp(destination.y * ratio, this.limitY);
    }
  }

  // Prefer the inside of the field for a U-turn when either direction is possible.
  aimAt(x, y) {
    x = this.clamp(x, this.limitX);
    y = this.clamp(y, this.limitY);
    const { position, bounds } = this;
    const delta = Math.atan2(y - position.y, x - position.x) - position.angle;
    const error = Math.atan2(Math.sin(delta), Math.cos(delta));
    const side = (position.x - bounds.x) * Math.sin(position.angle) - (position.y - bounds.y) * Math.cos(position.angle);
    const direction = Math.abs(error) > 2.45 && Math.abs(side) > 8 ? Math.sign(side) : 0;
    this.destination = { x, y, direction };
  }

  walk(dt) {
    if (!this.destination) {
      this.rest -= dt;
      if (this.rest > 0) return;
      this.aimAt((Math.random() * 2 - 1) * this.limitX * 0.9, (Math.random() * 2 - 1) * this.limitY * 0.9);
    }
    const dx = this.destination.x - this.position.x;
    const dy = this.destination.y - this.position.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 1.5) {
      this.rest = 0.35 + Math.random() * 0.85;
      this.speed = 0;
      this.yawRate = 0;
      this.destination = null;
      return;
    }

    const delta = Math.atan2(dy, dx) - this.position.angle;
    let turn = Math.atan2(Math.sin(delta), Math.cos(delta));
    if (Math.abs(turn) < 1.8) this.destination.direction = 0;
    if (this.destination.direction && Math.sign(turn) !== this.destination.direction) {
      turn += this.destination.direction * Math.PI * 2;
    }

    // Follow an arc around the inside middle foot. Tighten it near a goal or
    // boundary so a close target never ends up inside an unreachable circle.
    const response = 1 - Math.exp(-dt * 12);
    this.yawRate += (this.clamp(turn * 4, 1.5) - this.yawRate) * response;
    const heading = this.position.angle + this.yawRate * dt / 2;
    const c = Math.cos(heading);
    const s = Math.sin(heading);
    const { x, y, rx, ry } = this.bounds;
    const roomX = (rx - Math.sign(c) * (this.position.x - x)) / Math.max(0.001, Math.abs(c));
    const roomY = (ry - Math.sign(s) * (this.position.y - y)) / Math.max(0.001, Math.abs(s));
    const radius = Math.min(32, distance * 0.33, Math.min(roomX, roomY) * 0.65);
    const cruise = this.cruiseSpeed * Math.max(0, Math.cos(turn)) ** 3;
    const target = Math.min(distance * 4, Math.max(cruise, Math.abs(this.yawRate) * radius));
    this.speed += (target - this.speed) * response;
    this.position.angle += this.yawRate * dt;
    this.position.x = x + this.clamp(this.position.x - x + c * this.speed * dt, rx);
    this.position.y = y + this.clamp(this.position.y - y + s * this.speed * dt, ry);
  }

  advance(dt, mode = 'walk') {
    // Keep the short swing phases independent of display refresh rate.
    const duration = dt * (mode === 'stack' ? 1 : this.tempo);
    const steps = Math.ceil(duration * 120 * Math.max(1, this.cruiseSpeed / BeetleWalker.baseSpeed));
    const step = duration / steps;
    for (let i = 0; i < steps; i++) {
      this.elapsed += step;
      if (mode === 'walk') {
        this.walk(step);
      } else if (mode === 'turn') {
        this.position.angle += step * 0.8;
      } else {
        this.position.angle = 0.18 * Math.sin(this.elapsed);
      }
      if (mode !== 'stack') {
        // Use some of the extra speed for a longer stride before increasing cadence.
        const run = Math.min(1, Math.max(0, (this.speed - BeetleWalker.baseSpeed) / 80));
        this.gait.update(this.position, step * Math.max(1, this.speed / BeetleWalker.baseSpeed), run);
      }
    }
  }

  pose() {
    // Snap the body and planted feet to the same pixel grid.
    const { pitch } = beetleSprite;
    const x = Math.round(this.position.x);
    const y = Math.round(this.position.y * pitch);
    const angle = this.position.angle + this.gait.sway;
    const legs = this.gait.pose({ x, y: y / pitch, angle });
    return { x: x * this.scale, y: y * this.scale, angle, legs, time: this.elapsed };
  }

  draw(ctx, mode = 'walk', action) {
    const { x, y, angle, legs, time } = this.pose();
    beetleSprite.draw(ctx, angle, legs, time, mode, action);
    return { x, y };
  }
}
