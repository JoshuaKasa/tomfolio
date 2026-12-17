// Physics, input and positioning stay on the page. Only the sprite is rasterized here.
importScripts('gait.js?v=2', 'walker.js?v=4', 'defense.js?v=7', 'pet.js?v=8', 'sprite.js?v=8');

const surface = new OffscreenCanvas(160, 140);
const ctx = surface.getContext('2d');
const spray = new OffscreenCanvas(1, 1);
const sprayCtx = spray.getContext('2d');
let mist, vapor, belly;
let jets = [];

Promise.all([beetleSprite.loadSprite('spray.png'), beetleSprite.loadSprite('vapor.png'),
  beetleSprite.loadSprite('hanging.png'), beetleSprite.ready])
  .then(images => {
    [mist, vapor, belly] = images;
    postMessage('ready');
  }, () => postMessage('unavailable'));

function renderSpray({ width, height, x, y, zoom, plumes, times }) {
  if (spray.width !== width) spray.width = width;
  if (spray.height !== height) spray.height = height;
  sprayCtx.setTransform(zoom, 0, 0, zoom, x, y);
  if (plumes) jets = plumes;
  for (const [i, jet] of jets.entries()) {
    jet.time = 0;
    BeetlePlume.prototype.advance.call(jet, times[i]);
    beetleSprite.drawSpray(sprayCtx, mist, vapor, jet);
  }
  return spray.transferToImageBitmap();
}

onmessage = ({ data }) => {
  const { angle, legs, time, action, held } = data;
  if (held) {
    if (surface.width !== 192) surface.width = surface.height = 192;
    beetleSprite.drawHeld(ctx, belly, held);
  } else {
    if (surface.width !== 160) {
      surface.width = 160;
      surface.height = 140;
    }
    // Structured cloning preserves the grooming state but not its IK methods.
    if (action.groom) Object.setPrototypeOf(action.groom, BeetleGroom.prototype);
    beetleSprite.draw(ctx, angle, legs, time, 'walk', action);
  }
  const image = surface.transferToImageBitmap();
  const cloud = data.spray && renderSpray(data.spray);
  if (!cloud && jets.length) {
    jets = [];
    spray.width = spray.height = 1;
  }
  postMessage({ image, cloud }, cloud ? [image, cloud] : [image]);
};
