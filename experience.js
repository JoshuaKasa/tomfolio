(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const template = document.getElementById('work-pass');

  function suspend(pass) {
    const strap = pass.querySelector('.work-pass__strap');
    const card = pass.querySelector('.work-pass__card');
    const employer = pass.closest('.employer');
    let angle = 0, speed = 0;
    let roll = 0, spin = 0;
    let stretch = 0, velocity = 0;
    let grip;
    let frame;
    let previous;

    function tick(now) {
      frame = null;
      if (reducedMotion.matches || !employer.classList.contains('is-open')) {
        angle = speed = roll = spin = stretch = velocity = 0;
        grip = null;
        pass.classList.remove('is-stretched');
        strap.style.removeProperty('--extension');
        strap.style.transform = card.style.transform = '';
        return;
      }

      const length = strap.offsetTop + strap.offsetHeight;
      const room = Math.max(0, (pass.clientWidth - card.offsetWidth) / 2 - 2);
      const dt = Math.min((now - previous) / 1000, 0.05);
      previous = now;
      const steps = Math.max(1, Math.ceil(dt * 120));
      const step = dt / steps;
      for (let i = 0; i < steps; i++) {
        // Follow the hand closely, then let the strap spring past its resting length.
        const spring = grip ? 1600 * (grip.pull - stretch) - 72 * velocity : -280 * stretch - 13 * velocity;
        velocity += spring * step;
        stretch += velocity * step;

        // Gravity pulls the strap back to vertical. The card hangs from
        // the moving clip and lags behind when the strap changes direction.
        const radius = length + stretch;
        const limit = Math.min(0.55, room / radius);
        const clamp = value => Math.max(-limit, Math.min(limit, value));
        const pull = grip ? 460 * (clamp(grip.targetX / radius) - angle) - 33 * speed : 0;
        const acceleration = pull - 74 * Math.sin(angle) - 2.8 * speed;
        speed += acceleration * step;
        angle = clamp(angle + speed * step);
        spin += (-120 * Math.sin(roll) - 4.8 * spin - 0.38 * acceleration) * step;
        roll += spin * step;
      }

      if (!grip && Math.abs(stretch) < 0.05 && Math.abs(velocity) < 0.5) stretch = velocity = 0;
      const moving = Math.abs(speed) + Math.abs(spin) + Math.abs(angle) + Math.abs(roll) > 0.003;
      if (!moving && !grip) angle = speed = roll = spin = 0;
      const x = (length + stretch) * Math.sin(angle);
      const y = (length + stretch) * Math.cos(angle) - length;
      const lean = Math.max(-room, Math.min(room, x + roll * card.offsetHeight));
      const rotation = (x - lean) / card.offsetHeight;
      // Limit foreshortening of the small print during quick reversals.
      const twist = Math.max(-0.1, Math.min(0.1, speed * 0.025));
      pass.classList.toggle('is-stretched', stretch > 0);
      strap.style.setProperty('--extension', `${stretch}px`);
      strap.style.transform = `rotate(${-angle}rad)`;
      card.style.transform = `translate(${x}px, ${y}px) rotate(${rotation}rad) rotateY(${twist}rad)`;
      if (moving || grip || stretch || velocity) frame = requestAnimationFrame(tick);
    }

    function nudge(impulse) {
      if (reducedMotion.matches) return;
      speed = Math.max(-4, Math.min(4, speed + impulse));
      if (frame == null) {
        previous = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }

    card.addEventListener('pointerdown', event => {
      if (reducedMotion.matches || !event.isPrimary || event.button !== 0) return;
      card.setPointerCapture(event.pointerId);
      const length = strap.offsetTop + strap.offsetHeight;
      const targetX = angle * (length + stretch);
      grip = {
        id: event.pointerId, x: event.clientX - targetX, y: event.clientY,
        targetX, pull: stretch, start: stretch, limit: 1.5 * length,
      };
      nudge(0);
    });
    card.addEventListener('pointermove', event => {
      if (grip) {
        if (event.pointerId !== grip.id) return;
        grip.targetX = event.clientX - grip.x;
        const dy = event.clientY - grip.y;
        const remaining = Math.max(1, grip.limit - grip.start);
        grip.pull = dy > 0 ? grip.start + remaining * Math.tanh(dy / remaining) : Math.max(0, grip.start + dy);
      } else if (event.pointerType === 'mouse' && event.movementX) {
        nudge(Math.max(-0.45, Math.min(0.45, event.movementX * 0.015)));
      }
    });
    card.addEventListener('lostpointercapture', () => { grip = null; });
    return nudge;
  }

  function setupRoles(history, roles, pass, nudge) {
    const descriptions = document.createElement('div');
    descriptions.className = 'job-descriptions';
    descriptions.setAttribute('aria-live', 'polite');
    history.after(descriptions);

    const highlight = document.createElement('span');
    highlight.className = 'job-highlight';
    const cardRole = pass.querySelector('.work-pass__role');
    const cardPeriod = pass.querySelector('.work-pass__period');
    let active;

    roles.forEach((role, index) => {
      const button = role.querySelector('button');
      const title = button.textContent;
      const period = document.createElement('span');
      period.className = 'job-period';
      period.textContent = `${role.dataset.from} - ${role.dataset.until || 'now'}`;
      button.append(period);
      const description = role.querySelector('p');
      descriptions.append(description);
      button.setAttribute('aria-pressed', 'false');
      description.setAttribute('aria-hidden', 'true');

      function select() {
        if (active === button) {
          nudge(-1.6);
          return;
        }

        const animate = active && !reducedMotion.matches;
        const from = highlight.getBoundingClientRect();
        const fromHeight = descriptions.getBoundingClientRect().height;
        active?.setAttribute('aria-pressed', 'false');
        descriptions.querySelector('[aria-hidden="false"]')?.setAttribute('aria-hidden', 'true');
        active = button;
        button.setAttribute('aria-pressed', 'true');
        button.prepend(highlight);
        description.setAttribute('aria-hidden', 'false');
        cardRole.textContent = title;
        cardPeriod.textContent = period.textContent;

        if (!animate) return;
        const to = button.getBoundingClientRect();
        const shift = from.top - to.top;
        const toHeight = description.getBoundingClientRect().height;
        const timing = { duration: 360, easing: 'cubic-bezier(.22, 1, .36, 1)' };
        highlight.animate([
          { transform: `translateY(${shift}px) scaleY(${from.height / to.height})` },
          { transform: 'none' },
        ], timing);
        // Start from the visible height even if the previous transition is still running.
        descriptions.animate([{ height: `${fromHeight}px` }, { height: `${toHeight}px` }], timing);
        for (const field of [cardRole, cardPeriod]) {
          field.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], timing);
        }
        nudge(shift < 0 ? -2.2 : 2.2);
      }

      if (index === 0) select();
      button.addEventListener('click', select);
    });
  }

  document.querySelectorAll('.employer').forEach(employer => {
    const history = employer.querySelector('.job-history');
    const roles = [...history.children];
    const pass = template.content.firstElementChild.cloneNode(true);
    employer.querySelector('.job-detail').append(pass);
    pass.querySelector('.work-pass__company').textContent = employer.querySelector('.entry-name').textContent;
    const nudge = suspend(pass);

    const latest = roles[0];
    const start = roles.at(-1).dataset.from;
    employer.querySelector('.entry-year').textContent = `${start} - ${latest.dataset.until || 'now'}`;
    employer.querySelector('.job-title').textContent = latest.querySelector('button').textContent
      + (roles.length > 1 ? ` · ${roles.length} roles` : '');

    if (roles.length > 1) {
      setupRoles(history, roles, pass, nudge);
    } else {
      pass.querySelector('.work-pass__role').textContent = latest.querySelector('button').textContent;
      pass.querySelector('.work-pass__period').textContent = employer.querySelector('.entry-year').textContent;
    }

    employer.querySelector('.entry').addEventListener('click', () => {
      if (employer.classList.contains('is-open')) nudge(2.6);
    });
  });
})();
