
// menu.js
// Main menu state for The Last of the Vanguard.
//
// The menu is mouse-driven. Buttons highlight when the mouse is hovering
// over them and activate when clicked. Keyboard controls are intentionally
// not used here; gameplay input remains separate from menu interaction.
//
// Layout:
// - All main menu buttons sit in the lower third of the screen.
// - OPTIONS is positioned to the left.
// - START GAME is the largest button, centered between the others.
// - HOW TO PLAY is positioned to the right.
// - CREDITS is centered beneath the main buttons.
//
// Hover behavior:
// - The hovered option becomes white, bold, and slightly larger.
// - No additional arrow is displayed.
//
// Hitboxes:
// - Each option has an independent hitbox.
// - Hitboxes are sized around the text to prevent overlap.

import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  TIMER_FONT_NAME,
} from '../utils/constants.js';

const MENU_OPTIONS = [
  'START GAME',
  'OPTIONS',
  'HOW TO PLAY',
  'CREDITS',
];

// Visual button layout in canvas coordinates.
const MENU_BUTTONS = [
  // START GAME
  {
    x: CANVAS_WIDTH / 2 - 150,
    y: 320,
    width: 300,
    height: 58,
  },

  // OPTIONS
  {
    x: CANVAS_WIDTH / 2 - 190,
    y: 326,
    width: 140,
    height: 46,
  },

  // HOW TO PLAY
  {
    x: CANVAS_WIDTH / 2 + 50,
    y: 326,
    width: 140,
    height: 46,
  },

  // CREDITS
  {
    x: CANVAS_WIDTH / 2 - 100,
    y: 390,
    width: 200,
    height: 46,
  },
];

// Independent mouse hitbox widths, centered on each option.
const HITBOX_WIDTHS = [
  160, // START GAME
  90,  // OPTIONS
  120, // HOW TO PLAY
  100, // CREDITS
];

export class MainMenu {
  constructor() {
    // Mouse position in canvas coordinates.
    this.mouseX = 0;
    this.mouseY = 0;

    // Tracks whether a left mouse click happened since the previous update.
    this.mouseClicked = false;

    // Visual button rectangles.
    this.buttons = MENU_BUTTONS.map((button) => ({
      ...button,
    }));

    window.addEventListener('mousemove', (event) => {
      const canvas = document.getElementById('game-canvas');

      if (!canvas) {
        return;
      }

      const rect = canvas.getBoundingClientRect();

      // Convert browser coordinates into the canvas's internal
      // 800x480 coordinate system.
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

    const hoveredIndex = this.getHoveredButton();

    if (hoveredIndex === -1) {
      return null;
    }

    return MENU_OPTIONS[hoveredIndex];
  }

  // Clears clicks that occurred while another screen was active.
  clearInput() {
    this.mouseClicked = false;
  }

  getHoveredButton() {
    for (let i = 0; i < this.buttons.length; i++) {
      const button = this.buttons[i];

      // Use a separate, narrower hitbox centered on the visible text.
      const hitboxWidth = HITBOX_WIDTHS[i];
      const centerX = button.x + button.width / 2;
      const centerY = button.y + button.height / 2;

      const left = centerX - hitboxWidth / 2;
      const right = centerX + hitboxWidth / 2;

      const top = centerY - 23;
      const bottom = centerY + 23;

      if (
        this.mouseX >= left &&
        this.mouseX <= right &&
        this.mouseY >= top &&
        this.mouseY <= bottom
      ) {
        return i;
      }
    }

    return -1;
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

    // --- Title ---

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `32px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#ffffff';

    ctx.fillText(
      'THE LAST OF',
      CANVAS_WIDTH / 2,
      110
    );

    ctx.fillText(
      'THE VANGUARD',
      CANVAS_WIDTH / 2,
      150
    );

    // --- Menu buttons ---

    const hoveredIndex = this.getHoveredButton();

    for (let i = 0; i < MENU_OPTIONS.length; i++) {
      const button = this.buttons[i];
      const hovered = i === hoveredIndex;
      const isStartButton = i === 0;

      // Hovered options become slightly larger and bold.
      let fontSize = isStartButton ? 28 : 20;

      if (hovered) {
        fontSize += 3;
      }

      ctx.font = hovered
        ? `bold ${fontSize}px "${TIMER_FONT_NAME}"`
        : `${fontSize}px "${TIMER_FONT_NAME}"`;

      ctx.fillStyle = hovered
        ? '#ffffff'
        : '#888888';

      const centerX = button.x + button.width / 2;
      const centerY = button.y + button.height / 2;

      ctx.fillText(
        MENU_OPTIONS[i],
        centerX,
        centerY
      );
    }

    // --- Controls hint ---

    ctx.font = `12px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#666666';

    ctx.fillText(
      'CLICK TO SELECT',
      CANVAS_WIDTH / 2,
      CANVAS_HEIGHT - 20
    );

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
}
