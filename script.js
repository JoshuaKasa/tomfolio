const entries = document.querySelectorAll('.entry');
const ageLine = document.getElementById('age-line');
const birthdayBubble = document.getElementById('birthday-bubble');
const portfolio = document.querySelector('.portfolio');
const title = document.querySelector('h1');
const mascotHolo = document.querySelector('.mascot-holo');
const mascotCosmos = document.querySelector('.mascot-cosmos');
const scrollProgress = document.querySelector('.scroll-progress');
const music = document.querySelector('.music');
const trackTitle = document.getElementById('track-title');
const trackArtist = document.getElementById('track-artist');
const trackTime = document.getElementById('track-time');
const musicWave = document.getElementById('music-wave');
const trackToggle = document.getElementById('track-toggle');
const trackPrevious = document.getElementById('track-previous');
const trackNext = document.getElementById('track-next');
const jukeboxAudio = document.getElementById('jukebox-audio');
const jukebox = document.getElementById('jukebox');
const jukeboxHandle = document.getElementById('jukebox-handle');
const jukeboxSelector = document.getElementById('jukebox-selector');
const jukeboxPrevious = document.getElementById('jukebox-previous');
const jukeboxCurrent = document.getElementById('jukebox-current');
const jukeboxNext = document.getElementById('jukebox-next');
const jukeboxCover = document.getElementById('jukebox-cover');
const themeToggle = document.getElementById('theme-toggle');
const themeWipe = document.getElementById('theme-wipe');
const bubbleTargets = document.querySelectorAll('[data-bubble-text]');
const cfgBackground = document.getElementById('cfg-background');
let activeBubbleMessage = '';
let birthdayBubbleFrame;
let isThemeTransitioning = false;
let previousAgeParts;
let activeAgeEffect;
let trackIndex = 0;
let isTrackPlaying = false;
let jukeboxDragStart;
let jukeboxCloseTimer;
let jukeboxDockTimer;
let audioContext;
let audioAnalyser;
let audioData;
let waveformFrame;
let waveformResets = [];
let cfgPointerPosition;
const waveBars = [];
const reduceShineMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function loadControlFlowGraph() {
  if (!cfgBackground) return;

  fetch('assets/cfg/coffee-controller.svg')
    .then((response) => {
      if (!response.ok) throw new Error('Unable to load the control-flow graph.');
      return response.text();
    })
    .then((svgSource) => {
      const svgStart = svgSource.indexOf('<svg');

      if (svgStart === -1) return;

      cfgBackground.innerHTML = svgSource.slice(svgStart);

      const svg = cfgBackground.querySelector('svg');

      if (!svg) return;

      svg.removeAttribute('width');
      svg.removeAttribute('height');
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    })
    .catch(() => cfgBackground.remove());
}

function updateControlFlowGraphReveal() {
  if (!cfgBackground || !cfgPointerPosition) return;

  cfgBackground.style.setProperty('--cfg-x', `${cfgPointerPosition.x}px`);
  cfgBackground.style.setProperty('--cfg-y', `${cfgPointerPosition.y + window.scrollY}px`);
  cfgBackground.classList.add('is-revealed');
}

function revealControlFlowGraph(event) {
  if (!cfgBackground || event.pointerType === 'touch') return;

  cfgPointerPosition = { x: event.clientX, y: event.clientY };
  updateControlFlowGraphReveal();
}

loadControlFlowGraph();
window.addEventListener('pointermove', revealControlFlowGraph, { passive: true });
window.addEventListener('scroll', updateControlFlowGraphReveal, { passive: true });
document.documentElement.addEventListener('pointerleave', () => {
  cfgBackground?.classList.remove('is-revealed');
});

function createThemeStripes() {
  const stripeCount = 16;
  const fragment = document.createDocumentFragment();

  for (let index = 0; index < stripeCount; index += 1) {
    const stripe = document.createElement('span');

    stripe.className = 'theme-stripe';
    stripe.style.setProperty('--stripe-top', `${(index / stripeCount) * 100}%`);
    stripe.style.setProperty('--stripe-height', `${100 / stripeCount}%`);
    stripe.style.setProperty('--stripe-delay', `${index * 58}ms`);
    stripe.style.setProperty('--stripe-reveal-delay', `${(stripeCount - index - 1) * 46}ms`);
    fragment.append(stripe);
  }

  themeWipe.replaceChildren(fragment);
}

createThemeStripes();

const tracks = [
  {
    title: 'That Old Feeling',
    artist: 'Chet Baker',
    cover: 'assets/music/img/chet_baker_cover.jpg',
    source: 'assets/music/mp3/That Old Feeling.mp3',
  },
  {
    title: 'But Not For Me',
    artist: 'Chet Baker',
    cover: 'assets/music/img/chet_baker_cover.jpg',
    source: 'assets/music/mp3/Chet Baker - But Not For Me.mp3',
  },
  {
    title: 'Contenta Tu',
    artist: 'Marco Castello',
    cover: 'assets/music/img/contenta_tu_cover.jpg',
    source: 'assets/music/mp3/Marco Castello - Contenta Tu (1).mp3',
  },
  {
    title: 'Woke Up',
    artist: 'Adventure Time: Distant Lands',
    cover: 'assets/music/img/obsidian_cover.jpg',
    source: 'assets/music/mp3/Adventure Time Distant Lands – Obsidian Woke Up (feat. Olivia Olson Zuzu) WaterTower.mp3',
  },
  {
    title: 'Vessenali',
    artist: 'Vessenali',
    cover: 'assets/music/img/vessenali_cover.jpg',
    source: 'assets/music/mp3/Vessenali.mp3',
  },
  {
    title: 'On a Tropical Island',
    artist: 'Adventure Time',
    cover: 'assets/music/img/adventure_time_cover.jpg',
    source: 'assets/music/mp3/On a Tropical Island (feat. John DiMaggio).mp3',
  },
  {
    title: 'Good Little Girl',
    artist: 'Adventure Time',
    cover: 'assets/music/img/adventure_time_cover.jpg',
    source: 'assets/music/mp3/tcmac.fr - Adventure Time - Good Little Girl (feat. Donald Glover, Madeleine Martin Roz Ryan) (320 KBps).mp3',
  },
  {
    title: 'Heart To Heart',
    artist: 'Mac DeMarco',
    cover: 'assets/music/img/heart_to_heart_cover.jpg',
    source: 'assets/music/mp3/Heart To Heart.mp3',
  },
  {
    title: 'Sul Serio',
    artist: 'Marco Castello',
    cover: 'assets/music/img/sul_serio_cover.jpg',
    source: 'assets/music/mp3/Sul Serio.mp3',
  },
];

document.documentElement.classList.add('js-enhanced');
requestAnimationFrame(() => music.classList.add('is-visible'));

function updateThemeToggle() {
  const isDarkTheme = document.documentElement.dataset.theme === 'dark';

  themeToggle.setAttribute('aria-label', `Switch to ${isDarkTheme ? 'light' : 'dark'} theme`);
}

function switchTheme() {
  if (isThemeTransitioning) return;

  const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';

  isThemeTransitioning = true;
  themeToggle.classList.add('is-changing');
  themeWipe.dataset.theme = nextTheme;
  themeWipe.dataset.direction = document.documentElement.dataset.theme === 'dark' ? 'reverse' : 'forward';
  themeWipe.classList.add('is-covering');

  window.setTimeout(() => {
    document.documentElement.dataset.theme = nextTheme;
    updateThemeToggle();
    if (mascotHolo.classList.contains('is-hovered')) {
      drawMascotCosmos(mascotTilt);
    }

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        themeWipe.classList.replace('is-covering', 'is-revealing');
      });
    });
  }, 1_600);

  window.setTimeout(() => {
    themeWipe.classList.remove('is-revealing');
    themeToggle.classList.remove('is-changing');
    isThemeTransitioning = false;
  }, 3_000);
}

updateThemeToggle();
themeToggle.addEventListener('click', switchTheme);

Array.from({ length: 22 }, (_, index) => {
  const bar = document.createElement('span');

  bar.className = 'wave-bar';
  bar.style.setProperty('--wave-height', `${22 + ((index * 37) % 62)}%`);
  bar.style.setProperty('--wave-delay', `${index * -120}ms`);
  musicWave.append(bar);
  waveBars.push(bar);
});

function formatTrackTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = String(seconds % 60).padStart(2, '0');

  return `${minutes}:${remainingSeconds}`;
}

function renderTrack(updateCover = true) {
  const track = tracks[trackIndex];

  trackTitle.textContent = track.title;
  trackArtist.textContent = track.artist;
  if (updateCover) {
    jukeboxCover.src = track.cover;
  }
  jukeboxPrevious.textContent = tracks[(trackIndex - 1 + tracks.length) % tracks.length].title;
  jukeboxCurrent.textContent = track.title;
  jukeboxNext.textContent = tracks[(trackIndex + 1) % tracks.length].title;
  updateTrackTime();
  requestAnimationFrame(() => {
    jukebox.style.setProperty('--jukebox-selector-width', `${Math.ceil(jukeboxSelector.getBoundingClientRect().width)}px`);
  });
}

function updateTrackTime() {
  const currentTime = Number.isFinite(jukeboxAudio.currentTime) ? jukeboxAudio.currentTime : 0;
  const duration = Number.isFinite(jukeboxAudio.duration) ? jukeboxAudio.duration : 0;

  trackTime.textContent = `${formatTrackTime(Math.floor(currentTime))} / ${formatTrackTime(Math.floor(duration))}`;
}

function setTrackSource() {
  jukeboxAudio.src = tracks[trackIndex].source;
  jukeboxAudio.load();
  updateTrackTime();
}

function setupAudioAnalyser() {
  if (audioAnalyser) return true;
  if (window.location.protocol === 'file:') return false;

  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;

  audioContext = new AudioContextConstructor();
  audioAnalyser = audioContext.createAnalyser();
  audioAnalyser.fftSize = 64;
  audioData = new Uint8Array(audioAnalyser.frequencyBinCount);
  const source = audioContext.createMediaElementSource(jukeboxAudio);

  source.connect(audioAnalyser);
  audioAnalyser.connect(audioContext.destination);
  return true;
}

function renderWaveform() {
  if (!audioAnalyser || !isTrackPlaying) return;

  audioAnalyser.getByteFrequencyData(audioData);
  waveBars.forEach((bar, index) => {
    const dataIndex = Math.floor((index / waveBars.length) * audioData.length);
    const level = 0.18 + (audioData[dataIndex] / 255) * 0.82;
    bar.style.setProperty('--audio-level', level);
  });
  waveformFrame = requestAnimationFrame(renderWaveform);
}

function setPlaybackState(playing) {
  const shouldAnimate = isTrackPlaying !== playing
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const previousBars = shouldAnimate ? waveBars.map((bar) => {
    const style = getComputedStyle(bar);
    return {
      height: style.height,
      transform: style.transform,
      opacity: style.opacity,
      renderedHeight: bar.getBoundingClientRect().height,
    };
  }) : [];

  waveformResets.forEach((animation) => animation.cancel());
  waveformResets = [];
  isTrackPlaying = playing;
  trackToggle.textContent = playing ? 'pause' : 'play';
  trackToggle.setAttribute('aria-label', playing ? 'Pause playback' : 'Resume playback');
  jukebox.classList.toggle('is-playing', playing);
  music.classList.toggle('is-paused', !playing);
  music.classList.toggle('is-live', playing && Boolean(audioAnalyser));
  music.classList.toggle('is-unanalysed', playing && !audioAnalyser);

  if (playing) {
    cancelAnimationFrame(waveformFrame);
    renderWaveform();
    waveformResets = previousBars.flatMap((style, index) => {
      const bar = waveBars[index];
      const scale = style.renderedHeight / Math.max(bar.getBoundingClientRect().height, 0.1);
      const timing = { duration: 550, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };

      return [
        bar.animate([
          { transform: `scaleY(${scale})` },
          { transform: 'scaleY(1)' },
        ], { ...timing, composite: 'add' }),
        bar.animate([
          { opacity: style.opacity },
          { opacity: getComputedStyle(bar).opacity },
        ], timing),
      ];
    });
  } else {
    cancelAnimationFrame(waveformFrame);
    waveformResets = previousBars.map(({ height, transform, opacity }, index) => waveBars[index].animate([
      { height, transform, opacity },
      { height: '2px', transform: 'none', opacity: 0.5 },
    ], { duration: 550, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }));
  }
}

function changeTrack(offset) {
  if (jukebox.classList.contains('is-switching')) return;

  const shouldResume = isTrackPlaying;
  jukeboxAudio.pause();
  trackIndex = (trackIndex + offset + tracks.length) % tracks.length;
  jukebox.classList.add('is-switching', offset > 0 ? 'is-switching-next' : 'is-switching-previous');
  renderTrack(false);
  setTrackSource();
  if (shouldResume) {
    jukeboxAudio.play().catch(() => setPlaybackState(false));
  }
  window.setTimeout(() => {
    jukeboxCover.src = tracks[trackIndex].cover;
  }, 280);
  window.setTimeout(() => {
    jukebox.classList.remove('is-switching', 'is-switching-next', 'is-switching-previous');
  }, 620);
}

function updateJukeboxDock() {
  const bounds = jukebox.getBoundingClientRect();
  const shouldDockLeft = bounds.left + bounds.width / 2 < window.innerWidth / 2;
  const isDockedLeft = jukebox.classList.contains('is-docked-left');

  if (shouldDockLeft === isDockedLeft) {
    window.clearTimeout(jukeboxDockTimer);
    jukebox.classList.remove('is-reordering');
    return;
  }

  if (!jukebox.classList.contains('is-open')) {
    jukebox.classList.toggle('is-docked-left', shouldDockLeft);
    return;
  }

  window.clearTimeout(jukeboxDockTimer);
  jukebox.classList.add('is-reordering');
  jukeboxDockTimer = window.setTimeout(() => {
    jukebox.classList.toggle('is-docked-left', shouldDockLeft);
    window.setTimeout(() => jukebox.classList.remove('is-reordering'), 40);
  }, 170);
}

function openJukebox() {
  window.clearTimeout(jukeboxCloseTimer);
  updateJukeboxDock();
  jukebox.classList.add('is-open');
}

function closeJukebox() {
  jukeboxCloseTimer = window.setTimeout(() => jukebox.classList.remove('is-open'), 220);
}

jukeboxHandle.addEventListener('pointerdown', (event) => {
  jukeboxDragStart = {
    x: event.clientX,
    y: event.clientY,
    left: jukebox.offsetLeft,
    top: jukebox.offsetTop,
  };
  jukeboxHandle.setPointerCapture(event.pointerId);
});

jukeboxHandle.addEventListener('pointermove', (event) => {
  if (!jukeboxDragStart) return;

  const halfHeight = jukebox.offsetHeight / 2;
  const left = Math.max(0, Math.min(window.innerWidth - jukebox.offsetWidth, jukeboxDragStart.left + event.clientX - jukeboxDragStart.x));
  const top = Math.max(halfHeight, Math.min(window.innerHeight - halfHeight, jukeboxDragStart.top + event.clientY - jukeboxDragStart.y));

  document.documentElement.style.setProperty('--jukebox-left', `${left}px`);
  document.documentElement.style.setProperty('--jukebox-top', `${top}px`);
  updateJukeboxDock();
});

function stopJukeboxDrag() {
  jukeboxDragStart = undefined;
}

jukeboxHandle.addEventListener('pointerup', stopJukeboxDrag);
jukeboxHandle.addEventListener('pointercancel', stopJukeboxDrag);
jukebox.addEventListener('pointerenter', openJukebox);
jukebox.addEventListener('pointerleave', closeJukebox);
jukeboxSelector.addEventListener('pointerenter', openJukebox);
jukeboxSelector.addEventListener('pointerleave', closeJukebox);
jukeboxPrevious.addEventListener('click', () => changeTrack(-1));
jukeboxNext.addEventListener('click', () => changeTrack(1));
jukeboxCurrent.addEventListener('click', () => changeTrack(1));
trackPrevious.addEventListener('click', () => changeTrack(-1));
trackNext.addEventListener('click', () => changeTrack(1));

trackToggle.addEventListener('click', async () => {
  if (jukeboxAudio.paused) {
    const analyserReady = setupAudioAnalyser();
    if (analyserReady) {
      await audioContext.resume();
    }
    try {
      await jukeboxAudio.play();
    } catch {
      setPlaybackState(false);
    }
  } else {
    jukeboxAudio.pause();
  }
  music.classList.remove('is-toggling');
  void music.offsetWidth;
  music.classList.add('is-toggling');
  window.setTimeout(() => music.classList.remove('is-toggling'), 320);
});

jukeboxAudio.addEventListener('loadedmetadata', updateTrackTime);
jukeboxAudio.addEventListener('timeupdate', updateTrackTime);
jukeboxAudio.addEventListener('play', () => setPlaybackState(true));
jukeboxAudio.addEventListener('pause', () => setPlaybackState(false));
jukeboxAudio.addEventListener('ended', () => changeTrack(1));

renderTrack();
setTrackSource();
jukeboxAudio.volume = 0.85;
setPlaybackState(false);
updateJukeboxDock();

function updateScrollProgress() {
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const progress = maxScroll > 0 ? (window.scrollY / maxScroll) * 100 : 0;

  scrollProgress.style.setProperty('--scroll-progress', `${progress}%`);
}

function updateMusicDock() {
  music.classList.toggle('is-stuck', music.getBoundingClientRect().top <= 1);
}

title.replaceChildren(...Array.from(title.textContent).map((character, index) => {
  const letter = document.createElement('span');
  letter.className = 'title-letter';
  letter.style.setProperty('--letter-index', index);
  letter.textContent = character === ' ' ? '\u00a0' : character;
  return letter;
}));

function revealSections() {
  const observer = new IntersectionObserver((observedEntries) => {
    observedEntries.forEach((observedEntry) => {
      if (observedEntry.isIntersecting) {
        observedEntry.target.classList.add('is-visible');
        observer.unobserve(observedEntry.target);
      }
    });
  }, { threshold: 0.12 });

  document.querySelectorAll('.intro, .content-section').forEach((section) => observer.observe(section));
}

// Work in the original mascot's coordinates, independent of CSS size and tilt.
const foilWidth = 343;
const foilHeight = 287;

function collectCosmosDots(pixels, width, height, start) {
  const dots = [start];
  pixels[start * 4 + 3] = 0;
  // Dots on the same shape are two to three samples apart.
  for (const dot of dots) {
    const x = dot % width;
    const y = Math.floor(dot / width);
    for (let dy = -3; dy <= 3; dy++) {
      if (y + dy < 0 || y + dy >= height) continue;
      for (let dx = -3; dx <= 3; dx++) {
        if (x + dx < 0 || x + dx >= width || dx * dx + dy * dy > 10) continue;
        const next = dot + dx + dy * width;
        if (!pixels[next * 4 + 3]) continue;
        pixels[next * 4 + 3] = 0;
        dots.push(next);
      }
    }
  }
  return dots;
}

// The mask is made of six-pixel dots. Sample each once, then join neighbouring
// dots so a planet or a spiral catches the light as a single piece of foil.
function readCosmosPrint(texture) {
  const scale = 1.05 + Math.random() * 0.2;
  const canvas = document.createElement('canvas');
  const width = canvas.width = Math.ceil(foilWidth / scale);
  const height = canvas.height = Math.ceil(foilHeight / scale);
  const ctx = canvas.getContext('2d');
  const left = Math.floor(Math.random() * (texture.naturalWidth - width * 6));
  const top = Math.floor(Math.random() * (texture.naturalHeight - height * 6));
  if (Math.random() < 0.5) ctx.transform(-1, 0, 0, 1, width, 0);
  if (Math.random() < 0.5) ctx.transform(1, 0, 0, -1, 0, height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(texture, left, top, width * 6, height * 6, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const shapes = [];

  for (let i = 0; i < width * height; i++) {
    if (!pixels[i * 4 + 3]) continue;
    const dots = collectCosmosDots(pixels, width, height, i);
    const path = new Path2D();
    const size = dots.length === 1 ? 2 + Math.random() * 1.6 : scale * 1.65;
    let cx = 0;
    let cy = 0;
    for (const dot of dots) {
      const x = (dot % width + 0.5) * scale;
      const y = (Math.floor(dot / width) + 0.5) * scale;
      path.rect(x - size / 2, y - size / 2, size, size);
      cx += x;
      cy += y;
    }
    shapes.push({ x: cx / dots.length, y: cy / dots.length, path, large: dots.length > 5 });
  }
  return shapes;
}

function createFacet(shape) {
  const angle = Math.random() * Math.PI;
  return {
    ...shape,
    nx: Math.cos(angle),
    ny: Math.sin(angle),
    offset: (Math.random() * 2 - 1) * (shape.large ? 0.75 : 1),
    width: (shape.large ? 0.31 : 0.22) + Math.random() * 0.16,
    tint: Math.floor(Math.random() * 4),
  };
}

function createCosmosPattern() {
  const shapes = [];
  for (let i = 0; i < 540; i++) {
    const x = 55 + Math.random() * 246;
    const y = 14 + Math.random() * 258;
    const size = 1.4 + Math.random() ** 4 * 2.4;
    const path = new Path2D();
    path.rect(x - size / 2, y - size / 2, size, size);
    shapes.push({ x, y, path });
  }

  // Keep the fine grain visible even while the texture is loading.
  const flecks = shapes.map(createFacet);
  const texture = new Image();
  texture.onload = () => {
    try {
      flecks.push(...readCosmosPrint(texture).map(createFacet));
    } catch (error) {
      // Some browsers block canvas pixel reads when opened via file://.
      if (error.name !== 'SecurityError') throw error;
      return;
    }
    if (mascotHolo.classList.contains('is-hovered')) drawMascotCosmos(mascotTilt);
  };
  texture.src = 'assets/holo-alpha.png';
  return flecks;
}

function getFoilLight({ x: tiltX, y: tiltY }) {
  // The reflection tightens and brightens as the surface faces the upper-left light.
  const alignment = Math.exp(-((tiltX + 0.22) ** 2 + (tiltY + 0.26) ** 2) / 0.3);
  const angle = 0.54 + tiltX * 0.42 - tiltY * 0.32;
  return {
    // Reflect toward the raised edge, opposite the pointer, within the printed area.
    x: foilWidth * (0.5 - tiltX * 0.4),
    y: foilHeight * (0.5 - tiltY * 0.5),
    nx: Math.cos(angle),
    ny: Math.sin(angle),
    width: 134 - 36 * alignment,
    length: 184 - 34 * alignment,
    strength: 0.7 + 0.3 * alignment,
    // Keep the tint bounded even when tilting all the way into a corner.
    tint: Math.tanh(tiltX * 1.9 - tiltY * 1.1),
  };
}

function drawFoilSurface(ctx, light, dark) {
  ctx.clearRect(0, 0, foilWidth, foilHeight);
  ctx.save();
  const dx = light.width * light.nx;
  const dy = light.width * light.ny;
  const sheen = ctx.createLinearGradient(light.x - dx, light.y - dy, light.x + dx, light.y + dy);
  const hue = dark ? 40 + light.tint * 6 : 210 + light.tint * 17;
  const left = dark ? `${hue - 7} 47% 49%` : `${hue + 17} 38% 48%`;
  const center = dark ? `${hue} 100% 69%` : `${hue} 60% 60%`;
  const right = dark ? `${hue - 4} 65% 64%` : `${hue - 8} 49% 44%`;
  sheen.addColorStop(0, `hsl(${left} / 0)`);
  sheen.addColorStop(0.28, `hsl(${left} / ${dark ? 0.15 : 0.16})`);
  sheen.addColorStop(0.5, `hsl(${center} / ${dark ? 0.43 : 0.39})`);
  sheen.addColorStop(0.7, `hsl(${right} / ${dark ? 0.14 : 0.17})`);
  sheen.addColorStop(1, `hsl(${right} / 0)`);
  ctx.fillStyle = sheen;
  ctx.globalAlpha = light.strength;
  ctx.fillRect(0, 0, foilWidth, foilHeight);

  // Fade along the reflection too, so movement parallel to the band stays visible.
  const tx = -light.ny * light.length;
  const ty = light.nx * light.length;
  const falloff = ctx.createLinearGradient(light.x - tx, light.y - ty, light.x + tx, light.y + ty);
  falloff.addColorStop(0, 'transparent');
  falloff.addColorStop(0.5, 'black');
  falloff.addColorStop(1, 'transparent');
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, foilWidth, foilHeight);
  ctx.restore();
}

function createCosmosRenderer() {
  const ctx = mascotCosmos.getContext('2d');
  mascotCosmos.width = foilWidth * 2;
  mascotCosmos.height = foilHeight * 2;
  ctx.scale(2, 2);

  const flecks = createCosmosPattern();
  const blueFoil = ['#69c5df', '#8ba5ec', '#98e2e2', '#b2d8fa'];
  const ivoryFoil = ['#b58953', '#cf9d4c', '#ac9076', '#e3b067'];

  return (tilt) => {
    const dark = document.documentElement.dataset.theme === 'dark';
    const palette = dark ? ivoryFoil : blueFoil;
    const light = getFoilLight(tilt);
    drawFoilSurface(ctx, light, dark);

    for (const { x, y, path, nx, ny, offset, width, tint } of flecks) {
      // Project the changing view onto each facet. Outside its narrow cone it goes dark.
      const distance = Math.abs(nx * tilt.x + ny * tilt.y - offset) / width;
      if (distance >= 1) continue;

      const flash = (1 - distance * distance) ** 2;
      const dx = x - light.x;
      const dy = y - light.y;
      const across = (dx * light.nx + dy * light.ny) / light.width;
      const along = (dy * light.nx - dx * light.ny) / light.length;
      const illumination = light.strength * Math.exp(-2.4 * across * across) * Math.max(0, 1 - Math.abs(along));
      ctx.globalAlpha = flash * (0.14 + 0.86 * illumination);
      ctx.fillStyle = palette[tint];

      ctx.fill(path);
    }
    ctx.globalAlpha = 1;
  };
}

let drawMascotCosmos;
let mascotTiltFrame;
let mascotTouchTimer;
let previousTiltTime;
const mascotTilt = { x: 0, y: 0, targetX: 0, targetY: 0 };

function renderMascotTilt(time) {
  mascotTiltFrame = undefined;
  const elapsed = previousTiltTime === undefined ? 16 : time - previousTiltTime;
  const easing = reduceShineMotion.matches ? 1 : 1 - Math.exp(-elapsed / 100);
  const tilt = mascotTilt;
  tilt.x += (tilt.targetX - tilt.x) * easing;
  tilt.y += (tilt.targetY - tilt.y) * easing;

  if (Math.abs(tilt.targetX - tilt.x) + Math.abs(tilt.targetY - tilt.y) > 0.001) {
    previousTiltTime = time;
    mascotTiltFrame = requestAnimationFrame(renderMascotTilt);
  } else {
    previousTiltTime = undefined;
    tilt.x = tilt.targetX;
    tilt.y = tilt.targetY;
  }

  // Increase the physical rotation without speeding up the foil's colour changes.
  const transform = `perspective(20rem) rotateX(${-tilt.y * 20}deg) rotateY(${tilt.x * 20}deg)`;
  mascotHolo.style.setProperty('--mascot-tilt', tilt.x || tilt.y ? transform : 'none');
  drawMascotCosmos(tilt);
}

function setMascotTilt(x, y) {
  // A shorter tilt keeps neighbouring pointer positions on the same reflection.
  const range = reduceShineMotion.matches ? 0 : 0.6;
  mascotTilt.targetX = x * range;
  mascotTilt.targetY = y * range;
  if (!mascotTiltFrame) mascotTiltFrame = requestAnimationFrame(renderMascotTilt);
}

function resetMascotTilt() {
  if (!mascotHolo.classList.contains('is-hovered')) return;

  window.clearTimeout(mascotTouchTimer);
  mascotHolo.classList.remove('is-hovered');
  setMascotTilt(0, 0);
}

function activateMascotHolo(event) {
  const bounds = mascotHolo.getBoundingClientRect();
  const x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
  const y = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
  drawMascotCosmos ??= createCosmosRenderer();
  mascotHolo.classList.add('is-hovered');
  setMascotTilt(2 * x - 1, 2 * y - 1);

  window.clearTimeout(mascotTouchTimer);
  if (event.pointerType !== 'mouse') {
    mascotTouchTimer = window.setTimeout(resetMascotTilt, 2_500);
  }
}

mascotHolo.addEventListener('pointerdown', activateMascotHolo);
mascotHolo.addEventListener('pointermove', activateMascotHolo);
mascotHolo.addEventListener('pointerleave', (event) => {
  if (event.pointerType === 'mouse') resetMascotTilt();
});
mascotHolo.addEventListener('pointercancel', resetMascotTilt);
window.addEventListener('blur', resetMascotTilt);

window.addEventListener('scroll', () => {
  updateScrollProgress();
  updateMusicDock();
}, { passive: true });
window.addEventListener('resize', () => {
  updateScrollProgress();
  updateMusicDock();
});
updateScrollProgress();
updateMusicDock();
revealSections();

const birthday = { year: 2006, month: 9, day: 2 };
const italianTimeZone = 'Europe/Rome';

function getItalianDate(date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: italianTimeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const value = (type) => Number(parts.find((part) => part.type === type).value);

  return new Date(Date.UTC(
    value('year'),
    value('month') - 1,
    value('day'),
    value('hour'),
    value('minute'),
    value('second'),
  ));
}

function formatUnit(value, label) {
  return `${value} ${label}${value === 1 ? '' : 's'}`;
}

function setBubbleMessage(message) {
  if (message === activeBubbleMessage) return;

  activeBubbleMessage = message;
  birthdayBubble.replaceChildren(...Array.from(message).map((character, index) => {
    const letter = document.createElement('span');
    letter.className = 'birthday-bubble-letter';
    letter.style.setProperty('--letter-index', index);
    letter.textContent = character;
    return letter;
  }));
}

function moveBirthdayBubble(event) {
  birthdayBubble.style.setProperty('--bubble-x', `${event.clientX}px`);
  birthdayBubble.style.setProperty('--bubble-y', `${event.clientY}px`);
}

function showBirthdayBubble(event) {
  setBubbleMessage(event.currentTarget.dataset.bubbleText);
  moveBirthdayBubble(event);
  birthdayBubble.classList.remove('is-waving');
  birthdayBubble.classList.add('is-positioned');
  birthdayBubble.getBoundingClientRect();

  cancelAnimationFrame(birthdayBubbleFrame);
  birthdayBubbleFrame = requestAnimationFrame(() => {
    birthdayBubble.classList.add('is-ready');
    birthdayBubbleFrame = requestAnimationFrame(() => {
      birthdayBubble.classList.add('is-visible');
      birthdayBubble.classList.add('is-waving');
      birthdayBubble.setAttribute('aria-hidden', 'false');
    });
  });
}

function hideBirthdayBubble() {
  cancelAnimationFrame(birthdayBubbleFrame);
  birthdayBubble.classList.remove('is-visible');
  birthdayBubble.classList.remove('is-waving');
  birthdayBubble.setAttribute('aria-hidden', 'true');
}

function attachBubbleEvents(target) {
  target.setAttribute('aria-describedby', 'birthday-bubble');
  target.addEventListener('pointerenter', showBirthdayBubble);
  target.addEventListener('pointermove', moveBirthdayBubble);
  target.addEventListener('pointerleave', hideBirthdayBubble);
}

setBubbleMessage(birthdayBubble.textContent.trim());
bubbleTargets.forEach(attachBubbleEvents);

function shakeRandomLetters() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      const hasVisibleLetter = /\S/.test(node.textContent);
      const bounds = parent?.getBoundingClientRect();
      const isOnScreen = bounds
        && bounds.bottom > 0
        && bounds.top < window.innerHeight
        && bounds.right > 0
        && bounds.left < window.innerWidth;
      const isExcluded = parent?.closest(
        'script, style, [aria-hidden="true"], .letter-shake, .title-letter, .birthday-bubble-letter, .accent-note, .birthday-age, .entry-link, .contact-list a',
      );

      return hasVisibleLetter && isOnScreen && !isExcluded
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT;
    },
  });
  const textNodes = [];

  while (walker.nextNode()) {
    textNodes.push(walker.currentNode);
  }

  const letterCount = Math.min(7 + Math.floor(Math.random() * 6), textNodes.length);

  for (let index = 0; index < letterCount; index += 1) {
    const nodeIndex = Math.floor(Math.random() * textNodes.length);
    const textNode = textNodes.splice(nodeIndex, 1)[0];
    const characters = [...textNode.textContent];
    const eligibleIndexes = characters
      .map((character, characterIndex) => (character.trim() ? characterIndex : -1))
      .filter((characterIndex) => characterIndex >= 0);
    const characterIndex = eligibleIndexes[Math.floor(Math.random() * eligibleIndexes.length)];
    const shakenLetter = document.createElement('span');

    shakenLetter.className = 'letter-shake';
    shakenLetter.textContent = characters[characterIndex];
    shakenLetter.style.setProperty('--shake-x', `${(Math.random() - 0.5) * 0.1}em`);
    shakenLetter.style.setProperty('--shake-y', `${(Math.random() - 0.5) * 0.08}em`);
    shakenLetter.style.setProperty('--shake-x-alt', `${(Math.random() - 0.5) * 0.1}em`);
    shakenLetter.style.setProperty('--shake-y-alt', `${(Math.random() - 0.5) * 0.08}em`);
    shakenLetter.style.setProperty('--shake-x-end', `${(Math.random() - 0.5) * 0.07}em`);
    shakenLetter.style.setProperty('--shake-y-end', `${(Math.random() - 0.5) * 0.06}em`);
    shakenLetter.addEventListener('animationend', () => {
      const parent = shakenLetter.parentNode;
      shakenLetter.replaceWith(shakenLetter.textContent);
      parent?.normalize();
    }, { once: true });
    textNode.replaceWith(
      characters.slice(0, characterIndex).join(''),
      shakenLetter,
      characters.slice(characterIndex + 1).join(''),
    );
  }
}

function scheduleRandomShake() {
  const delay = 700 + Math.random() * 700;

  window.setTimeout(() => {
    shakeRandomLetters();
    scheduleRandomShake();
  }, delay);
}

function createAgeUnit(
  value,
  label,
  index,
  rainbowStartIndex,
  rainbowStartCharacter,
  rainbowIndex,
  effectElapsed,
) {
  const unit = document.createElement('span');
  const valueText = String(value);
  const labelText = ` ${label}${value === 1 ? '' : 's'}`;
  const shouldAnimate = index >= rainbowStartIndex;

  unit.className = 'age-unit';
  // Reserve two digits and the plural label even during the letter wave.
  unit.style.inlineSize = `${formatUnit(10, label).length}ch`;

  if (!shouldAnimate) {
    unit.textContent = formatUnit(value, label);
    return { unit, rainbowIndex };
  }

  const number = document.createElement('span');
  number.className = 'age-number';

  const appendAnimatedText = (target, text) => {
    Array.from(text).forEach((character) => {
      if (!character.trim()) {
        target.append(character);
        return;
      }

      const letter = document.createElement('span');
      letter.className = 'age-rainbow-letter';
      letter.style.setProperty('--age-wave-index', rainbowIndex);
      letter.style.setProperty('--age-wave-hue', (rainbowIndex * 29) % 360);
      letter.style.animationDelay = `${600 + rainbowIndex * 56 - effectElapsed}ms`;
      letter.textContent = character;
      target.append(letter);
      rainbowIndex += 1;
    });
  };

  if (index === rainbowStartIndex) {
    number.append(valueText.slice(0, rainbowStartCharacter));

    const changedNumber = document.createElement('span');
    changedNumber.className = 'age-number';
    if (effectElapsed < 480) changedNumber.classList.add('is-ticking');
    appendAnimatedText(changedNumber, valueText.slice(rainbowStartCharacter));
    number.append(changedNumber);
  } else {
    appendAnimatedText(number, valueText);
  }
  unit.append(number);
  appendAnimatedText(unit, labelText);

  return { unit, rainbowIndex };
}

function renderAgeLine(
  ageParts,
  isBirthday,
  rainbowStartIndex = Infinity,
  rainbowStartCharacter = 0,
  effectElapsed = 0,
) {
  const highlightedText = document.createElement(isBirthday ? 'a' : 'span');

  if (isBirthday) {
    highlightedText.textContent = `${ageParts} years old today!`;
    highlightedText.className = 'birthday-age';
    highlightedText.href = 'https://www.instagram.com/tommasooo.santamaria/?hl=en';
    highlightedText.target = '_blank';
    highlightedText.rel = 'noopener noreferrer';
    highlightedText.dataset.bubbleText = 'Wish me a happy birthday!';
    attachBubbleEvents(highlightedText);
    ageLine.replaceChildren(
      'I’m ',
      highlightedText,
      ' I live in italy and I’m into all sorts of stuff.',
    );
    return;
  }

  let rainbowIndex = 0;
  const ageContent = [];

  ageParts.forEach(({ value, label }, index) => {
    const renderedUnit = createAgeUnit(
      value,
      label,
      index,
      rainbowStartIndex,
      rainbowStartCharacter,
      rainbowIndex,
      effectElapsed,
    );

    ageContent.push(renderedUnit.unit);
    rainbowIndex = renderedUnit.rainbowIndex;
    if (index < ageParts.length - 1) ageContent.push(', ');
  });

  ageLine.replaceChildren(
    'I’m - currently - ',
    ...ageContent,
    ' old, live in italy and I’m into all sorts of stuff.',
  );
}

function updateAge() {
  const now = getItalianDate(new Date());
  const birthDate = new Date(Date.UTC(birthday.year, birthday.month - 1, birthday.day));
  let years = now.getUTCFullYear() - birthday.year;
  let anniversary = new Date(Date.UTC(birthday.year + years, birthday.month - 1, birthday.day));

  if (anniversary > now) {
    years -= 1;
    anniversary = new Date(Date.UTC(birthday.year + years, birthday.month - 1, birthday.day));
  }

  let months = (now.getUTCFullYear() - anniversary.getUTCFullYear()) * 12
    + now.getUTCMonth() - anniversary.getUTCMonth();
  let monthMark = new Date(anniversary);
  monthMark.setUTCMonth(monthMark.getUTCMonth() + months);

  if (monthMark > now) {
    months -= 1;
    monthMark = new Date(anniversary);
    monthMark.setUTCMonth(monthMark.getUTCMonth() + months);
  }

  let remainingSeconds = Math.floor((now - monthMark) / 1000);
  const days = Math.floor(remainingSeconds / 86_400);
  remainingSeconds %= 86_400;
  const hours = Math.floor(remainingSeconds / 3_600);
  remainingSeconds %= 3_600;
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const isBirthday = now.getUTCMonth() === birthday.month - 1
    && now.getUTCDate() === birthday.day;

  if (isBirthday) {
    if (!ageLine.querySelector('.birthday-age')) {
      renderAgeLine(years, true);
    }
    return;
  }

  const ageParts = [
    { value: years, label: 'year' },
    { value: months, label: 'month' },
    { value: days, label: 'day' },
    { value: hours, label: 'hour' },
    { value: minutes, label: 'minute' },
    { value: seconds, label: 'second' },
  ];
  const rainbowStartIndex = previousAgeParts
    ? ageParts.slice(0, -1).findIndex((part, index) => part.value !== previousAgeParts[index].value)
    : -1;

  if (rainbowStartIndex >= 0) {
    const previousValue = String(previousAgeParts[rainbowStartIndex].value);
    const currentValue = String(ageParts[rainbowStartIndex].value);
    const rainbowStartCharacter = Array.from(currentValue).findIndex(
      (character, index) => character !== previousValue[index],
    );

    activeAgeEffect = {
      startIndex: rainbowStartIndex,
      startCharacter: rainbowStartCharacter < 0 ? 0 : rainbowStartCharacter,
      startedAt: performance.now(),
    };
  }

  const effectElapsed = activeAgeEffect ? performance.now() - activeAgeEffect.startedAt : 0;
  if (effectElapsed > 7_000) activeAgeEffect = undefined;

  renderAgeLine(
    ageParts,
    false,
    activeAgeEffect?.startIndex ?? Infinity,
    activeAgeEffect?.startCharacter ?? 0,
    activeAgeEffect ? effectElapsed : 0,
  );
  previousAgeParts = ageParts;
}

function runAgeEffectTest(startIndex, startCharacter = 0) {
  if (!previousAgeParts) return;

  activeAgeEffect = { startIndex, startCharacter, startedAt: performance.now() };
  renderAgeLine(previousAgeParts, false, activeAgeEffect.startIndex, startCharacter, 0);
}

window.testAgeEffect = (unit, startCharacter = 0) => {
  const indexes = {
    year: 0,
    month: 1,
    day: 2,
    hour: 3,
    minute: 4,
    second: 5,
  };
  const startIndex = typeof unit === 'number' ? unit : indexes[unit];

  if (!Number.isInteger(startIndex) || startIndex < 0 || startIndex > 5) return;
  runAgeEffectTest(startIndex, startCharacter);
};

window.testAgeYearEffect = () => runAgeEffectTest(0);
window.testAgeMonthEffect = () => runAgeEffectTest(1);
window.testAgeDayEffect = () => runAgeEffectTest(2);
window.testAgeHourEffect = () => runAgeEffectTest(3);
window.testAgeMinuteEffect = () => runAgeEffectTest(4);
window.testAgeSecondEffect = () => runAgeEffectTest(5);

updateAge();
setInterval(updateAge, 1_000);
scheduleRandomShake();

reduceShineMotion.addEventListener('change', () => {
  if (reduceShineMotion.matches) {
    if (drawMascotCosmos) setMascotTilt(0, 0);
    document.querySelectorAll('.accent-note, .birthday-age').forEach((element) => {
      element.style.removeProperty('--shine-x');
    });
  }
});

function updateAccentShine(time) {
  if (!reduceShineMotion.matches) {
    const portfolioBounds = document.querySelector('.portfolio').getBoundingClientRect();
    const progress = (time % 6000) / 6000;
    const beamX = portfolioBounds.left - 80 + progress * (portfolioBounds.width + 160);

    document.querySelectorAll('.accent-note, .birthday-age').forEach((element) => {
      const bounds = element.getBoundingClientRect();
      const localX = beamX - bounds.left;
      element.style.setProperty('--shine-x', `${localX}px`);
    });
  }

  requestAnimationFrame(updateAccentShine);
}

requestAnimationFrame(updateAccentShine);

function setDominoOrigin(activeEntry) {
  const activeIndex = Array.from(entries).indexOf(activeEntry);

  entries.forEach((entry, index) => {
    const distance = Math.abs(index - activeIndex);
    entry.closest('.entry-item').style.setProperty('--domino-delay', `${distance * 35}ms`);
  });
}

function closeEntry(entry) {
  const item = entry.closest('.entry-item');
  const detail = document.getElementById(entry.getAttribute('aria-controls'));

  item.classList.remove('is-open');
  entry.setAttribute('aria-expanded', 'false');
  detail.inert = true;
}

entries.forEach((entry) => {
  entry.addEventListener('mouseenter', () => {
    setDominoOrigin(entry);
  });

  entry.addEventListener('click', () => {
    setDominoOrigin(entry);
    const item = entry.closest('.entry-item');
    const detail = document.getElementById(entry.getAttribute('aria-controls'));
    const isOpen = item.classList.contains('is-open');

    entries.forEach((otherEntry) => {
      const otherItem = otherEntry.closest('.entry-item');

      if (otherItem !== item) {
        closeEntry(otherEntry);
      }
    });

    item.classList.toggle('is-open', !isOpen);
    entry.setAttribute('aria-expanded', String(!isOpen));
    detail.inert = isOpen;
  });
});

document.addEventListener('click', (event) => {
  if (!event.target.closest('.entry-item')) {
    entries.forEach(closeEntry);
  }
});
