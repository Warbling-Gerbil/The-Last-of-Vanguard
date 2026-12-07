
// darkMage.js
// Dark Mage boss entity.
//
// Sprite sheet layout (600x400):
// - Hover:         3 frames, 64x96, starting at y=0.
// - Staff attack:  5 frames, 64x96, starting at y=96.
// - Dash:          5 frames, 96x96, starting at y=192.
// - Ground strike: 6 frames, 96x96, starting at y=304.
//
// Hover and staff animations face forward.
// Dash and ground-strike animations are directional.
//
// Appearance:
// - The Mage begins floating immediately when spawned.
// - The Mage fades into view instead of appearing suddenly.
// - The normal hover and staff position is one 32px tile higher.
// - The Mage flashes white briefly when damaged.
// - When defeated, the Mage progressively turns white and fades away.
//
// Movement:
// - Hover animation no longer overwrites externally controlled movement.
// - The encounter manager controls the Mage's position during attacks.
// - Animation changes preserve the Mage's center position.

const HOVER_WIDTH = 64;
const HOVER_HEIGHT = 96;

const LARGE_FRAME_WIDTH = 96;
const LARGE_FRAME_HEIGHT = 96;

const MAGE_HIT_SOUND = 'assets/audio/enemyHit.wav';
const MAGE_FADE_DURATION = 1.2;
const MAGE_HIT_FLASH_DURATION = 0.22;

// Defeat animation.
const MAGE_DEATH_DURATION = 1.1;
const MAGE_DEATH_WHITE_DURATION = 0.55;

// Hover movement.
const HOVER_BOB_AMOUNT = 4;
const HOVER_BOB_SPEED = 2.2;

const ANIMATIONS = {
  hover: {
    width: HOVER_WIDTH,
    height: HOVER_HEIGHT,
    frames: [
      { x: 0, y: 0 },
      { x: 64, y: 0 },
      { x: 128, y: 0 },
    ],
    frameTime: 0.18,
    loop: true,
    directional: false,
  },

  staffRaise: {
    width: HOVER_WIDTH,
    height: HOVER_HEIGHT,
    frames: [
      { x: 0, y: 96 },
      { x: 64, y: 96 },
      { x: 128, y: 96 },
      { x: 192, y: 96 },
    ],
    frameTime: 0.12,
    loop: false,
    directional: false,
  },

  staffLower: {
    width: HOVER_WIDTH,
    height: HOVER_HEIGHT,
    frames: [
      { x: 256, y: 96 },
    ],
    frameTime: 0.12,
    loop: false,
    directional: false,
  },

  dash: {
    width: LARGE_FRAME_WIDTH,
    height: LARGE_FRAME_HEIGHT,
    frames: [
      { x: 0, y: 192 },
      { x: 96, y: 192 },
      { x: 192, y: 192 },
      { x: 288, y: 192 },
      { x: 384, y: 192 },
    ],
    frameTime: 0.08,
    loop: false,
    directional: true,
  },

  groundStrike: {
    width: LARGE_FRAME_WIDTH,
    height: LARGE_FRAME_HEIGHT,
    frames: [
      { x: 0, y: 304 },
      { x: 96, y: 304 },
      { x: 192, y: 304 },
      { x: 288, y: 304 },
      { x: 384, y: 304 },
      { x: 480, y: 304 },
    ],
    frameTime: 0.12,
    loop: false,
    directional: true,
  },
};

const STAFF_TIP_X = 48;
const STAFF_TIP_Y = 16;

// Raise the Mage's normal starting position by one 32px tile.
const SPAWN_HEIGHT_OFFSET = 96;

export class DarkMage {
  constructor(spawn, spriteSheet, audio = null) {
    this.spriteSheet = spriteSheet;
    this.audio = audio;

    this.centerX = spawn.x + spawn.width / 2;

    this.baseY =
      spawn.y -
      HOVER_HEIGHT -
      SPAWN_HEIGHT_OFFSET;

    this.homeY = this.baseY;

    this.x = this.centerX - HOVER_WIDTH / 2;
    this.y = this.baseY;

    this.width = HOVER_WIDTH;
    this.height = HOVER_HEIGHT;

    // Keep collision dimensions independent of animation artwork.
    this.hitboxWidth = HOVER_WIDTH;
    this.hitboxHeight = HOVER_HEIGHT;

    this.maxHealth = 50;
    this.health = 50;
    this.rageThreshold = 20;

    this.facing = 1;

    this.animationName = 'hover';
    this.animationFrame = 0;
    this.animationTimer = 0;
    this.animationComplete = false;

    this.hoverTimer = 0;

    this.fadeTimer = 0;
    this.opacity = 0;

    // White damage-flash timer.
    this.hitFlashTimer = 0;

    // Defeat animation state.
    this.isDying = false;
    this.deathTimer = 0;
    this.deathComplete = false;

    this.dead = false;
  }

  get isEnraged() {
    return this.health <= this.rageThreshold;
  }

  get currentAnimation() {
    return ANIMATIONS[this.animationName];
  }

  get hitbox() {
    return {
      x: this.centerX - this.hitboxWidth / 2,
      y: this.y,
      width: this.hitboxWidth,
      height: this.hitboxHeight,
    };
  }

  takeDamage(amount = 1) {
    if (
      this.dead ||
      this.isDying ||
      this.health <= 0
    ) {
      return false;
    }

    this.health = Math.max(0, this.health - amount);

    // Trigger the white hit flash.
    this.hitFlashTimer = MAGE_HIT_FLASH_DURATION;

    this.audio?.playSfx(MAGE_HIT_SOUND);

    // The encounter manager starts the defeat animation after
    // detecting that the Mage's health has reached zero.

    return true;
  }

  beginDeath() {
    if (this.dead || this.isDying) return;

    this.isDying = true;
    this.deathTimer = 0;
    this.deathComplete = false;
    this.hitFlashTimer = 0;
  }

  setFacing(direction) {
    if (direction < 0) {
      this.facing = -1;
    } else if (direction > 0) {
      this.facing = 1;
    }
  }

  setCenterX(centerX) {
    this.centerX = centerX;
    this.x = centerX - this.width / 2;
  }

  setPosition(x, y) {
    this.x = x;
    this.y = y;
    this.centerX = x + this.width / 2;
  }

  setAnimation(name, restart = true) {
    if (!ANIMATIONS[name]) {
      throw new Error(`Unknown Dark Mage animation: ${name}`);
    }

    if (!restart && this.animationName === name) {
      return;
    }

    const animation = ANIMATIONS[name];

    // Preserve the Mage's horizontal center when artwork dimensions change.
    const centerX = this.centerX;

    this.animationName = name;
    this.animationFrame = 0;
    this.animationTimer = 0;
    this.animationComplete = false;

    this.width = animation.width;
    this.height = animation.height;

    this.centerX = centerX;
    this.x = centerX - this.width / 2;

    // Do not reset baseY here.
    // The encounter manager may be controlling the Mage's vertical position.
  }

  setAnimationFrame(frameIndex) {
    const animation = this.currentAnimation;

    this.animationFrame = Math.max(
      0,
      Math.min(animation.frames.length - 1, frameIndex)
    );

    this.animationTimer = 0;
    this.animationComplete = true;
  }

  getStaffTip() {
    return {
      x: this.x + STAFF_TIP_X,
      y: this.y + STAFF_TIP_Y,
    };
  }

  update(dt) {
    if (this.dead) return;

    // Defeat animation takes priority over all normal animation updates.
    if (this.isDying) {
      this.deathTimer = Math.min(
        MAGE_DEATH_DURATION,
        this.deathTimer + dt
      );

      if (this.deathTimer >= MAGE_DEATH_DURATION) {
        this.opacity = 0;
        this.isDying = false;
        this.deathComplete = true;
        this.dead = true;
      } else if (
        this.deathTimer > MAGE_DEATH_WHITE_DURATION
      ) {
        const fadeProgress =
          (this.deathTimer - MAGE_DEATH_WHITE_DURATION) /
          (MAGE_DEATH_DURATION - MAGE_DEATH_WHITE_DURATION);

        this.opacity = Math.max(0, 1 - fadeProgress);
      }

      return;
    }

    // Advance the hit-flash effect.
    this.hitFlashTimer = Math.max(
      0,
      this.hitFlashTimer - dt
    );

    // Fade into view.
    if (this.opacity < 1) {
      this.fadeTimer += dt;

      this.opacity = Math.min(
        1,
        this.fadeTimer / MAGE_FADE_DURATION
      );
    }

    const animation = this.currentAnimation;

    // Advance the hover animation without changing world position.
    if (this.animationName === 'hover') {
      this.hoverTimer += dt;
    }

    if (!this.animationComplete) {
      this.animationTimer += dt;

      while (
        this.animationTimer >= animation.frameTime &&
        !this.animationComplete
      ) {
        this.animationTimer -= animation.frameTime;

        if (this.animationFrame < animation.frames.length - 1) {
          this.animationFrame += 1;
        } else if (animation.loop) {
          this.animationFrame = 0;
        } else {
          this.animationComplete = true;
          this.animationTimer = 0;
        }
      }
    }
  }

  draw(ctx, camera) {
    if (this.dead || !this.spriteSheet) return;

    const animation = this.currentAnimation;
    const frame = animation.frames[this.animationFrame];

    const zoom = camera.zoom;

    // Only apply visual bobbing while the Mage is freely hovering.
    // This never modifies his collision or world position.
    const hoverOffset =
      this.animationName === 'hover'
        ? Math.sin(this.hoverTimer * HOVER_BOB_SPEED) *
          HOVER_BOB_AMOUNT
        : 0;

    const drawX = Math.round(
      (this.x - camera.x) * zoom
    );

    const drawY = Math.round(
      (this.y + hoverOffset - camera.y) * zoom
    );

    const drawWidth = this.width * zoom;
    const drawHeight = this.height * zoom;

    // Calculate the two-pulse white damage flash.
    const elapsed =
      MAGE_HIT_FLASH_DURATION - this.hitFlashTimer;

    let flashAlpha = 0;

    if (elapsed >= 0 && elapsed < 0.055) {
      flashAlpha = 0.85 * (1 - elapsed / 0.055);
    } else if (elapsed >= 0.105 && elapsed < 0.16) {
      flashAlpha =
        0.85 * (1 - (elapsed - 0.105) / 0.055);
    }

    // During defeat, progressively increase the white overlay.
    const deathWhiteAlpha = this.isDying
      ? Math.min(
          1,
          this.deathTimer / MAGE_DEATH_WHITE_DURATION
        )
      : 0;

    const whiteAlpha = Math.max(
      flashAlpha,
      deathWhiteAlpha
    );

    ctx.save();

    // Preserve the Mage's normal fade-in and defeat fade-out opacity.
    ctx.globalAlpha = this.opacity;

    const drawMageSprite = () => {
      if (animation.directional && this.facing < 0) {
        ctx.save();

        ctx.translate(
          drawX + drawWidth,
          drawY
        );

        ctx.scale(-1, 1);

        ctx.drawImage(
          this.spriteSheet,
          frame.x,
          frame.y,
          this.width,
          this.height,
          0,
          0,
          drawWidth,
          drawHeight
        );

        ctx.restore();
      } else {
        ctx.drawImage(
          this.spriteSheet,
          frame.x,
          frame.y,
          this.width,
          this.height,
          drawX,
          drawY,
          drawWidth,
          drawHeight
        );
      }
    };

    // Draw the normal sprite.
    drawMageSprite();

    // Draw a white overlay without changing transparent pixels.
    if (whiteAlpha > 0) {
      const originalAlpha = ctx.globalAlpha;

      ctx.filter = 'brightness(0) invert(1)';
      ctx.globalAlpha = originalAlpha * whiteAlpha;

      drawMageSprite();

      ctx.filter = 'none';
      ctx.globalAlpha = originalAlpha;
    }

    ctx.restore();
  }
}
