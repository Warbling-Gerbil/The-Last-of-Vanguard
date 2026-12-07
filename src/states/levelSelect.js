// levelSelect.js
// Level selection screen for The Last of the Vanguard.
//
// Features:
// - Three selectable level nodes.
// - Dotted pixel-style connections.
// - Locked levels until previous levels are completed.
// - Pixel-style level numbers and padlocks.
// - Button to return to the main menu.

import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  TIMER_FONT_NAME,
} from '../utils/constants.js';

const LEVEL_NODES = [
  { level: 1, x: 145, y: 205 },
  { level: 2, x: 400, y: 205 },
  { level: 3, x: 655, y: 205 },
];

const NODE_SIZE = 76;
const PIXEL = 6;

const MENU_BUTTON = {
  x: CANVAS_WIDTH / 2 - 120,
  y: 365,
  width: 240,
  height: 48,
};

// Five-by-seven bitmap digits.
// Each "1" represents one pixel.
const PIXEL_DIGITS = {
  1: [
    '00100',
    '01100',
    '00100',
    '00100',
    '00100',
    '00100',
    '01110',
  ],
  2: [
    '01110',
    '10001',
    '00001',
    '00010',
    '00100',
    '01000',
    '11111',
  ],
  3: [
    '11110',
    '00001',
    '00001',
    '01110',
    '00001',
    '00001',
    '11110',
  ],
};

export class LevelSelect {
  update(mouseX, mouseY, clicked, highestUnlockedLevel) {
    if (!clicked) return null;

    // Check the level nodes.
    for (const node of LEVEL_NODES) {
      const unlocked =
        node.level <= highestUnlockedLevel;

      if (!unlocked) continue;

      const left = node.x - NODE_SIZE / 2;
      const top = node.y - NODE_SIZE / 2;

      const insideNode =
        mouseX >= left &&
        mouseX <= left + NODE_SIZE &&
        mouseY >= top &&
        mouseY <= top + NODE_SIZE;

      if (insideNode) {
        return node.level;
      }
    }

    // Check the main menu button.
    const insideMenuButton =
      mouseX >= MENU_BUTTON.x &&
      mouseX <= MENU_BUTTON.x + MENU_BUTTON.width &&
      mouseY >= MENU_BUTTON.y &&
      mouseY <= MENU_BUTTON.y + MENU_BUTTON.height;

    if (insideMenuButton) {
      return 'MENU';
    }

    return null;
  }

  draw(ctx, highestUnlockedLevel, mouseX, mouseY) {
    ctx.save();

    ctx.imageSmoothingEnabled = false;

    // Background.
    ctx.fillStyle = '#000000';
    ctx.fillRect(
      0,
      0,
      CANVAS_WIDTH,
      CANVAS_HEIGHT
    );

    // Screen title.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `48px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#ffffff';

    ctx.fillText(
      'SELECT LEVEL',
      CANVAS_WIDTH / 2,
      75
    );

    // Draw the dotted connections behind the nodes.
    this.drawConnections(ctx);

    // Draw each level node.
    for (const node of LEVEL_NODES) {
      const unlocked =
        node.level <= highestUnlockedLevel;

      const hovered =
        mouseX >= node.x - NODE_SIZE / 2 &&
        mouseX <= node.x + NODE_SIZE / 2 &&
        mouseY >= node.y - NODE_SIZE / 2 &&
        mouseY <= node.y + NODE_SIZE / 2;

      this.drawNode(
        ctx,
        node,
        unlocked,
        hovered
      );
    }

    // Menu button.
    const menuHovered =
      mouseX >= MENU_BUTTON.x &&
      mouseX <= MENU_BUTTON.x + MENU_BUTTON.width &&
      mouseY >= MENU_BUTTON.y &&
      mouseY <= MENU_BUTTON.y + MENU_BUTTON.height;

    ctx.fillStyle = menuHovered
      ? '#ffffff'
      : '#888888';

    ctx.font = `22px "${TIMER_FONT_NAME}"`;

    if (menuHovered) {
      ctx.fillText(
        '>',
        MENU_BUTTON.x + 20,
        MENU_BUTTON.y + MENU_BUTTON.height / 2
      );
    }

    ctx.fillText(
      'MAIN MENU',
      MENU_BUTTON.x + MENU_BUTTON.width / 2,
      MENU_BUTTON.y + MENU_BUTTON.height / 2
    );

    ctx.font = `12px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#555555';

    ctx.fillText(
      'CLICK TO SELECT',
      CANVAS_WIDTH / 2,
      CANVAS_HEIGHT - 25
    );

    ctx.restore();
  }

  drawConnections(ctx) {
    ctx.fillStyle = '#666666';

    for (let i = 0; i < LEVEL_NODES.length - 1; i++) {
      const start = LEVEL_NODES[i];
      const end = LEVEL_NODES[i + 1];

      const startX = start.x + NODE_SIZE / 2 + 8;
      const endX = end.x - NODE_SIZE / 2 - 8;

      const centerY = start.y;

      // Small square dots instead of a smooth dotted line.
      const dotSize = 5;
      const dotSpacing = 15;

      for (
        let x = startX;
        x < endX;
        x += dotSpacing
      ) {
        ctx.fillRect(
          x,
          centerY - dotSize / 2,
          dotSize,
          dotSize
        );
      }
    }
  }

  drawNode(ctx, node, unlocked, hovered) {
    const left = node.x - NODE_SIZE / 2;
    const top = node.y - NODE_SIZE / 2;

    const outerColor = unlocked
      ? (hovered ? '#ffffff' : '#aaaaaa')
      : '#444444';

    const innerColor = unlocked
      ? '#202020'
      : '#101010';

    // Main square.
    ctx.fillStyle = outerColor;
    ctx.fillRect(
      left,
      top,
      NODE_SIZE,
      NODE_SIZE
    );

    // Inset square creates a blocky border.
    ctx.fillStyle = innerColor;
    ctx.fillRect(
      left + PIXEL,
      top + PIXEL,
      NODE_SIZE - PIXEL * 2,
      NODE_SIZE - PIXEL * 2
    );

    if (unlocked) {
      this.drawPixelNumber(
        ctx,
        node.level,
        node.x,
        node.y,
        hovered ? '#ffffff' : '#cccccc'
      );
    } else {
      this.drawLock(
        ctx,
        node.x,
        node.y
      );
    }

    // Level label.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `20px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = unlocked ? '#aaaaaa' : '#555555';

    ctx.fillText(
      `LEVEL ${node.level}`,
      node.x,
      top + NODE_SIZE + 32
    );
  }

  drawPixelNumber(ctx, number, centerX, centerY, color) {
    const pattern = PIXEL_DIGITS[number];

    if (!pattern) return;

    const pixelSize = 5;
    const width = pattern[0].length * pixelSize;
    const height = pattern.length * pixelSize;

    const startX = Math.floor(centerX - width / 2);
    const startY = Math.floor(centerY - height / 2);

    ctx.fillStyle = color;

    for (let row = 0; row < pattern.length; row++) {
      for (let col = 0; col < pattern[row].length; col++) {
        if (pattern[row][col] !== '1') continue;

        ctx.fillRect(
          startX + col * pixelSize,
          startY + row * pixelSize,
          pixelSize,
          pixelSize
        );
      }
    }
  }

  drawLock(ctx, centerX, centerY) {
    const x = Math.floor(centerX);
    const y = Math.floor(centerY);

    // Lock shackle.
    ctx.fillStyle = '#666666';

    ctx.fillRect(x - 12, y - 17, 6, 6);
    ctx.fillRect(x + 6, y - 17, 6, 6);
    ctx.fillRect(x - 12, y - 11, 6, 6);
    ctx.fillRect(x + 6, y - 11, 6, 6);

    ctx.fillRect(x - 6, y - 23, 12, 6);

    // Lock body.
    ctx.fillStyle = '#888888';

    ctx.fillRect(
      x - 18,
      y - 5,
      36,
      30
    );

    // Dark center.
    ctx.fillStyle = '#333333';

    ctx.fillRect(
      x - 6,
      y + 2,
      12,
      12
    );

    // Keyhole.
    ctx.fillStyle = '#aaaaaa';

    ctx.fillRect(
      x - 2,
      y + 5,
      4,
      8
    );
  }
}