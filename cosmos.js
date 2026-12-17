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
  const canvas = globalThis.document ? document.createElement('canvas') : new OffscreenCanvas(1, 1);
  const width = canvas.width = Math.ceil(foilWidth / scale);
  const height = canvas.height = Math.ceil(foilHeight / scale);
  const ctx = canvas.getContext('2d');
  const left = Math.floor(Math.random() * (texture.width - width * 6));
  const top = Math.floor(Math.random() * (texture.height - height * 6));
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
  return shapes.map(createFacet);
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

function createFoilPainter(mascotCosmos) {
  const ctx = mascotCosmos.getContext('2d');
  mascotCosmos.width = foilWidth * 2;
  mascotCosmos.height = foilHeight * 2;
  ctx.scale(2, 2);

  const flecks = createCosmosPattern();
  const blueFoil = ['#69c5df', '#8ba5ec', '#98e2e2', '#b2d8fa'];
  const ivoryFoil = ['#b58953', '#cf9d4c', '#ac9076', '#e3b067'];

  function paint(tilt, dark) {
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
  }

  return {
    paint,
    addPrint(texture) {
      flecks.push(...readCosmosPrint(texture).map(createFacet));
    },
  };
}

if (!globalThis.document) {
  let painter;
  let latest;
  onmessage = ({ data }) => {
    if (data.canvas) painter = createFoilPainter(data.canvas);
    else if (data.texture) {
      painter.addPrint(data.texture);
      data.texture.close();
      if (latest) painter.paint(latest, latest.dark);
    } else {
      latest = data;
      painter.paint(data, data.dark);
    }
  };
}
