// worldTextManager.js
// Displays instructional text placed in the Tiled comments object layer
// and the level title when entering or restarting a level.
//
// Responsibilities:
// - Stores world-space instructional text placements.
// - Animates all comments together with a subtle vertical wave.
// - Draws text using the game's Silver font.
// - Supports multiline instructional messages.
// - Keeps comments anchored to the level so they move with the camera.
// - Displays a temporary level title when entering or restarting a level.
// - Centers the level title on the screen.
// - Positions comments behind the player and all enemies through draw order.

import { TIMER_FONT_NAME } from '../utils/constants.js';

// Level title display settings.
const LEVEL_TITLE_DURATION = 2.25;
const LEVEL_TITLE_FADE_IN_DURATION = 1.0;
const LEVEL_TITLE_FADE_OUT_DURATION = 0.5;
const LEVEL_TITLE_FONT_SIZE = 32;

export class WorldTextManager {
  constructor(commentSpawns = [], levelNumber = null) {
    this.elapsedTime = 0;

    this.comments = commentSpawns.map((comment) => ({
      x: comment.x,

      // Move the text down by one tile from its Tiled placement.
      y: comment.y + 32,

      text: comment.text,
    }));

    this.levelTitle = null;
    this.levelTitleElapsed = 0;

    // Display the level title immediately when the manager is created.
    if (levelNumber !== null && levelNumber !== undefined) {
      this.showLevelTitle(levelNumber);
    }
  }

  // Starts or restarts the level title display.
  showLevelTitle(levelNumber) {
    this.levelTitle = `Level ${levelNumber}`;
    this.levelTitleElapsed = 0;
  }

  update(dt) {
    this.elapsedTime += dt;

    if (this.levelTitle !== null) {
      this.levelTitleElapsed += dt;

      if (this.levelTitleElapsed >= LEVEL_TITLE_DURATION) {
        this.levelTitle = null;
      }
    }
  }

  draw(ctx, camera) {
    const zoom = camera.zoom || 1;

    // One shared offset keeps every comment waving in sync.
    const floatOffset = Math.sin(this.elapsedTime * 2) * 2;

    const lineHeight = 14 * zoom;

    ctx.save();

    // Standard instructional comment styling.
    ctx.font = `${12 * zoom}px "${TIMER_FONT_NAME}"`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineJoin = 'round';

    // Draw instructional comments in world space.
    for (const comment of this.comments) {
      const screenX = (comment.x - camera.x) * zoom;

      const screenY =
        (comment.y - camera.y - 7 + floatOffset) * zoom;

      const lines = comment.text.split('\n');

      lines.forEach((line, index) => {
        const lineY = screenY + index * lineHeight;

        ctx.lineWidth = 2 * zoom;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
        ctx.strokeText(line, screenX, lineY);

        ctx.fillStyle = '#a99b7d';
        ctx.fillText(line, screenX, lineY);
      });
    }

    // Draw the temporary level title in screen space.
    if (this.levelTitle !== null) {
      // Fade in over the first second.
      const fadeInProgress = Math.min(
        1,
        this.levelTitleElapsed / LEVEL_TITLE_FADE_IN_DURATION
      );

      // Begin fading out near the end of the display duration.
      const fadeOutStart =
        LEVEL_TITLE_DURATION - LEVEL_TITLE_FADE_OUT_DURATION;

      const fadeOutProgress = Math.max(
        0,
        Math.min(
          1,
          (this.levelTitleElapsed - fadeOutStart) /
            LEVEL_TITLE_FADE_OUT_DURATION
        )
      );

      const alpha = fadeInProgress * (1 - fadeOutProgress);

      // Center the title horizontally and position it above screen center.
      const screenX = ctx.canvas.width / 2;
      const screenY = ctx.canvas.height * 0.3;

      ctx.globalAlpha = alpha;

      ctx.font =
        `${LEVEL_TITLE_FONT_SIZE * zoom}px "${TIMER_FONT_NAME}"`;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.lineWidth = 3 * zoom;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.95)';
      ctx.fillStyle = '#c9b58e';

      ctx.strokeText(this.levelTitle, screenX, screenY);
      ctx.fillText(this.levelTitle, screenX, screenY);
    }

    ctx.restore();
  }
}