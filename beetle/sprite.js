// All artwork lives in the PNGs. The camera projects the ground plane and
// offsets each horizontal sprite slice by its height above that plane.
const beetleSprite = (() => {
  const pitch = 0.76;
  const rise = Math.sqrt(1 - pitch * pitch);
  const source = globalThis.document?.currentScript.src ?? location.href;
  let skin, body, parts;

  async function loadSprite(file) {
    const url = new URL(file, source);
    if (!globalThis.document) {
      const response = await fetch(url);
      return createImageBitmap(await response.blob());
    }
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  }

  // The three upper shell slices carry the surface colour from body.png.
  // This keeps repainting the dorsal sprite independent of the side walls.
  const caps = globalThis.document ? document.createElement('canvas') : new OffscreenCanvas(96, 96);
  const ready = Promise.all(['body.png', 'body-stack.png', 'parts.png'].map(loadSprite)).then(images => {
    [skin, body, parts] = images;
    caps.width = 96;
    caps.height = 96;
    const ctx = caps.getContext('2d');
    ctx.drawImage(body, 0, 256, 96, 96, 0, 0, 96, 96);
    ctx.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 3; i++) ctx.drawImage(skin, 0, i * 32);
  });

  function bodySlice(ctx, c, s, z, offset, bend) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(0.5, 0.5 - Math.round(offset));
    ctx.transform(c, s * pitch, -s, c * pitch, 0, 0);
    const sheet = z === 7 ? skin : z >= 8 ? caps : body;
    const row = z === 7 ? 0 : (z >= 8 ? z - 8 : z) * 32;
    paintBody(ctx, sheet, row, bend);
    ctx.restore();
  }

  function paintBody(ctx, sheet, row, bend) {
    if (bend) {
      // Flex the rear stack at the waist while the thorax and feet brace.
      ctx.drawImage(sheet, 59, row, 37, 32, 10.5, -16.5, 37, 32);
      ctx.translate(11.5, 0);
      ctx.rotate(bend);
      ctx.drawImage(sheet, 0, row, 61, 32, -60, -16.5, 61, 32);
    } else {
      ctx.drawImage(sheet, 0, row, 96, 32, -48.5, -16.5, 96, 32);
    }
  }

  // Each column in parts.png is a joint-to-joint sprite. The rows contain
  // its shadow, underside, main colour and raised highlight respectively.
  const femur = { column: 0, width: 4.5, depth: 1.5 };
  const tibia = { column: 1, width: 3.6, depth: 1 };
  const tarsus = { column: 2, width: 2.8, depth: 0.7 };
  const antenna = { column: 3, width: 1.8, depth: 0.55 };

  // The three layers of a link share the same projection and rotation.
  function projectSegment(part, a, b, projection = pitch, elevation = rise) {
    const dx = b.x - a.x;
    const dy = (b.y - a.y) * projection - (b.z - a.z) * elevation;
    return {
      part, x: a.x, y: a.y * projection - a.z * elevation,
      angle: Math.atan2(dy, dx), length: Math.hypot(dx, dy),
    };
  }

  function segmentSlice(ctx, { part, x, y, angle, length }, row, offset) {
    const pad = Math.min(1.5, part.width / 3);
    ctx.save();
    ctx.translate(x, y - offset);
    ctx.rotate(angle);
    ctx.drawImage(parts, part.column * 32 + 1, row * 12 + 1, 30, 10,
      -pad, -part.width / 2, length + 2 * pad, part.width);
    ctx.restore();
  }

  function appendages(angle, legs, time, groom, pause) {
    const segments = [];
    let contact;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const local = (u, v, z) => ({ x: c * u - s * v, y: s * u + c * v, z });
    const activity = pause?.activity ?? 1;
    for (const sign of [-1, 1]) {
      const flick = pause?.side === sign ? pause.flick : 0;
      const sweep = activity * (0.24 * Math.sin(time * 4.1 + sign) + 0.16 * Math.cos(time * 7.3));
      let forward = 38;
      let side = 4;
      let tip = local(forward, sign * side, 12);
      const comb = groom?.side === sign ? groom.comb : 0;
      const brush = comb ? 4.7 + 1.65 * groom.stroke : 0;
      for (let i = 0; i < 9; i++) {
        const bend = 1.25 + sweep - i * 0.16 + activity * 0.18 * Math.sin(time * 5 - i * 0.6 + sign)
          + flick * (0.45 + i * 0.12)
          + comb * (0.18 + i * 0.24);
        forward += Math.cos(bend) * 4.4;
        side += Math.sin(bend) * 4.4;
        const next = local(forward, sign * side, 12 + 2 * Math.sin(i * 0.6));
        if (comb && i === Math.floor(brush)) {
          // Pull the antenna through the forefoot one segment at a time.
          const mix = (a, b) => a + (b - a) * (brush - i);
          contact = { x: mix(tip.x, next.x), y: mix(tip.y, next.y), z: mix(tip.z, next.z) };
        }
        segments.push([antenna, tip, next]);
        tip = next;
      }
    }
    if (groom?.weight) groom.pose(legs, angle, contact);
    for (const { hip, knee, ankle, toe } of legs) {
      segments.push([femur, hip, knee], [tibia, knee, ankle], [tarsus, ankle, toe]);
    }
    return segments;
  }

  // Keep the feet planted while the body shifts over them. Once airborne
  // the legs tuck towards the body and rotate together with the shell.
  function brace(legs, angle, bend, crouch, leap) {
    for (const [i, leg] of legs.entries()) {
      const pair = legPairs[Math.floor(i / 2)];
      const side = i % 2 ? 1 : -1;
      const { hip, ankle, toe } = leg;
      if (pair.hind && bend) {
        const pivot = rotate([11.5, 0], 1, angle);
        const offset = rotate([hip.x - pivot.x, hip.y - pivot.y], 1, bend * 0.55);
        hip.x = pivot.x + offset.x;
        hip.y = pivot.y + offset.y;
      }
      hip.z -= 4 * crouch;
      for (const foot of [ankle, toe]) {
        foot.x += (hip.x - foot.x) * leap * 0.22;
        foot.y += (hip.y - foot.y) * leap * 0.22;
        foot.z += leap * 5;
      }
      leg.knee = solveKnee(hip, ankle, { pair, side, flex: 0 });
    }
  }

  function drawShadow(ctx, angle, segments, bend) {
    ctx.save();
    ctx.translate(1, 1);
    ctx.globalAlpha = 0.09;
    for (const [part, a, b] of segments) {
      if (part !== antenna) segmentSlice(ctx, projectSegment(part, a, b, pitch, 0), 0, 0);
    }
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.19;
    ctx.scale(1, pitch);
    ctx.rotate(angle);
    if (bend) paintBody(ctx, body, 224, bend);
    else ctx.drawImage(body, 0, 224, 96, 32, -48, -16, 96, 32);
    ctx.restore();
  }

  function draw(ctx, angle, legs, time, mode, action) {
    const { width, height } = ctx.canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2, height / 2 + 8);
    if (mode === 'sprite') {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(skin, -48, -24);
      ctx.restore();
      return;
    }

    // Sample fine highlights on diagonal links, but keep the shell pixelated.
    ctx.imageSmoothingEnabled = true;
    const spread = mode === 'stack';
    const { bend = 0, crouch = 0, pickup } = action || {};
    const leap = pickup?.leap ?? 0;
    if (bend || crouch || leap) brace(legs, angle, bend, crouch, leap);
    const segments = appendages(angle, legs, time, action?.groom, action?.pause);
    if (!spread && !leap) drawShadow(ctx, angle, segments, bend);
    if (leap) {
      const turn = -Math.PI / 2 - angle;
      ctx.translate(0, -8 - 19 * leap);
      ctx.rotate(Math.atan2(Math.sin(turn), Math.cos(turn)) * leap ** 2);
      ctx.translate(0, 8);
    }
    const slices = [];
    for (let i = 0; i < 11; i++) {
      const gap = spread ? [-19, 3, 25, 45][Math.floor(i / 3)] : 0;
      const z = 7 + i - 4 * crouch;
      slices.push({ z, row: i, offset: z * rise + gap, segment: null });
    }
    for (const [part, a, b] of segments) {
      const segment = projectSegment(part, a, b);
      for (let row = 1; row <= 3; row++) {
        const lift = (row - 2) * part.depth;
        const offset = lift * rise - (spread ? 19 : 0);
        const z = spread ? 6 : (a.z + b.z) / 2 + lift;
        slices.push({ z, row, offset, segment });
      }
    }
    slices.sort((a, b) => a.z - b.z);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    for (const { row, offset, segment } of slices) {
      if (segment) segmentSlice(ctx, segment, row, offset);
      else bodySlice(ctx, c, s, row, offset, bend);
    }
    ctx.restore();
  }

  // The ventral sprite hangs from the thorax. Each distal joint lags
  // behind its parent and tends towards gravity as the body swings.
  function drawHeld(ctx, belly, { angle, bounce, time, hop = 0 }) {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.save();
    ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2 + bounce + hop);
    ctx.rotate(angle);
    ctx.imageSmoothingEnabled = true;
    function link(part, start, length, tilt) {
      const end = { x: start.x + Math.sin(tilt) * length, y: start.y + Math.cos(tilt) * length, z: 0 };
      const segment = projectSegment(part, start, end, 1);
      for (let row = 1; row <= 3; row++) {
        segmentSlice(ctx, segment, row, (row - 2) * part.depth * 0.65);
      }
      return end;
    }

    for (const side of [-1, 1]) {
      let tip = { x: side * 4, y: -15, z: 0 };
      for (let i = 0; i < 9; i++) {
        const curl = 2.45 - 0.3 * i + 0.12 * Math.sin(time * 4 + side + i / 3);
        tip = link(antenna, tip, 4.2, side * curl + angle * i / 10);
      }
      for (const [i, pair] of legPairs.entries()) {
        const hip = { x: side * [4, 6, 9][i], y: [0, 11, 23][i], z: 0 };
        const phase = time * 4.8 + i * 1.7 + side;
        const flex = 0.12 * Math.sin(phase) + bounce * 0.04 - hop * 0.008;
        const knee = link(femur, hip, pair.femur, side * (1.96 - i * 0.48 + flex) + angle * 0.2);
        const ankle = link(tibia, knee, pair.tibia, side * (0.36 - i * 0.24 - flex) + angle * 0.72);
        const toe = Math.hypot(...pair.toe);
        link(tarsus, ankle, toe, angle - side * (0.46 + 0.22 * Math.cos(phase)));
      }
    }
    ctx.imageSmoothingEnabled = false;
    for (let layer = 2; layer >= 0; layer--) {
      ctx.drawImage(belly, -16 + Math.round(layer * Math.sin(angle)), -18 + layer);
    }
    ctx.restore();
  }

  function drawWarning(ctx, mark, age, angle, reducedMotion) {
    if (age === null || age >= 0.74) return;
    const { width, height } = ctx.canvas;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (!reducedMotion && age < 0.23) {
      // Tint only the existing sprite, using the red ink of the mark.
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = 0.82 * Math.min(1, (0.23 - age) / 0.16);
      ctx.drawImage(mark, 8, 2, 1, 1, 0, 0, width, height);
      ctx.globalCompositeOperation = 'source-over';
    }
    const pop = !reducedMotion && age < 0.14;
    const size = pop ? (age < 0.05 ? 16 : 30) : 24;
    const x = width / 2 + 29 * Math.cos(angle) + 22 * Math.sin(angle);
    const y = height / 2 - 45 + 3 * Math.sin(angle);
    ctx.globalAlpha = Math.min(1, (0.74 - age) / 0.14);
    ctx.drawImage(mark, Math.round(x - size / 2), Math.round(y - size / 2), size, size);
    ctx.restore();
  }

  function drawSpray(ctx, sheet, vapor, { x, y, angle, time, particles, pulses }) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(x, y);
    ctx.rotate(angle);
    for (const p of particles) {
      if (!p.opacity) continue;
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y));
      ctx.globalAlpha = p.opacity;
      const size = p.size;
      if (p.drop) {
        ctx.drawImage(sheet, 66, 42, 9, 10, -size / 2, -size / 2, size, size);
      } else {
        // The second cel breaks the first one into thin, disconnected wisps.
        const height = Math.round(size * 20 / 32);
        ctx.rotate(p.spread * 2);
        if (p.spread < 0) ctx.scale(1, -1);
        if (p.erosion < 1) {
          ctx.globalAlpha = p.opacity * (1 - p.erosion);
          ctx.drawImage(vapor, 0, 0, 32, 20, -size / 2, -height / 2, size, height);
        }
        if (p.erosion > 0) {
          ctx.globalAlpha = p.opacity * p.erosion;
          ctx.drawImage(vapor, 0, 20, 32, 20, -size / 2, -height / 2, size, height);
        }
      }
      ctx.restore();
    }
    for (const delay of pulses) {
      const age = time - delay;
      if (age < 0 || age > 0.22) continue;
      const size = Math.round(44 + 80 * Math.min(1, age * 10));
      ctx.globalAlpha = Math.min(1, (0.22 - age) * 9);
      ctx.drawImage(sheet, age < 0.08 ? 0 : 96, 0, 96, 96,
        Math.round(-size * 0.07), Math.round(-size * 0.54), size, size);
    }
    ctx.restore();
  }

  return { pitch, draw, drawHeld, drawWarning, drawSpray, loadSprite, ready };
})();
