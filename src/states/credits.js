
// credits.js
// Credits screen for The Last of the Vanguard.
//
// Displays the people and tools involved in creating the game.
// The credits are organized by category and can be expanded as
// additional contributors and assets are added.
//
// The screen is mouse-driven and includes a Back button.

import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  TIMER_FONT_NAME,
} from '../utils/constants.js';

const CREDIT_CATEGORIES = [
  {
    name: 'CODERS',
    contributors: 'Warbling_Gerbil  |  ChatGPT  |  Claude  |  Gemini',
  },
  {
    name: 'ART',
    contributors: 'Warbling_Gerbil  |  Gemini  |  Copilot  |  PixelLab',
  },
  {
    name: 'SOUND',
    contributors: 'Warbling_Gerbil | Suno | aldrenikos | theChAOTiC | floraphonic | SoundReality | CEOofobamiumresearch | freesound_community | Ricky-Jan',
  },
];

export class CreditsScreen {
  constructor() {
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseClicked = false;

    // Back button in the lower-left corner.
    this.backButton = {
      x: 24,
      y: CANVAS_HEIGHT - 60,
      width: 120,
      height: 36,
    };

    // Convert browser mouse coordinates into canvas coordinates.
    window.addEventListener('mousemove', (event) => {
      const canvas = document.getElementById('game-canvas');
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();

      this.mouseX =
        (event.clientX - rect.left) *
        (CANVAS_WIDTH / rect.width);

      this.mouseY =
        (event.clientY - rect.top) *
        (CANVAS_HEIGHT / rect.height);
    });

    window.addEventListener('mousedown', (event) => {
      if (event.button === 0) {
        this.mouseClicked = true;
      }
    });
  }

  update() {
    if (!this.mouseClicked) {
      return null;
    }

    this.mouseClicked = false;

    if (this.isMouseOverBackButton()) {
      return 'BACK';
    }

    return null;
  }

  // Clears clicks that occurred while another screen was active.
  clearInput() {
    this.mouseClicked = false;
  }

  isMouseOverBackButton() {
    return (
      this.mouseX >= this.backButton.x &&
      this.mouseX <= this.backButton.x + this.backButton.width &&
      this.mouseY >= this.backButton.y &&
      this.mouseY <= this.backButton.y + this.backButton.height
    );
  }

  draw(ctx) {
    // --- Background ---

    ctx.fillStyle = '#0a0a12';
    ctx.fillRect(
      0,
      0,
      CANVAS_WIDTH,
      CANVAS_HEIGHT
    );

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // --- Title ---

    ctx.font = `32px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#ffffff';

    ctx.fillText(
      'CREDITS',
      CANVAS_WIDTH / 2,
      75
    );

    // --- Contributor categories ---

    const categoryPositions = [155, 245, 335];

    for (let i = 0; i < CREDIT_CATEGORIES.length; i++) {
      const category = CREDIT_CATEGORIES[i];
      const y = categoryPositions[i];

      // Category heading.
      ctx.font = `20px "${TIMER_FONT_NAME}"`;
      ctx.fillStyle = '#ffffff';

      ctx.fillText(
        category.name,
        CANVAS_WIDTH / 2,
        y
      );

      // Contributor names.
      ctx.font = `16px "${TIMER_FONT_NAME}"`;
      ctx.fillStyle = '#888888';

      ctx.fillText(
        category.contributors,
        CANVAS_WIDTH / 2,
        y + 27
      );
    }

    // --- Back button ---

    const backHovered = this.isMouseOverBackButton();

    ctx.font = `20px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = backHovered
      ? '#ffffff'
      : '#888888';

    if (backHovered) {
      ctx.fillText(
        '>',
        34,
        this.backButton.y + this.backButton.height / 2
      );
    }

    ctx.fillText(
      'BACK',
      55,
      this.backButton.y + this.backButton.height / 2
    );

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
}
