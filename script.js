const entries = document.querySelectorAll('.entry');
const ageLine = document.getElementById('age-line');
const birthdayBubble = document.getElementById('birthday-bubble');
const portfolio = document.querySelector('.portfolio');
const title = document.querySelector('h1');
const mascot = document.querySelector('.mascot');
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
let mascotTiltFrame;
let mascotTouchTimer;
const waveBars = [];
const cosmosTexture = new Image();
let cosmosTextureReady = false;
let cosmosMask;

cosmosTexture.addEventListener('load', () => {
  cosmosTextureReady = true;
  drawMascotCosmos();
});
cosmosTexture.src = 'assets/holo-alpha.png';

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

const mascotTilt = {
  currentHoloX: 0,
  currentHoloY: 0,
  currentX: 0,
  currentY: 0,
  targetHoloX: 0,
  targetHoloY: 0,
  targetX: 0,
  targetY: 0,
};

function updateMascotCosmos(pointerX, pointerY) {
  const distanceFromCenter = Math.hypot(pointerX - 0.5, pointerY - 0.5);

  mascotTilt.targetHoloX = (pointerX - 0.5) * 2;
  mascotTilt.targetHoloY = (pointerY - 0.5) * 2;
  mascotHolo.style.setProperty('--holo-brightness', `${(1.14 + distanceFromCenter * 0.28).toFixed(2)}`);
}

function drawMascotCosmos() {
  if (!mascotCosmos || !cosmosTextureReady) return;

  const bounds = mascotHolo.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(bounds.width * pixelRatio));
  const height = Math.max(1, Math.round(bounds.height * pixelRatio));

  if (mascotCosmos.width !== width || mascotCosmos.height !== height) {
    mascotCosmos.width = width;
    mascotCosmos.height = height;
  }

  const context = mascotCosmos.getContext('2d');

  if (!cosmosMask || cosmosMask.width !== width || cosmosMask.height !== height) {
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = width;
    maskCanvas.height = height;
    const maskContext = maskCanvas.getContext('2d');
    const patternWidth = width * 1.45;
    const patternHeight = patternWidth * (cosmosTexture.height / cosmosTexture.width);

    maskContext.drawImage(cosmosTexture, (width - patternWidth) / 2, (height - patternHeight) / 2, patternWidth, patternHeight);
    cosmosMask = maskContext.getImageData(0, 0, width, height);
  }

  const viewX = -mascotTilt.currentHoloX;
  const viewY = -mascotTilt.currentHoloY;
  const viewLength = Math.max(1, Math.hypot(viewX, viewY, 0.72));
  const output = context.createImageData(width, height);
  const time = performance.now() / 1000;

  for (let pixel = 0; pixel < cosmosMask.data.length; pixel += 4) {
    const alpha = cosmosMask.data[pixel + 3];

    if (alpha === 0) continue;

    const point = pixel / 4;
    const x = point % width;
    const y = Math.floor(point / width);
    const cellX = Math.floor(x / (7 * pixelRatio));
    const cellY = Math.floor(y / (7 * pixelRatio));
    const seed = Math.sin(cellX * 127.1 + cellY * 311.7) * 43758.5453;
    const random = seed - Math.floor(seed);
    const direction = random * Math.PI * 2;
    const normalX = Math.cos(direction) * 0.72;
    const normalY = Math.sin(direction) * 0.72;
    const sparkle = Math.max(0, (normalX * viewX + normalY * viewY + 0.72) / viewLength);
    const intensity = 0.16 + Math.pow(sparkle, 5) * (0.7 + Math.sin(time * 4 + random * 20) * 0.12);
    const hue = 185 + random * 150 + (viewX - viewY) * 25;
    const red = Math.round(128 + 127 * Math.sin((hue + 0) * Math.PI / 180));
    const green = Math.round(128 + 127 * Math.sin((hue + 120) * Math.PI / 180));
    const blue = Math.round(128 + 127 * Math.sin((hue + 240) * Math.PI / 180));

    output.data[pixel] = Math.round(red * intensity + 255 * sparkle * 0.28);
    output.data[pixel + 1] = Math.round(green * intensity + 255 * sparkle * 0.28);
    output.data[pixel + 2] = Math.round(blue * intensity + 255 * sparkle * 0.28);
    output.data[pixel + 3] = Math.round(alpha * Math.min(1, 0.24 + intensity));
  }

  context.putImageData(output, 0, 0);
}

function renderMascotTilt() {
  const easing = 0.08;

  mascotTilt.currentX += (mascotTilt.targetX - mascotTilt.currentX) * easing;
  mascotTilt.currentY += (mascotTilt.targetY - mascotTilt.currentY) * easing;
  mascotTilt.currentHoloX += (mascotTilt.targetHoloX - mascotTilt.currentHoloX) * easing;
  mascotTilt.currentHoloY += (mascotTilt.targetHoloY - mascotTilt.currentHoloY) * easing;
  mascotHolo.style.setProperty('--mascot-rotate-x', `${mascotTilt.currentX.toFixed(3)}deg`);
  mascotHolo.style.setProperty('--mascot-rotate-y', `${mascotTilt.currentY.toFixed(3)}deg`);
  mascotHolo.style.setProperty('--holo-color-x', `${(50 + mascotTilt.currentHoloX * 50).toFixed(2)}%`);
  mascotHolo.style.setProperty('--holo-color-y', `${(50 + mascotTilt.currentHoloY * 50).toFixed(2)}%`);
  const tiltDistance = Math.min(1, Math.hypot(mascotTilt.currentHoloX, mascotTilt.currentHoloY));
  const lightX = 50 - mascotTilt.currentHoloX * 32;
  const lightY = 50 - mascotTilt.currentHoloY * 32;
  const surfaceBrightness = 1.015 + tiltDistance * 0.085;
  mascotHolo.style.setProperty('--holo-light-x', `${lightX.toFixed(2)}%`);
  mascotHolo.style.setProperty('--holo-light-y', `${lightY.toFixed(2)}%`);
  mascotHolo.style.setProperty('--mascot-surface-brightness', surfaceBrightness.toFixed(3));
  mascotHolo.style.setProperty('--holo-hue', `${Math.round(mascotTilt.currentHoloX * 21 - mascotTilt.currentHoloY * 12)}deg`);
  drawMascotCosmos();

  if (mascotHolo.classList.contains('is-hovered') || Math.abs(mascotTilt.targetX - mascotTilt.currentX) > 0.01 || Math.abs(mascotTilt.targetY - mascotTilt.currentY) > 0.01 || Math.abs(mascotTilt.targetHoloX - mascotTilt.currentHoloX) > 0.01 || Math.abs(mascotTilt.targetHoloY - mascotTilt.currentHoloY) > 0.01) {
    mascotTiltFrame = requestAnimationFrame(renderMascotTilt);
    return;
  }

  mascotTiltFrame = undefined;
}

function updateMascotTilt() {
  if (!mascotTiltFrame) mascotTiltFrame = requestAnimationFrame(renderMascotTilt);
}

function resetMascotTilt() {
  mascotTilt.targetHoloX = 0;
  mascotTilt.targetHoloY = 0;
  mascotTilt.targetX = 0;
  mascotTilt.targetY = 0;
  mascotHolo.classList.remove('is-hovered');
  mascotHolo.style.setProperty('--holo-brightness', '1');
  mascotHolo.style.setProperty('--mascot-surface-brightness', '1');
  updateMascotTilt();
}

mascotHolo.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse') return;

  const bounds = mascotHolo.getBoundingClientRect();
  const pointerX = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
  const pointerY = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));

  mascotTilt.targetX = (0.5 - pointerY) * 18;
  mascotTilt.targetY = (pointerX - 0.5) * 18;
  mascotHolo.style.setProperty('--holo-x', `${pointerX * 100}%`);
  mascotHolo.style.setProperty('--holo-y', `${pointerY * 100}%`);
  mascotHolo.classList.add('is-hovered');
  updateMascotCosmos(pointerX, pointerY);
  updateMascotTilt();
});

mascotHolo.addEventListener('pointerleave', () => {
  resetMascotTilt();
});
function activateMascotHolo(event) {
  const bounds = mascotHolo.getBoundingClientRect();
  const pointerX = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
  const pointerY = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));

  mascotTilt.targetX = (0.5 - pointerY) * 18;
  mascotTilt.targetY = (pointerX - 0.5) * 18;
  mascotHolo.classList.add('is-hovered');
  updateMascotCosmos(pointerX, pointerY);
  updateMascotTilt();

  window.clearTimeout(mascotTouchTimer);
  mascotTouchTimer = window.setTimeout(resetMascotTilt, 2_500);
}

mascotHolo.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse') return;

  activateMascotHolo(event);
});
mascotHolo.addEventListener('click', (event) => {
  if (!window.matchMedia('(hover: none)').matches) return;

  activateMascotHolo(event);
});
mascotHolo.addEventListener('pointercancel', () => {
  resetMascotTilt();
});
window.addEventListener('blur', () => {
  resetMascotTilt();
});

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
    shakenLetter.style.setProperty('--shake-rotation', `${(Math.random() - 0.5) * 1.6}deg`);
    shakenLetter.style.setProperty('--shake-rotation-alt', `${(Math.random() - 0.5) * 1.6}deg`);
    shakenLetter.style.setProperty('--shake-x-end', `${(Math.random() - 0.5) * 0.07}em`);
    shakenLetter.style.setProperty('--shake-y-end', `${(Math.random() - 0.5) * 0.06}em`);
    shakenLetter.style.setProperty('--shake-rotation-end', `${(Math.random() - 0.5) * 1.1}deg`);
    shakenLetter.addEventListener('animationend', () => {
      shakenLetter.replaceWith(shakenLetter.textContent);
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

  if (!shouldAnimate) {
    unit.textContent = `${valueText}${labelText}`;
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

const reduceShineMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

reduceShineMotion.addEventListener('change', () => {
  if (reduceShineMotion.matches) {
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
