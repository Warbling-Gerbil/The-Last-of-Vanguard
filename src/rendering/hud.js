
// hud.js
// Draws the screen-space HUD.
//
// Displays:
// - Player health using heart.png and darkenedHeart.png.
// - Collected coins beside a coin sprite.
// - The level timer in the top-right corner.
//
// Heart and coin images are scaled down with image smoothing disabled
// to preserve their pixel-art appearance.
//
// The timer uses an offscreen canvas and nearest-neighbor scaling
// to keep the Silver font crisp.

import {
  TIMER_FONT_NAME,
  TIMER_NATIVE_FONT_SIZE,
  TIMER_SCALE,
  TIMER_MARGIN,
  TIMER_COLOR,
} from '../utils/constants.js';

const REFERENCE_TEXT = '88:88.88';

let offscreenCanvas = null;
let offscreenCtx = null;
let boxWidth = null;
let boxHeight = null;

// Draws the player's health using image-based heart icons.
function drawHealth(ctx, player, heartImage, darkenedHeartImage) {
  const HEART_SIZE = 36;
  const HEART_SPACING = 31;

  const START_X = TIMER_MARGIN;
  const START_Y = TIMER_MARGIN + 2;

  for (let i = 0; i < player.maxHealth; i++) {
    const image = i < player.health
      ? heartImage
      : darkenedHeartImage;

    // Skip an image if it failed to load or is unavailable.
    if (!image || !image.complete || image.naturalWidth === 0) {
      continue;
    }

    ctx.drawImage(
      image,
      START_X + i * HEART_SPACING,
      START_Y,
      HEART_SIZE,
      HEART_SIZE
    );
  }
}

export function drawHUD(
  ctx,
  player,
  coinCount,
  coinImage,
  heartImage,
  darkenedHeartImage
) {
  ctx.save();

  // Use nearest-neighbor scaling for the pixel-art icons.
  const previousSmoothing = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  // Draw player health in the top-left corner.
  drawHealth(
    ctx,
    player,
    heartImage,
    darkenedHeartImage
  );

  // Draw the coin icon and collected coin count below health.
  const coinSize = 32;
  const coinX = TIMER_MARGIN;
  const coinY = 48;

  if (
    coinImage &&
    coinImage.complete &&
    coinImage.naturalWidth > 0
  ) {
    ctx.drawImage(
      coinImage,
      coinX,
      coinY,
      coinSize,
      coinSize
    );
  }

  // Larger counter with adjusted vertical alignment.
  ctx.font = `30px "${TIMER_FONT_NAME}"`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  ctx.fillText(
    String(coinCount),
    coinX + coinSize + 10,
    coinY + coinSize / 2 + 5
  );

  ctx.imageSmoothingEnabled = previousSmoothing;

  ctx.restore();
}

function getOffscreenCtx() {
  if (!offscreenCanvas) {
    offscreenCanvas = document.createElement('canvas');
    offscreenCtx = offscreenCanvas.getContext('2d');
  }

  return offscreenCtx;
}

function getBoxSize(octx) {
  if (boxWidth === null) {
    octx.font = `${TIMER_NATIVE_FONT_SIZE}px "${TIMER_FONT_NAME}"`;

    const metrics = octx.measureText(REFERENCE_TEXT);

    boxWidth = Math.ceil(metrics.width);
    boxHeight = Math.ceil(TIMER_NATIVE_FONT_SIZE * 1.2);

    offscreenCanvas.width = boxWidth;
    offscreenCanvas.height = boxHeight;
  }

  return { boxWidth, boxHeight };
}

export function drawTimer(ctx, canvasWidth, timerText) {
  const octx = getOffscreenCtx();

  getBoxSize(octx);

  octx.clearRect(0, 0, boxWidth, boxHeight);
  octx.imageSmoothingEnabled = false;
  octx.font = `${TIMER_NATIVE_FONT_SIZE}px "${TIMER_FONT_NAME}"`;
  octx.fillStyle = TIMER_COLOR;
  octx.textBaseline = 'top';
  octx.textAlign = 'left';

  octx.fillText(timerText, 0, 0);

  const imageData = octx.getImageData(
    0,
    0,
    boxWidth,
    boxHeight
  );

  const data = imageData.data;

  for (let i = 3; i < data.length; i += 4) {
    data[i] = data[i] >= 128 ? 255 : 0;
  }

  octx.putImageData(imageData, 0, 0);

  const drawWidth = boxWidth * TIMER_SCALE;
  const drawHeight = boxHeight * TIMER_SCALE;

  const drawX = Math.floor(
    canvasWidth - drawWidth - TIMER_MARGIN
  );

  const drawY = Math.floor(TIMER_MARGIN);

  ctx.drawImage(
    offscreenCanvas,
    drawX,
    drawY,
    drawWidth,
    drawHeight
  );
}
