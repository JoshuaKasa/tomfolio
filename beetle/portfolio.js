(() => {
  const trail = document.querySelector('.beetle-trail');
  const button = trail.querySelector('button');
  const canvas = button.querySelector('canvas');
  const sprayCanvas = trail.querySelector('.beetle-spray');
  const ctx = canvas.getContext('2d');
  const sprayCtx = sprayCanvas.getContext('2d');
  const rendererURL = new URL('renderer.js?v=1', document.currentScript.src);
  const belly = new Image();
  const mist = new Image();
  const vapor = new Image();
  const anger = new Image();
  belly.src = new URL('hanging.png', document.currentScript.src);
  mist.src = new URL('spray.png', document.currentScript.src);
  vapor.src = new URL('vapor.png', document.currentScript.src);
  anger.src = new URL('anger.png', document.currentScript.src);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const pet = new BeetlePet();
  const cursor = new BeetleCursor();
  const { pitch } = beetleSprite;
  let visible = false;
  let zoom = 0;
  let frame;
  let previous;
  let press;
  let swing;
  let dragged = false;
  let lastMouse;
  let stillFrame = false;
  let nextLayoutCheck = 0;
  let renderer;
  let ready = false;
  let pending;
  let sentPlumes = [];

  // Compile the two drop shadows on empty surfaces during startup. Otherwise
  // the first pickup and cursor hit can stall the compositor for several frames.
  function prepareShadows() {
    for (const [name, size] of [['cursor-shadow-sample', 8], ['beetle-shadow-sample', 192]]) {
      const sample = document.createElement('canvas');
      sample.width = sample.height = size;
      sample.className = name;
      sample.style.position = 'fixed';
      sample.style.pointerEvents = 'none';
      sample.style.imageRendering = 'pixelated';
      sample.setAttribute('aria-hidden', 'true');
      const context = sample.getContext('2d');
      context.fillRect(0, 0, 1, 1);
      context.clearRect(0, 0, 1, 1);
      trail.append(sample);
      requestAnimationFrame(() => requestAnimationFrame(() => sample.remove()));
    }
  }

  // Both canvases and the ground plane are centred on the viewport.
  function point(event) {
    return { x: (event.clientX - innerWidth / 2) / zoom, y: (event.clientY - innerHeight / 2) / zoom };
  }

  function place(x, y, scale = 1) {
    const left = Math.round(x * zoom);
    const top = Math.round(y * zoom);
    button.style.transform = `translate(${left}px, ${top}px) scale(${scale})`;
  }

  // Keep the particle surface local to the jets, even on a large display.
  // Allow for the final 46% expansion, sideways spread, lift and the burst cel.
  function sprayArea() {
    if (!pet.plumes.length) return null;
    const cx = innerWidth / 2;
    const cy = innerHeight / 2;
    let left = innerWidth, right = 0, top = innerHeight, bottom = 0;
    for (const plume of pet.plumes) {
      const length = 1.33 * plume.reach;
      const pad = 96 + 0.37 * plume.reach;
      const dx = length * plume.cos;
      const dy = length * plume.sin;
      left = Math.min(left, Math.floor(cx + zoom * (plume.x + Math.min(0, dx) - pad)));
      right = Math.max(right, Math.ceil(cx + zoom * (plume.x + Math.max(0, dx) + pad)));
      top = Math.min(top, Math.floor(cy + zoom * (plume.y + Math.min(0, dy) - pad)));
      bottom = Math.max(bottom, Math.ceil(cy + zoom * (plume.y + Math.max(0, dy) + pad)));
    }
    left = Math.max(0, left);
    top = Math.max(0, top);
    const width = Math.min(innerWidth, right) - left;
    const height = Math.min(innerHeight, bottom) - top;
    if (width <= 0 || height <= 0) return null;
    return { left, top, width, height, x: cx - left, y: cy - top, zoom };
  }

  // Send each random particle layout once. The renderer can sample its
  // trajectory at the exact same time used for cursor hit testing.
  function sprayFrame() {
    const area = sprayArea();
    if (!area) {
      sentPlumes.length = 0;
      return null;
    }
    const { plumes } = pet;
    if (sentPlumes.length !== plumes.length || plumes.some((p, i) => p !== sentPlumes[i])) {
      sentPlumes = plumes.slice();
      area.plumes = sentPlumes;
    }
    area.times = plumes.map(p => p.time);
    return area;
  }

  function showSpray(area, image) {
    if (!area) {
      if (!sprayCanvas.hidden) {
        sprayCanvas.hidden = true;
        sprayCanvas.width = sprayCanvas.height = 1;
      }
      return;
    }
    const { left, top, width, height, x, y } = area;
    if (sprayCanvas.width !== width) sprayCanvas.width = width;
    if (sprayCanvas.height !== height) sprayCanvas.height = height;
    sprayCanvas.style.transform = `translate(${left}px, ${top}px)`;
    sprayCanvas.hidden = false;
    sprayCtx.clearRect(0, 0, width, height);
    if (image) {
      sprayCtx.drawImage(image, 0, 0);
    } else {
      sprayCtx.save();
      sprayCtx.setTransform(zoom, 0, 0, zoom, x, y);
      for (const plume of pet.plumes) beetleSprite.drawSpray(sprayCtx, mist, vapor, plume);
      sprayCtx.restore();
    }
  }

  function startRenderer() {
    if (renderer !== undefined || !window.Worker || !window.OffscreenCanvas || location.protocol === 'file:') return;
    try {
      renderer = new Worker(rendererURL);
    } catch (error) {
      if (error.name !== 'SecurityError') throw error;
      renderer = null;
      return;
    }

    function fallback() {
      renderer.terminate();
      renderer = null;
      ready = false;
      pending = null;
      stillFrame = false;
      if (zoom) draw();
    }

    renderer.onerror = fallback;
    renderer.onmessage = ({ data }) => {
      if (data === 'unavailable') return fallback();
      if (data === 'ready') {
        ready = true;
        return;
      }

      // Present the matching position and pixels together, never a stale pose
      // from before a pickup, resize or synchronous redraw.
      if (!pending.cancelled) {
        const { x, y, age, heading, scale } = pending;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(data.image, 0, 0);
        beetleSprite.drawWarning(ctx, anger, age, heading, false);
        place(x, y, scale);
        showSpray(pending.spray, data.cloud);
      }
      const redraw = pending.redraw;
      data.image.close();
      data.cloud?.close();
      pending = null;
      if (redraw) draw(true);
    };
  }

  function draw(animated = false) {
    // Keep the settled pose on the canvas between antenna movements.
    const still = !swing && !pet.plumes.length && pet.pause?.still;
    if (still && stillFrame) return;
    // Physics keeps advancing even on a busy GPU. Sample the latest pose as
    // soon as the worker finishes, without queuing frames or rendering twice.
    const renderAsync = animated && ready && !swing?.takingOff && !reducedMotion.matches;
    if (pending && renderAsync) {
      pending.redraw = true;
      return;
    }
    if (pending) {
      pending.cancelled = true;
      pending.redraw = false;
    }
    stillFrame = still;
    if (swing) {
      const offset = 1 - swing.leap;
      const x = press.x + swing.offsetX * offset;
      const y = press.y + swing.offsetY * offset;
      if (renderAsync) {
        const { angle, bounce, time, hop } = swing;
        const spray = sprayFrame();
        pending = { x, y, age: null, spray };
        renderer.postMessage({ held: { angle, bounce, time, hop }, spray });
        return;
      }
      place(x, y);
      if (swing.takingOff) pet.paint(ctx, swing);
      else beetleSprite.drawHeld(ctx, belly, swing);
    } else if (renderAsync) {
      const { x, y, angle, legs, time } = pet.pose();
      const { pause, groom, bend } = pet;
      const spray = sprayFrame();
      pending = { x, y, age: pet.warningAge, heading: pet.position.angle, scale: pet.warningScale, spray };
      renderer.postMessage({
        angle, legs, time, spray,
        action: {
          groom, bend, crouch: pet.defense?.crouch ?? 0,
          pause: pause && { side: pause.side, activity: pause.activity, flick: pause.flick },
        },
      });
      return;
    } else {
      const { x, y } = pet.paint(ctx);
      beetleSprite.drawWarning(ctx, anger, pet.warningAge, pet.position.angle, reducedMotion.matches);
      place(x, y, reducedMotion.matches ? 1 : pet.warningScale);
    }
    showSpray(sprayArea());
  }

  function readObstacles() {
    const elements = document.querySelectorAll(
      '.music, .theme-toggle, .intro-heading, .intro-copy p, h2, .entry, .is-open > .entry-detail, '
      + '.contact-copy, .contact-list, .jukebox, .jukebox.is-open .jukebox__selector, .jukebox.is-open .jukebox__vinyl',
    );
    const rects = [];
    for (const element of elements) {
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height || rect.bottom < 0 || rect.top > innerHeight) continue;
      rects.push({
        left: Math.round((rect.left - innerWidth / 2) / zoom),
        right: Math.round((rect.right - innerWidth / 2) / zoom),
        top: Math.round((rect.top - innerHeight / 2) / (zoom * pitch)),
        bottom: Math.round((rect.bottom - innerHeight / 2) / (zoom * pitch)),
      });
    }
    return rects;
  }

  function resize() {
    stillFrame = false;
    const rect = trail.getBoundingClientRect();
    // Measure the layout width before the warning's temporary scale.
    zoom = rect.width ? parseFloat(getComputedStyle(canvas).width) / canvas.width : 0;
    if (!zoom) {
      cursor.reset();
      return;
    }
    startRenderer();
    const spawn = !pet.screen;
    if (spawn && !reducedMotion.matches) prepareShadows();
    pet.setSpace(innerWidth / zoom, innerHeight / zoom);
    const obstacles = readObstacles();
    if (spawn || reducedMotion.matches) {
      pet.obstacles = obstacles;
      if (reducedMotion.matches) {
        const spot = pet.freeSpot();
        pet.drop(spot.x, spot.y);
      } else {
        pet.enter(innerWidth / zoom, innerHeight / zoom);
      }
    } else {
      pet.updateObstacles(obstacles);
    }
    draw();
    syncPlayback();
  }

  function playing() {
    if (!visible || document.hidden || !zoom) return false;
    if (pet.plumes.length || cursor.active) return true;
    if (press) return !!swing && !reducedMotion.matches;
    return !reducedMotion.matches || !!pet.defense || pet.fleeTime > 0;
  }

  function animate(now) {
    const dt = Math.min((now - previous) / 1000, 0.05);
    if (dt > 0) {
      if (pet.plumes.length) pet.plumes = pet.plumes.filter(plume => plume.advance(dt));
      if (swing && !reducedMotion.matches) swing.advance(press, dt);
      else if (!press && (!reducedMotion.matches || pet.defense || pet.fleeTime > 0)) {
        // Track sticky controls, scrolling and opening panels outside the IK loop.
        if (now >= nextLayoutCheck) {
          nextLayoutCheck = now + 180;
          const rects = readObstacles();
          if (rects.length !== pet.obstacles.length || rects.some((r, i) => {
            const old = pet.obstacles[i];
            return r.left !== old.left || r.right !== old.right || r.top !== old.top || r.bottom !== old.bottom;
          })) pet.updateObstacles(rects);
        }
        pet.tick(dt);
      }
      draw(true);
      if (!reducedMotion.matches && (cursor.active || pet.plumes.length)) {
        cursor.update(now, pet.plumes, zoom);
      }
      previous = now;
    }
    if (playing()) frame = requestAnimationFrame(animate);
  }

  function syncPlayback() {
    cancelAnimationFrame(frame);
    lastMouse = null;
    if (!visible || document.hidden || reducedMotion.matches) cursor.reset();
    previous = performance.now();
    if (playing()) frame = requestAnimationFrame(animate);
  }

  function lift() {
    clearTimeout(press.timer);
    dragged = true;
    swing = new BeetleSwing(press, pet.position);
    if (reducedMotion.matches) swing.time = 0.5;
    button.classList.add('is-held');
    canvas.width = canvas.height = 192;
    draw();
    syncPlayback();
  }

  function begin(event) {
    if (press || !event.isPrimary || event.button !== 0) return;
    // Keep focus for keyboard navigation when the beetle is clicked or dragged.
    event.preventDefault();
    if (event.pointerType === 'mouse') cursor.move(event);
    else cursor.reset();
    button.setPointerCapture(event.pointerId);
    dragged = false;
    press = { ...point(event), id: event.pointerId, timer: setTimeout(lift, 180) };
    syncPlayback();
  }

  function move(event) {
    if (event.pointerId !== press?.id) return;
    const target = point(event);
    if (!swing && Math.hypot(target.x - press.x, target.y - press.y) * zoom > 5) lift();
    if (!swing) return;
    Object.assign(press, target);
    if (reducedMotion.matches) draw();
  }

  function release() {
    if (!press) return;
    clearTimeout(press.timer);
    if (swing) {
      pet.drop(press.x, (press.y + 26) / pitch);
      swing = null;
      button.classList.remove('is-held');
      canvas.width = 160;
      canvas.height = 140;
      draw();
    }
    press = null;
    syncPlayback();
  }

  function finish(event) {
    if (event.pointerId !== press?.id) return;
    if (event.type === 'pointerup') move(event);
    release();
  }

  function startle(event) {
    // Don't close an expanded project or count the click after a drag.
    event.stopPropagation();
    if (press || (dragged && event.detail)) return;
    const hit = event.detail ? point(event) : { x: pet.position.x, y: pet.position.y * pitch };
    pet.startle(hit.x - pet.position.x, hit.y / pitch - pet.position.y);
    if (!event.detail) cursor.reset();
    syncPlayback();
  }

  function senseApproach(event) {
    const previous = lastMouse;
    if (previous && event.timeStamp - previous.time < 10) return;
    lastMouse = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    if (!previous || !pet.pause || press || event.buttons || reducedMotion.matches) return;

    // Measure closing speed, so a fast pass alongside the beetle doesn't scare it.
    const dt = event.timeStamp - previous.time;
    if (dt > 150) return;
    const x = innerWidth / 2 + pet.position.x * zoom;
    const y = innerHeight / 2 + pet.position.y * zoom * pitch;
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    const distance = Math.hypot(dx, dy);
    const approach = Math.hypot(previous.x - x, previous.y - y) - distance;
    if (distance > 165 || approach <= 0) return;
    if (distance < 110 && approach / dt > 1.2 && event.target !== button) {
      pet.flee(dx / zoom, dy / (zoom * pitch));
    } else {
      pet.pause.alert = 1.6;
    }
  }

  function trackPointer(event) {
    if (!event.isPrimary || !zoom) return;
    if (event.pointerType === 'mouse') senseApproach(event);
    if (event.pointerType === 'mouse' && (pet.defense || pet.plumes.length || cursor.active)) {
      cursor.move(event);
    }
    if (!pet.defense?.aiming || press) return;
    const target = point(event);
    pet.defense.track(target.x - pet.position.x, target.y / pitch - pet.position.y);
  }

  function start() {
    trail.hidden = false;
    new ResizeObserver(resize).observe(trail);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) release();
      syncPlayback();
    }).observe(trail);

    button.addEventListener('pointerdown', begin);
    button.addEventListener('pointermove', move);
    button.addEventListener('pointerup', finish);
    button.addEventListener('pointercancel', finish);
    button.addEventListener('lostpointercapture', finish);
    button.addEventListener('click', startle);
    button.addEventListener('contextmenu', event => event.preventDefault());
    window.addEventListener('pointermove', trackPointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => cursor.reset());
    window.addEventListener('blur', () => {
      cursor.reset();
      release();
    });
    document.addEventListener('visibilitychange', syncPlayback);
    reducedMotion.addEventListener('change', () => {
      if (reducedMotion.matches && pet.screen && pet.outside) {
        pet.drop(pet.position.x, pet.position.y);
      }
      if (zoom) draw();
      syncPlayback();
    });
  }

  const sprites = [belly, mist, vapor, anger];
  Promise.all([beetleSprite.ready, ...sprites.map(image => image.decode())]).then(start, () => trail.remove());
})();
