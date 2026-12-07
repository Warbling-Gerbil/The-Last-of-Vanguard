
// howToPlay.js
// How to Play screen for The Last of the Vanguard.
//
// Displays the basic controls and the player's objective.
// Uses the same mouse-driven Back button behavior as the Credits screen.

import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  TIMER_FONT_NAME,
} from '../utils/constants.js';

export class HowToPlayScreen {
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
      'HOW TO PLAY',
      CANVAS_WIDTH / 2,
      75
    );

    // --- Controls ---

    const controls = [
      {
        label: 'MOVEMENT',
        instruction: 'WASD / ARROW KEYS',
        y: 155,
      },
      {
        label: 'JUMP',
        instruction: 'SPACE / UP ARROW',
        y: 220,
      },
      {
        label: 'ATTACK',
        instruction: 'J / X / LEFT MOUSE BUTTON',
        y: 285,
      },
    ];

    for (const control of controls) {
      // Control heading.
      ctx.font = `20px "${TIMER_FONT_NAME}"`;
      ctx.fillStyle = '#ffffff';

      ctx.fillText(
        control.label,
        CANVAS_WIDTH / 2,
        control.y
      );

      // Key or button instructions.
      ctx.font = `16px "${TIMER_FONT_NAME}"`;
      ctx.fillStyle = '#888888';

      ctx.fillText(
        control.instruction,
        CANVAS_WIDTH / 2,
        control.y + 27
      );
    }

    // --- Objective ---

    ctx.font = `20px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#ffffff';

    ctx.fillText(
      'YOUR OBJECTIVE',
      CANVAS_WIDTH / 2,
      365
    );

    ctx.font = `16px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#888888';

    ctx.fillText(
      'FIND YOUR WAY TO THE END OF THE MAP.',
      CANVAS_WIDTH / 2,
      391
    );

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
