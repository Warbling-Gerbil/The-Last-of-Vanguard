
// darkKnight.js
// The Dark Knight enemy.
//
// Responsibilities:
// - Classified as both patrol and undead.
// - Patrols and detects the player in either direction.
// - Turns toward and approaches detected players.
// - Attacks only when the player enters sword range.
// - Turns toward the player during attack windup.
// - Uses a randomized attack windup of +/- 0.1 seconds.
// - Briefly pauses when terrain blocks pursuit, then resumes patrol.
// - Periodically retries pursuit after abandoning a blocked approach.
// - Patrol enemies respect blocker tiles during patrol and pursuit.
// - Deals damage during the active attack frames.
// - Plays a sword sound when its attack begins.
// - Has three health points.
// - Has no invulnerability period.
// - Flashes pale white twice when hit.
// - Plays a hit sound when damaged and a defeat sound when killed.
// - Crumples into armor when defeated.
// - Leaves its collapsed armor pile permanently in place.
//
// Rage Knight behavior:
// - Fades into existence over a short duration.
// - Cannot move, detect the player, attack, or take damage while fading.
//
// Spritesheet:
// - 5 columns x 8 rows.
// - 64 x 64 pixels per cell.
//
// Walking:
// - 21, 22, 23, 24, 26, 27, 28, 29.
//
// Attack:
// - 31: windup.
// - 34, 35, 36, 38, 40: attack.
// - 30 extends above 35.
// - 37 extends right of 36.
// - 39 extends right of 38.
//
// Defeat:
// - Frames 1-5 extend above main frames 6-10.
// - Frames 16-18 extend below main frames 11-13.

import {
  GRAVITY,
  PLAYER_SPRITE_HEIGHT,
} from '../../utils/constants.js';

import { moveAndCollide } from '../../world/collision.js';

const HITBOX_WIDTH = 32;
const HITBOX_HEIGHT = 56;

const FRAME_SIZE = 64;
const SHEET_COLUMNS = 5;

const SPRITE_SIZE = PLAYER_SPRITE_HEIGHT;

const WALK_SPEED = 80;

const DETECTION_RANGE = 112;
const ATTACK_RANGE = 56;

const VERTICAL_DETECTION_TOLERANCE = 36;

const WALK_FRAME_DURATION = 0.11;

const BLOCKED_PAUSE_DURATION = 0.75;
const PURSUIT_RETRY_DELAY = 1.5;
const PURSUIT_RETRY_MOVEMENT = 24;

const ATTACK_WINDUP_VARIANCE = 0.1;
const WINDUP_DURATION = 0.55;

const ATTACK_FRAME_DURATION = 0.12;
const FINAL_ATTACK_HOLD = 0.40;
const RECOVERY_DURATION = 0.35;

const MAX_HEALTH = 3;

const HIT_FLASH_DURATION = 0.22;

const DEATH_FRAME_DURATION = 0.16;
const DEATH_FRAME_COUNT = 8;

// Special rage Knights fade in before becoming active.
const DEFAULT_RAGE_KNIGHT_FADE_DURATION = 1.25;

const DARK_KNIGHT_ATTACK_SOUND =
  'assets/audio/enemySlash.wav';

const DARK_KNIGHT_HIT_SOUND =
  'assets/audio/enemyHit.wav';

const DARK_KNIGHT_DEFEAT_SOUND =
  'assets/audio/darkKnightDefeat.wav';

const WALK_FRAMES = [
  21, 22, 23, 24, 26, 27, 28, 29,
];

const ATTACK_FRAMES = [
  34, 35, 36, 38, 40,
];

const ACTIVE_ATTACK_FRAMES = [
  35, 36, 38,
];

const DEATH_FRAMES = [
  { main: 6, extension: 1, extensionY: -1 },
  { main: 7, extension: 2, extensionY: -1 },
  { main: 8, extension: 3, extensionY: -1 },
  { main: 9, extension: 4, extensionY: -1 },
  { main: 10, extension: 5, extensionY: -1 },

  { main: 11, extension: 16, extensionY: 1 },
  { main: 12, extension: 17, extensionY: 1 },
  { main: 13, extension: 18, extensionY: 1 },
];

function isBoxClear(x, y, width, height, tilemap) {
  const ts = tilemap.tileSize;

  const leftCol = Math.floor(x / ts);
  const rightCol = Math.floor((x + width - 1) / ts);

  const topRow = Math.floor(y / ts);
  const bottomRow = Math.floor((y + height - 1) / ts);

  for (let row = topRow; row <= bottomRow; row++) {
    for (let col = leftCol; col <= rightCol; col++) {
      if (tilemap.isSolid(col, row)) {
        return false;
      }
    }
  }

  return true;
}

export class DarkKnight {
  constructor(
    spawn,
    spriteSheet,
    audio = null,
    options = {}
  ) {
    this.spriteSheet = spriteSheet;
    this.audio = audio;

    this.enemyCategories = ['patrol', 'undead'];

    this.x = spawn.x + (spawn.width - HITBOX_WIDTH) / 2;
    this.y = spawn.y + spawn.height - HITBOX_HEIGHT;

    this.width = HITBOX_WIDTH;
    this.height = HITBOX_HEIGHT;

    this.vx = 0;
    this.vy = 0;
    this.onGround = false;

    this.isSteppingDown = false;

    this.facing = spawn.direction === 1 ? 1 : -1;

    this.maxHealth = MAX_HEALTH;
    this.health = MAX_HEALTH;

    this.state = 'walk';
    this.stateTimer = 0;

    this.walkFrameIndex = 0;
    this.walkTimer = 0;

    this.attackFrameIndex = 0;
    this.attackHasHitPlayer = false;

    this.attackWindupVariation = 0;

    this.hitFlashTimer = 0;

    this.deathFrameIndex = 0;
    this.dead = false;

    this.blockedPursuitTimer = 0;
    this.ignoredPlayerPosition = null;
    this.pursuitRetryTimer = 0;

    // Rage Knights are inactive until their fade-in finishes.
    this.isRageKnight = options.rageKnight === true;

    this.fadeInDuration = this.isRageKnight
      ? Math.max(
          0,
          options.fadeInDuration ??
            DEFAULT_RAGE_KNIGHT_FADE_DURATION
        )
      : 0;

    this.fadeInTimer = this.fadeInDuration;

    this.isMaterializing =
      this.isRageKnight &&
      this.fadeInDuration > 0;
  }

  update(dt, tilemap, player) {
    if (this.dead) return;

    // A summoned Knight remains completely inactive while fading in.
    if (this.isMaterializing) {
      this.fadeInTimer = Math.max(
        0,
        this.fadeInTimer - dt
      );

      if (this.fadeInTimer <= 0) {
        this.isMaterializing = false;
        this.fadeInTimer = 0;
      }

      return;
    }

    if (this.hitFlashTimer > 0) {
      this.updateHitFlash(dt);
    }

    if (this.state === 'corpse') {
      this.updateCorpse(dt);
      return;
    }

    if (this.state === 'dying') {
      this.updateDeathAnimation(dt);
      return;
    }

    this.vy = Math.min(
      this.vy + GRAVITY * dt,
      900
    );

    if (this.state === 'walk') {
      this.updateWalking(dt, tilemap, player);
      return;
    }

    this.updateStationary(dt, tilemap);
    this.updateAttackState(dt, tilemap, player);
  }

  updateHitFlash(dt) {
    this.hitFlashTimer = Math.max(
      0,
      this.hitFlashTimer - dt
    );
  }

  setAttackWindupVariation() {
    this.attackWindupVariation =
      (Math.random() * 2 - 1) * ATTACK_WINDUP_VARIANCE;
  }

  getAdjustedWindupDuration(baseDuration) {
    return Math.max(
      0.01,
      baseDuration + this.attackWindupVariation
    );
  }

  takeDamage(amount = 1) {
    if (
      this.isMaterializing ||
      this.state === 'dying' ||
      this.state === 'corpse' ||
      this.dead
    ) {
      return false;
    }

    this.health = Math.max(
      0,
      this.health - amount
    );

    this.hitFlashTimer = HIT_FLASH_DURATION;

    if (this.health <= 0) {
      this.audio?.playSfx(DARK_KNIGHT_DEFEAT_SOUND);
      this.beginDeath();
    } else {
      this.audio?.playSfx(DARK_KNIGHT_HIT_SOUND);
    }

    return true;
  }

  beginDeath() {
    this.state = 'dying';
    this.stateTimer = 0;
    this.deathFrameIndex = 0;

    this.vx = 0;
    this.vy = 0;
  }

  updateDeathAnimation(dt) {
    this.stateTimer += dt;

    while (
      this.stateTimer >= DEATH_FRAME_DURATION
    ) {
      this.stateTimer -= DEATH_FRAME_DURATION;
      this.deathFrameIndex++;

      if (this.deathFrameIndex >= DEATH_FRAME_COUNT) {
        this.state = 'corpse';
        this.stateTimer = 0;
        this.deathFrameIndex = DEATH_FRAMES.length - 1;
        return;
      }
    }
  }

  updateCorpse(dt) {
    // Intentionally empty. Defeated armor remains in place.
  }

  hasBlockerInPath(nextX, tilemap) {
    if (
      !tilemap ||
      typeof tilemap.isBlocker !== 'function' ||
      !tilemap.tileSize
    ) {
      return false;
    }

    const ts = tilemap.tileSize;
    const epsilon = 0.001;

    const movementLeft = Math.min(
      this.x,
      nextX
    );

    const movementRight = Math.max(
      this.x + this.width,
      nextX + this.width
    );

    const firstCol = Math.floor(movementLeft / ts);

    const lastCol = Math.floor(
      (movementRight - epsilon) / ts
    );

    const firstRow = Math.floor(this.y / ts);

    const lastRow = Math.floor(
      (this.y + this.height + epsilon) / ts
    );

    for (let col = firstCol; col <= lastCol; col++) {
      for (let row = firstRow; row <= lastRow; row++) {
        if (tilemap.isBlocker(col, row)) {
          return true;
        }
      }
    }

    return false;
  }

  updateWalking(dt, tilemap, player) {
    if (this.isSteppingDown) {
      this.vx = 0;
      moveAndCollide(this, dt, tilemap);

      if (this.onGround) {
        this.isSteppingDown = false;
      }

      return;
    }

    let detected = this.canDetectPlayer(player, tilemap);

    if (this.ignoredPlayerPosition) {
      this.pursuitRetryTimer = Math.max(
        0,
        this.pursuitRetryTimer - dt
      );

      if (
        !detected ||
        this.hasPlayerMovedSinceBlocked(player) ||
        this.pursuitRetryTimer === 0
      ) {
        this.ignoredPlayerPosition = null;
        this.pursuitRetryTimer = 0;
      } else {
        detected = false;
      }
    }

    if (this.blockedPursuitTimer > 0) {
      this.blockedPursuitTimer = Math.max(
        0,
        this.blockedPursuitTimer - dt
      );

      this.vx = 0;
      this.updateStationary(dt, tilemap);

      if (this.blockedPursuitTimer === 0) {
        this.facing *= -1;
      }

      return;
    }

    if (detected) {
      this.facePlayer(player);

      // Attacks are allowed through walls and blockers.
      if (this.isPlayerInAttackRange(player)) {
        this.beginAttack();
        this.updateStationary(dt, tilemap);
        return;
      }
    }

    this.vx = this.facing * WALK_SPEED;

    let shouldTurn = false;
    let blockedDuringPursuit = false;
    let steppingDownThisFrame = false;

    const ts = tilemap.tileSize;
    const nextX = this.x + this.vx * dt;

    const blockerAhead =
      this.enemyCategories.includes('patrol') &&
      this.hasBlockerInPath(nextX, tilemap);

    if (blockerAhead) {
      this.vx = 0;

      if (detected) {
        blockedDuringPursuit = true;
      } else {
        shouldTurn = true;
      }
    } else if (this.onGround) {
      const probeOffset = 0.01;

      const leadingX = this.facing === 1
        ? nextX + this.width + probeOffset
        : nextX - probeOffset;

      const frontCol = Math.floor(leadingX / ts);

      const footRow = Math.floor(
        (this.y + this.height + probeOffset) / ts
      );

      const obstacleAhead = tilemap.isSolid(
        frontCol,
        footRow - 1
      );

      const groundAtCurrentHeight = tilemap.isSolid(
        frontCol,
        footRow
      );

      const groundOneBlockLower = tilemap.isSolid(
        frontCol,
        footRow + 1
      );

      let canAdvance = false;

      if (obstacleAhead) {
        const raisedY = this.y - ts;

        if (
          isBoxClear(
            nextX,
            raisedY,
            this.width,
            this.height,
            tilemap
          )
        ) {
          this.y = raisedY;
          this.vy = 0;
          canAdvance = true;
        }
      } else if (groundAtCurrentHeight) {
        canAdvance = isBoxClear(
          nextX,
          this.y,
          this.width,
          this.height,
          tilemap
        );
      } else if (groundOneBlockLower) {
        canAdvance = true;
        steppingDownThisFrame = true;
      }

      if (!canAdvance) {
        this.vx = 0;

        if (detected) {
          blockedDuringPursuit = true;
        } else {
          shouldTurn = true;
        }
      }
    }

    if (blockedDuringPursuit) {
      this.blockedPursuitTimer = BLOCKED_PAUSE_DURATION;

      if (player && player.state === 'alive') {
        this.ignoredPlayerPosition = {
          x: player.x + player.width / 2,
          y: player.y + player.height / 2,
        };

        this.pursuitRetryTimer = PURSUIT_RETRY_DELAY;
      }

      this.vx = 0;
      this.updateStationary(dt, tilemap);
      return;
    }

    moveAndCollide(this, dt, tilemap);

    if (steppingDownThisFrame && !this.onGround) {
      this.isSteppingDown = true;
    }

    if (!detected && (shouldTurn || this.vx === 0)) {
      this.facing *= -1;
    }

    this.walkTimer += dt;

    while (this.walkTimer >= WALK_FRAME_DURATION) {
      this.walkTimer -= WALK_FRAME_DURATION;

      this.walkFrameIndex =
        (this.walkFrameIndex + 1) % WALK_FRAMES.length;
    }
  }

  hasPlayerMovedSinceBlocked(player) {
    if (
      !player ||
      player.state !== 'alive' ||
      !this.ignoredPlayerPosition
    ) {
      return false;
    }

    const playerCenterX = player.x + player.width / 2;
    const playerCenterY = player.y + player.height / 2;

    const dx = playerCenterX - this.ignoredPlayerPosition.x;
    const dy = playerCenterY - this.ignoredPlayerPosition.y;

    return Math.hypot(dx, dy) >= PURSUIT_RETRY_MOVEMENT;
  }

  updateStationary(dt, tilemap) {
    this.vx = 0;
    moveAndCollide(this, dt, tilemap);
  }

  facePlayer(player) {
    if (!player || player.state !== 'alive') return;

    const playerCenterX = player.x + player.width / 2;
    const enemyCenterX = this.x + this.width / 2;

    if (playerCenterX < enemyCenterX) {
      this.facing = -1;
    } else if (playerCenterX > enemyCenterX) {
      this.facing = 1;
    }
  }

  isPlayerInAttackRange(player) {
    if (!player) return false;

    let horizontalGap = 0;

    if (player.x >= this.x + this.width) {
      horizontalGap = player.x - (this.x + this.width);
    } else if (this.x >= player.x + player.width) {
      horizontalGap = this.x - (player.x + player.width);
    }

    return horizontalGap <= ATTACK_RANGE;
  }

  beginAttack() {
    this.state = 'windup';
    this.stateTimer = 0;
    this.attackFrameIndex = 0;
    this.attackHasHitPlayer = false;

    this.setAttackWindupVariation();

    this.vx = 0;
  }

  updateAttackState(dt, tilemap, player) {
    this.stateTimer += dt;

    if (this.state === 'windup') {
      this.facePlayer(player);

      const adjustedWindupDuration =
        this.getAdjustedWindupDuration(WINDUP_DURATION);

      if (this.stateTimer >= adjustedWindupDuration) {
        this.state = 'attack';
        this.stateTimer = 0;
        this.attackFrameIndex = 0;

        this.audio?.playSfx(DARK_KNIGHT_ATTACK_SOUND);
      }

      return;
    }

    if (this.state === 'attack') {
      const currentFrame = ATTACK_FRAMES[this.attackFrameIndex];

      const frameDuration =
        currentFrame === 40
          ? FINAL_ATTACK_HOLD
          : ATTACK_FRAME_DURATION;

      if (this.stateTimer >= frameDuration) {
        this.stateTimer -= frameDuration;
        this.attackFrameIndex++;

        if (this.attackFrameIndex >= ATTACK_FRAMES.length) {
          this.state = 'recovery';
          this.stateTimer = 0;
        }
      }

      return;
    }

    if (this.state === 'recovery') {
      if (this.stateTimer >= RECOVERY_DURATION) {
        const detected = this.canDetectPlayer(player, tilemap);

        if (detected) {
          this.facePlayer(player);
        }

        if (
          detected &&
          this.isPlayerInAttackRange(player)
        ) {
          this.beginAttack();
        } else {
          this.state = 'walk';
          this.stateTimer = 0;
          this.walkTimer = 0;
        }
      }
    }
  }

  getAttackHitbox() {
    if (
      this.isMaterializing ||
      this.state !== 'attack' ||
      this.attackHasHitPlayer
    ) {
      return null;
    }

    const frame = ATTACK_FRAMES[this.attackFrameIndex];

    if (!ACTIVE_ATTACK_FRAMES.includes(frame)) {
      return null;
    }

    const attackWidth = 76;
    const attackHeight = 52;
    const overlap = 20;

    return {
      x: this.facing === 1
        ? this.x + this.width - overlap
        : this.x - attackWidth + overlap,

      y: this.y + this.height / 2 -
        attackHeight / 2,

      width: attackWidth,
      height: attackHeight,
    };
  }

  markAttackHit() {
    this.attackHasHitPlayer = true;
  }

  canDetectPlayer(player, tilemap) {
    if (
      this.isMaterializing ||
      !player ||
      player.state !== 'alive'
    ) {
      return false;
    }

    const enemyCenterX = this.x + this.width / 2;
    const enemyCenterY = this.y + this.height / 2;

    const playerCenterX = player.x + player.width / 2;
    const playerCenterY = player.y + player.height / 2;

    const dx = playerCenterX - enemyCenterX;
    const dy = Math.abs(playerCenterY - enemyCenterY);

    if (Math.abs(dx) > DETECTION_RANGE) return false;
    if (dy > VERTICAL_DETECTION_TOLERANCE) return false;

    return this.hasLineOfSight(player, tilemap);
  }

  hasLineOfSight(player, tilemap) {
    const startX = this.x + this.width / 2;
    const endX = player.x + player.width / 2;

    const rayY = this.y + this.height / 2;

    const distance = endX - startX;

    const steps = Math.max(
      1,
      Math.ceil(Math.abs(distance) / (tilemap.tileSize / 2))
    );

    for (let i = 1; i < steps; i++) {
      const sampleX = startX + (distance * i) / steps;

      const col = Math.floor(sampleX / tilemap.tileSize);
      const row = Math.floor(rayY / tilemap.tileSize);

      if (tilemap.isSolid(col, row)) {
        return false;
      }
    }

    return true;
  }

  getFrameSource(frameNumber) {
    const index = frameNumber - 1;

    return {
      x: (index % SHEET_COLUMNS) * FRAME_SIZE,
      y: Math.floor(index / SHEET_COLUMNS) * FRAME_SIZE,
    };
  }

  drawCell(ctx, frameNumber, x, y, zoom) {
    const source = this.getFrameSource(frameNumber);
    const size = SPRITE_SIZE * zoom;

    ctx.drawImage(
      this.spriteSheet,
      source.x,
      source.y,
      FRAME_SIZE,
      FRAME_SIZE,
      x,
      y,
      size,
      size
    );
  }

  drawCurrentArtwork(ctx, zoom) {
    if (
      this.state === 'dying' ||
      this.state === 'corpse'
    ) {
      const frame = DEATH_FRAMES[this.deathFrameIndex];

      if (frame) {
        this.drawCell(ctx, frame.main, 0, 0, zoom);

        this.drawCell(
          ctx,
          frame.extension,
          0,
          frame.extensionY * SPRITE_SIZE * zoom,
          zoom
        );
      }

      return;
    }

    const frameNumber = this.getCurrentFrame();
    const size = SPRITE_SIZE * zoom;

    if (frameNumber === 35) {
      this.drawCell(ctx, 30, 0, -size, zoom);
      this.drawCell(ctx, 35, 0, 0, zoom);
    } else if (frameNumber === 36) {
      this.drawCell(ctx, 36, 0, 0, zoom);
      this.drawCell(ctx, 37, size, 0, zoom);
    } else if (frameNumber === 38) {
      this.drawCell(ctx, 38, 0, 0, zoom);
      this.drawCell(ctx, 39, size, 0, zoom);
    } else {
      this.drawCell(ctx, frameNumber, 0, 0, zoom);
    }
  }

  draw(ctx, camera) {
    if (this.dead) return;

    const zoom = camera.zoom;
    const size = SPRITE_SIZE * zoom;

    const baseWorldX =
      this.x + (this.width - SPRITE_SIZE) / 2;

    const baseWorldY =
      this.y + this.height - SPRITE_SIZE;

    const baseScreenX = Math.round(
      (baseWorldX - camera.x) * zoom
    );

    const baseScreenY = Math.round(
      (baseWorldY - camera.y) * zoom
    );

    ctx.save();

    if (this.facing === -1) {
      ctx.translate(baseScreenX + size, baseScreenY);
      ctx.scale(-1, 1);
    } else {
      ctx.translate(baseScreenX, baseScreenY);
    }

    // Apply the fade to the complete sprite, including extensions
    // and hit flashes.
    const originalAlpha = ctx.globalAlpha;

    if (this.isMaterializing) {
      const progress = this.fadeInDuration > 0
        ? 1 - this.fadeInTimer / this.fadeInDuration
        : 1;

      ctx.globalAlpha =
        originalAlpha * Math.max(0, Math.min(1, progress));
    }

    this.drawCurrentArtwork(ctx, zoom);

    const elapsed = HIT_FLASH_DURATION - this.hitFlashTimer;

    let flashAlpha = 0;

    if (elapsed >= 0 && elapsed < 0.055) {
      flashAlpha = 0.85 * (1 - elapsed / 0.055);
    } else if (elapsed >= 0.105 && elapsed < 0.16) {
      flashAlpha = 0.85 * (1 - (elapsed - 0.105) / 0.055);
    }

    if (flashAlpha > 0 && !this.isMaterializing) {
      const artworkAlpha = ctx.globalAlpha;

      ctx.filter = 'brightness(0) invert(1)';
      ctx.globalAlpha = artworkAlpha * flashAlpha;

      this.drawCurrentArtwork(ctx, zoom);

      ctx.filter = 'none';
      ctx.globalAlpha = artworkAlpha;
    }

    ctx.restore();
  }

  getCurrentFrame() {
    if (this.state === 'windup') {
      return 31;
    }

    if (this.state === 'attack') {
      return ATTACK_FRAMES[this.attackFrameIndex];
    }

    if (this.state === 'recovery') {
      return 40;
    }

    return WALK_FRAMES[this.walkFrameIndex];
  }
}
