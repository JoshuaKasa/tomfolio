// The browser doesn't expose the system pointer bitmap. The two stills
// match the visible bounds and hotspots of the standard Windows pointers.
class BeetleCursor {
  constructor() {
    this.canvas = document.querySelector('.beetle-cursor');
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.translate(this.canvas.width / 2, this.canvas.height / 2);
    this.sheet = new Image();
    this.sheet.src = new URL('cursor.png?v=2', document.currentScript.src);
  }

  get active() {
    return !this.canvas.hidden;
  }

  move({ clientX, clientY }) {
    this.x = clientX;
    this.y = clientY;
    if (this.active) this.place();
  }

  place() {
    this.canvas.style.transform = `translate(${this.x}px, ${this.y}px) translate(-50%, -50%)`;
  }

  reset() {
    this.x = this.y = null;
    this.canvas.hidden = true;
    document.documentElement.classList.remove('is-corroding');
  }

  update(now, plumes, zoom) {
    if (this.x == null || !this.sheet.complete || !this.sheet.naturalWidth) return;
    if (!this.active) {
      const x = (this.x - innerWidth / 2) / zoom;
      const y = (this.y - innerHeight / 2) / zoom;
      const hit = plumes.find(plume => !plume.hitCursor && plume.touches(x, y));
      if (!hit) return;
      const target = document.elementFromPoint(this.x, this.y);
      if (!target) return;
      hit.hitCursor = true;
      this.start = now;
      this.selectPointer(getComputedStyle(target).cursor === 'pointer');
      this.pixels = this.corrosion(hit);
      this.pieces = this.scatter();
      this.rebuilding = false;
      this.place();
      this.canvas.hidden = false;
      document.documentElement.classList.add('is-corroding');
    }

    const time = (now - this.start) / 1000;
    if (time >= 1.76) this.reset();
    else this.draw(time);
  }

  selectPointer(hand) {
    this.row = hand ? 24 : 0;
    this.hotspot = hand ? 6 : 0;
    this.width = hand ? 18 : 12;
    this.height = hand ? 24 : 19;
  }

  // Tint only the opaque parts. No pixel readback, so the effect also
  // works when the portfolio is opened straight from the filesystem.
  tint(color) {
    const mask = document.createElement('canvas');
    mask.width = this.sheet.naturalWidth;
    mask.height = this.sheet.naturalHeight;
    const ctx = mask.getContext('2d');
    ctx.drawImage(this.sheet, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, mask.width, mask.height);
    return mask;
  }

  corrosion(hit) {
    this.ember ??= this.tint('#da931d');
    const pits = Array.from({ length: 8 }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
    }));
    const pixels = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        // Pits spread from random points, starting on the side hit by the jet.
        let distance = Infinity;
        for (const pit of pits) distance = Math.min(distance, Math.hypot(x - pit.x, y - pit.y));
        const along = (x - this.width / 2) * hit.cos + (y - this.height / 2) * hit.sin;
        const burn = 0.07 + 0.035 * distance + 0.01 * along + 0.22 * (1 - y / this.height);
        pixels.push({
          x, y, at: Math.min(0.5, Math.max(0.06, burn) + Math.random() * 0.065),
          vx: hit.cos * 12 + Math.random() * 14 - 7,
          vy: hit.sin * 12 - Math.random() * 14,
        });
      }
    }
    return pixels;
  }

  dissolve(time) {
    const { ctx, sheet, row, hotspot } = this;
    for (const p of this.pixels) {
      const age = (time - p.at) / 0.16;
      if (age >= 1) continue;
      const drift = Math.max(0, age) ** 2;
      ctx.globalAlpha = 1 - Math.max(0, age);
      ctx.drawImage(age < -0.24 ? sheet : this.ember, p.x, row + p.y, 1, 1,
        p.x - hotspot + Math.round(p.vx * drift), p.y + Math.round(p.vy * drift), 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  retarget() {
    // The beetle may have fled. Check what's under the mouse before
    // the first fragments settle into the new pointer.
    const root = document.documentElement;
    const target = document.elementFromPoint(this.x, this.y);
    if (target) {
      root.classList.remove('is-corroding');
      this.selectPointer(getComputedStyle(target).cursor === 'pointer');
      root.classList.add('is-corroding');
    }
    this.rebuilding = true;
  }

  scatter() {
    this.ctx.fillStyle = document.documentElement.dataset.theme === 'dark' ? '#ffe4aa' : '#40678c';
    const pieces = [];
    for (let y = 0; y < 24; y += 2) {
      for (let x = 0; x < 18; x += 2) {
        pieces.push({
          x, y,
          delay: 0.61 + 0.42 * y / 24 + 0.35 * Math.random(),
          duration: 0.19 + 0.17 * Math.random(),
          offsetX: (Math.random() - 0.5) * 460,
          offsetY: (Math.random() - 0.5) * 298,
          bend: (Math.random() - 0.5) * 42,
          size: 1 + Math.floor(Math.random() * 2.4),
        });
      }
    }
    return pieces;
  }

  assemble(time) {
    const { ctx, sheet, row, hotspot } = this;
    const pageX = this.x + scrollX;
    const pageY = this.y + scrollY;
    for (const p of this.pieces) {
      const progress = (time - p.delay) / p.duration;
      if (progress < 0) continue;
      const x = p.x - hotspot;
      if (progress >= 1) {
        ctx.globalAlpha = 1;
        ctx.drawImage(sheet, p.x, row + p.y, 2, 2, x, p.y, 2, 2);
        continue;
      }

      // Anchor each source to the page when it appears. Only the destination
      // follows the pointer, even if it moves mid-flight.
      p.fromX ??= pageX + p.offsetX;
      p.fromY ??= pageY + p.offsetY;
      const dx = p.fromX - pageX - x;
      const dy = p.fromY - pageY - p.y;
      // Faint flecks gather into a short streak and resolve into the
      // original pixels in the final part of the flight.
      for (let i = 8; i >= 0; i--) {
        const t = progress - i * 0.005;
        if (t <= 0) continue;
        const remaining = 1 - t * t;
        const bend = 4 * p.bend * t * (1 - t);
        const left = x + Math.round(dx * remaining);
        const top = p.y + Math.round(dy * remaining + bend);
        ctx.globalAlpha = t ** 1.7 * (i ? (9 - i) / 28 : 1);
        if (t > 0.88) {
          ctx.drawImage(sheet, p.x, row + p.y, 2, 2, left, top, 2, 2);
        } else {
          const size = i ? 1 : p.size;
          ctx.fillRect(left, top, size, size);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  draw(time) {
    const { ctx, canvas } = this;
    ctx.clearRect(-canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height);
    if (time < 0.66) this.dissolve(time);
    if (time >= 0.8 && !this.rebuilding) this.retarget();
    if (time >= 0.61) this.assemble(time);
  }
}
