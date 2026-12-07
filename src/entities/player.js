
// player.js
// Kyle's movement, animation, combat, and player state.
//
// The collision hitbox is independent of the artwork.
// All sprite animations are drawn from Kyle_Asset_Set.png.
//
// Damage behavior:
// - Three health points.
// - Normal players start with three lives.
// - Nonfatal hits grant two seconds of temporary invulnerability.
// - Invulnerability makes the player transparent and flashing.
// - Every successful hit triggers two brief pale-white flashes.
// - The white effect preserves the sprite's original transparency.
// - A hit sound plays whenever the player takes damage.
// - Fatal hits launch the player upward and slightly forward.
// - Horizontal movement slows while gravity pulls him back down.
// - The fall frame is displayed throughout the death animation.
// - The death animation ends in a defeated state.
// - Each death consumes one life unless infinite lives are active.
//
// Boss encounter behavior:
// - Horizontal movement, attacks, and animation are frozen.
// - Kyle displays an idle pose while frozen.
// - Damage flashing and transparency effects are cleared.
// - Gravity continues while frozen, allowing Kyle to land naturally.
// - Terrain collision remains active while frozen.
// - Normal movement animation resumes when unfrozen.
//
// Combat behavior:
// - One sword swing can damage multiple overlapping enemies.
// - Each enemy can only be damaged once per individual swing.
//
// The weapon's visual rendering remains in weapon.js.
// Its damage hitbox is handled separately from its artwork.

import {
  PLAYER_WIDTH,
  PLAYER_HEIGHT,
  PLAYER_SPRITE_HEIGHT,
  MOVE_SPEED,
  GRAVITY,
  JUMP_VELOCITY,
  MAX_FALL_SPEED,
  COYOTE_TIME,
  MAX_JUMPS,
  STARTING_LIVES,
  FALL_DEATH_MARGIN,
} from '../utils/constants.js';

import { drawWeapon } from './weapon.js';

const FRAME_SIZE = 64;

const ATTACK_RECOVERY_TIME = 0.16;

const MAX_HEALTH = 3;
const INVULNERABILITY_DURATION = 2.0;
const INVULNERABILITY_FLASH_INTERVAL = 0.09;

const HIT_FLASH_DURATION = 0.22;

const DEATH_BOUNCE_VELOCITY = -420;
const DEATH_FORWARD_VELOCITY = 90;
const DEATH_FORWARD_FRICTION = 220;
const DEATH_GRAVITY = 1800;
const DEATH_ANIMATION_DURATION = 1.5;

const PLAYER_ATTACK_WIDTH = 64;
const PLAYER_ATTACK_HEIGHT = 48;

const PLAYER_ATTACK_SOUND = 'assets/audio/swordSlash1.wav';
const PLAYER_HIT_SOUND = 'assets/audio/playerHit.wav';

const ANIMATIONS = {
  idle: {
    frames: [1, 2],
    frameTime: 0.35,
    loop: true,
  },
  jump: {
    frames: [3],
    frameTime: 1,
    loop: false,
  },
  fall: {
    frames: [4],
    frameTime: 1,
    loop: false,
  },
  run: {
    frames: [5, 6, 7, 8],
    frameTime: 0.10,
    loop: true,
  },
  attack: {
    frames: [9, 10],
    frameTime: 0.12,
    loop: false,
  },
};

export class Player {
  constructor(x, y, audio = null) {
    this.x = x;
    this.y = y;
    this.spawnX = x;
    this.spawnY = y;

    this.width = PLAYER_WIDTH;
    this.height = PLAYER_HEIGHT;

    this.vx = 0;
    this.vy = 0;

    this.onGround = false;
    this.facing = 1;

    this.coyoteTimer = 0;
    this.jumpsUsed = 0;

    // Health and lives are separate systems.
    this.maxHealth = MAX_HEALTH;
    this.health = MAX_HEALTH;

    // Normal players start with three lives.
    // The PENGUIN cheat can enable infinite lives.
    this.infiniteLives = false;
    this.lives = STARTING_LIVES;

    this.state = 'alive';
    this.deathTimer = 0;

    // Boss encounter freeze state.
    this.frozen = false;

    this.invulnerabilityTimer = 0;
    this.invulnerabilityFlashTimer = 0;
    this.isVisible = true;

    this.hitFlashTimer = 0;

    this.animation = 'idle';
    this.animationTimer = 0;
    this.animationFrame = 0;

    this.isAttacking = false;
    this.attackTimer = 0;
    this.attackFrame = 0;
    this.attackCooldownTimer = 0;

    // Tracks enemies already damaged by the current sword swing.
    this.attackHitEnemies = new Set();

    // Shared audio manager for the player's sounds.
    this.audio = audio;
  }

  update(dt, input) {
    // During boss encounters, horizontal movement and animation
    // are frozen, but gravity continues to affect the player.
    //
    // main.js still calls moveAndCollide() while the player is
    // alive, so he can land naturally on the terrain.
    if (this.frozen) {
      this.vx = 0;

      this.vy = Math.min(
        this.vy + GRAVITY * dt,
        MAX_FALL_SPEED
      );

      return;
    }

    // Keep the hit effect advancing during the death animation too.
    this.hitFlashTimer = Math.max(
      0,
      this.hitFlashTimer - dt
    );

    if (this.state === 'dying') {
      this.updateDying(dt);
      return;
    }

    if (this.state !== 'alive') return;

    this.updateInvulnerability(dt);

    this.attackCooldownTimer = Math.max(
      0,
      this.attackCooldownTimer - dt
    );

    // Horizontal movement.
    const axis = input.getHorizontalAxis();
    this.vx = axis * MOVE_SPEED;

    if (axis !== 0) {
      this.facing = axis;
    }

    // Coyote time and jump reset.
    if (this.onGround) {
      this.coyoteTimer = COYOTE_TIME;
      this.jumpsUsed = 0;
    } else {
      this.coyoteTimer = Math.max(
        0,
        this.coyoteTimer - dt
      );
    }

    // Jump input.
    if (
      input.consumeJustPressed('jump') ||
      input.consumeJustPressed('up')
    ) {
      const canGroundOrCoyoteJump =
        this.jumpsUsed === 0 &&
        (this.onGround || this.coyoteTimer > 0);

      const canAirJump =
        this.jumpsUsed >= 1 &&
        this.jumpsUsed < MAX_JUMPS;

      if (canGroundOrCoyoteJump || canAirJump) {
        this.vy = JUMP_VELOCITY;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.jumpsUsed += 1;
      }
    }

    // Attack input.
    if (input.consumeJustPressed('attack')) {
      if (
        !this.isAttacking &&
        this.attackCooldownTimer <= 0
      ) {
        this.startAttack();
      }
    }

    // Vertical physics.
    this.vy = Math.min(
      this.vy + GRAVITY * dt,
      MAX_FALL_SPEED
    );

    this.updateAttack(dt);
    this.updateMovementAnimation(dt);
  }

  // Freezes or unfreezes the player for boss encounter sequences.
  setFrozen(frozen) {
    if (frozen === this.frozen) return;

    this.frozen = frozen;

    if (frozen) {
      // Stop horizontal movement.
      // Preserve vertical velocity so gravity can bring Kyle
      // down naturally if he is airborne.
      this.vx = 0;

      // Always use a clean idle pose while frozen.
      this.animation = 'idle';
      this.animationTimer = 0;
      this.animationFrame = 0;

      // Cancel any active sword swing and its damage tracking.
      this.isAttacking = false;
      this.attackTimer = 0;
      this.attackFrame = 0;
      this.attackCooldownTimer = 0;

      this.attackHitEnemies.clear();

      // Clear damage visuals.
      this.invulnerabilityTimer = 0;
      this.invulnerabilityFlashTimer = 0;
      this.isVisible = true;
      this.hitFlashTimer = 0;
    } else {
      // Start from a clean idle animation.
      this.animation = 'idle';
      this.animationTimer = 0;
      this.animationFrame = 0;

      this.vx = 0;
    }
  }

  updateInvulnerability(dt) {
    if (this.invulnerabilityTimer <= 0) {
      this.isVisible = true;
      return;
    }

    this.invulnerabilityTimer = Math.max(
      0,
      this.invulnerabilityTimer - dt
    );

    this.invulnerabilityFlashTimer += dt;

    if (
      this.invulnerabilityFlashTimer >=
      INVULNERABILITY_FLASH_INTERVAL
    ) {
      this.invulnerabilityFlashTimer = 0;
      this.isVisible = !this.isVisible;
    }

    if (this.invulnerabilityTimer <= 0) {
      this.isVisible = true;
    }
  }

  startAttack() {
    this.isAttacking = true;
    this.attackTimer = 0;
    this.attackFrame = 0;

    this.attackHitEnemies.clear();

    this.audio?.playSfx(PLAYER_ATTACK_SOUND);

    const attackDuration =
      ANIMATIONS.attack.frames.length *
      ANIMATIONS.attack.frameTime;

    this.attackCooldownTimer =
      attackDuration + ATTACK_RECOVERY_TIME;
  }

  updateAttack(dt) {
    if (!this.isAttacking) return;

    this.attackTimer += dt;

    const attack = ANIMATIONS.attack;
    const duration =
      attack.frames.length * attack.frameTime;

    if (this.attackTimer >= duration) {
      this.isAttacking = false;
      this.attackTimer = 0;
      this.attackFrame = 0;
      return;
    }

    this.attackFrame = Math.floor(
      this.attackTimer / attack.frameTime
    );
  }

  updateMovementAnimation(dt) {
    let nextAnimation;

    if (this.onGround) {
      nextAnimation = this.vx !== 0 ? 'run' : 'idle';
    } else if (this.vy < 0) {
      nextAnimation = 'jump';
    } else {
      nextAnimation = 'fall';
    }

    if (nextAnimation !== this.animation) {
      this.animation = nextAnimation;
      this.animationTimer = 0;
      this.animationFrame = 0;
    }

    const animation = ANIMATIONS[this.animation];

    if (animation.frames.length <= 1) return;

    this.animationTimer += dt;

    if (animation.loop) {
      const totalDuration =
        animation.frames.length * animation.frameTime;

      this.animationTimer %= totalDuration;

      this.animationFrame = Math.floor(
        this.animationTimer / animation.frameTime
      );
    }
  }

  // Returns the player's sword's logical damage area.
  getAttackHitbox() {
    if (
      !this.isAttacking ||
      this.state !== 'alive' ||
      this.frozen
    ) {
      return null;
    }

    return {
      x: this.facing === 1
        ? this.x + this.width
        : this.x - PLAYER_ATTACK_WIDTH,

      y: this.y + this.height / 2 -
        PLAYER_ATTACK_HEIGHT / 2,

      width: PLAYER_ATTACK_WIDTH,
      height: PLAYER_ATTACK_HEIGHT,
    };
  }

  hasHitEnemy(enemy) {
    return this.attackHitEnemies.has(enemy);
  }

  markAttackHit(enemy) {
    this.attackHitEnemies.add(enemy);
  }

  takeDamage(amount = 1) {
    if (
      this.state !== 'alive' ||
      this.frozen ||
      this.invulnerabilityTimer > 0
    ) {
      return false;
    }

    this.health = Math.max(
      0,
      this.health - amount
    );

    this.hitFlashTimer = HIT_FLASH_DURATION;

    this.audio?.playSfx(PLAYER_HIT_SOUND);

    if (this.health <= 0) {
      this.die();
      return true;
    }

    this.invulnerabilityTimer = INVULNERABILITY_DURATION;
    this.invulnerabilityFlashTimer = 0;
    this.isVisible = false;

    return true;
  }

  updateDying(dt) {
    this.deathTimer -= dt;

    const forwardDirection = Math.sign(this.vx);

    if (forwardDirection !== 0) {
      const nextSpeed = Math.max(
        0,
        Math.abs(this.vx) - DEATH_FORWARD_FRICTION * dt
      );

      this.vx = nextSpeed * forwardDirection;
    }

    this.vy = Math.min(
      this.vy + DEATH_GRAVITY * dt,
      MAX_FALL_SPEED
    );

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.x < 0) {
      this.x = 0;
      this.vx = 0;
    }

    this.animation = 'fall';
    this.animationTimer = 0;
    this.animationFrame = 0;

    if (this.deathTimer <= 0) {
      this.deathTimer = 0;
      this.state = 'defeated';
    }
  }

  checkFallDeath(tilemap) {
    if (this.state !== 'alive') return false;

    return (
      this.y >
      tilemap.heightPx - FALL_DEATH_MARGIN
    );
  }

  die() {
    if (
      this.state === 'dying' ||
      this.state === 'defeated'
    ) {
      return;
    }

    this.health = 0;
    this.state = 'dying';
    this.deathTimer = DEATH_ANIMATION_DURATION;

    // Consume one life unless the cheat is active.
    if (!this.infiniteLives) {
      this.lives = Math.max(0, this.lives - 1);
    }

    this.vx = this.facing * DEATH_FORWARD_VELOCITY;
    this.vy = DEATH_BOUNCE_VELOCITY;

    this.isAttacking = false;
    this.attackTimer = 0;
    this.attackFrame = 0;

    this.frozen = false;

    this.invulnerabilityTimer = 0;
    this.invulnerabilityFlashTimer = 0;
    this.isVisible = true;

    this.animation = 'fall';
    this.animationTimer = 0;
    this.animationFrame = 0;
  }

  respawn() {
    this.x = this.spawnX;
    this.y = this.spawnY;

    this.vx = 0;
    this.vy = 0;

    this.onGround = false;
    this.facing = 1;
    this.coyoteTimer = 0;
    this.jumpsUsed = 0;

    this.health = this.maxHealth;
    this.state = 'alive';

    this.deathTimer = 0;
    this.frozen = false;

    this.invulnerabilityTimer = 0;
    this.invulnerabilityFlashTimer = 0;
    this.isVisible = true;

    this.hitFlashTimer = 0;

    this.animation = 'idle';
    this.animationTimer = 0;
    this.animationFrame = 0;

    this.isAttacking = false;
    this.attackTimer = 0;
    this.attackFrame = 0;
    this.attackCooldownTimer = 0;

    this.attackHitEnemies.clear();
  }

  getFrameSource(frameNumber) {
    const index = frameNumber - 1;

    return {
      x: (index % 4) * FRAME_SIZE,
      y: Math.floor(index / 4) * FRAME_SIZE,
    };
  }

  draw(ctx, camera, images) {
    if (!this.isVisible && this.state === 'alive') {
      return;
    }

    if (this.state === 'defeated') return;

    const frameNumber = this.state === 'dying'
      ? ANIMATIONS.fall.frames[0]
      : this.isAttacking
        ? ANIMATIONS.attack.frames[this.attackFrame]
        : ANIMATIONS[this.animation].frames[
            this.animationFrame
          ];

    const source = this.getFrameSource(frameNumber);
    const sheet = images.kyle;

    const zoom = camera.zoom;
    const spriteHeight = PLAYER_SPRITE_HEIGHT * zoom;
    const scale = (PLAYER_SPRITE_HEIGHT / FRAME_SIZE) * zoom;
    const spriteWidth = FRAME_SIZE * scale;

    const drawX = Math.round(
      (
        this.x +
        (this.width - spriteWidth / zoom) / 2 -
        camera.x
      ) * zoom
    );

    const drawY = Math.round(
      (
        this.y +
        this.height -
        PLAYER_SPRITE_HEIGHT -
        camera.y
      ) * zoom
    );

    ctx.save();

    if (
      this.state === 'alive' &&
      this.invulnerabilityTimer > 0
    ) {
      ctx.globalAlpha = 0.35;
    }

    if (this.facing === -1) {
      ctx.translate(drawX + spriteWidth, drawY);
      ctx.scale(-1, 1);
    } else {
      ctx.translate(drawX, drawY);
    }

    ctx.drawImage(
      sheet,
      source.x,
      source.y,
      FRAME_SIZE,
      FRAME_SIZE,
      0,
      0,
      spriteWidth,
      spriteHeight
    );

    if (
      this.isAttacking &&
      this.state === 'alive' &&
      !this.frozen
    ) {
      drawWeapon(
        ctx,
        images.basicBlade,
        this.attackFrame,
        scale
      );
    }

    const elapsed = HIT_FLASH_DURATION - this.hitFlashTimer;

    let flashAlpha = 0;

    if (elapsed >= 0 && elapsed < 0.055) {
      flashAlpha = 0.85 * (1 - elapsed / 0.055);
    } else if (elapsed >= 0.105 && elapsed < 0.16) {
      flashAlpha = 0.85 * (1 - (elapsed - 0.105) / 0.055);
    }

    if (flashAlpha > 0) {
      const originalAlpha = ctx.globalAlpha;

      ctx.filter = 'brightness(0) invert(1)';
      ctx.globalAlpha = originalAlpha * flashAlpha;

      ctx.drawImage(
        sheet,
        source.x,
        source.y,
        FRAME_SIZE,
        FRAME_SIZE,
        0,
        0,
        spriteWidth,
        spriteHeight
      );

      if (
        this.isAttacking &&
        this.state === 'alive' &&
        !this.frozen
      ) {
        drawWeapon(
          ctx,
          images.basicBlade,
          this.attackFrame,
          scale
        );
      }

      ctx.filter = 'none';
      ctx.globalAlpha = originalAlpha;
    }

    ctx.restore();
  }
}
