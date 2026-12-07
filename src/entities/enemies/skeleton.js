// skeleton.js
// Skeleton enemy for The Last of the Vanguard.
//
// Movement, collision, pursuit, and blocked-terrain handling are
// inherited from DarkKnight.
//
// Classifications inherited from DarkKnight:
// - Patrol: respects blocker tiles during normal patrol.
// - Undead: leaves a permanent corpse after being defeated.
//
// Skeleton-specific systems:
// - Four walking animation frames.
// - Four attack animation frames.
// - Separate sword extension on the extended thrust frame.
// - Seven defeat animation frames.
// - Seven resurrection frames mapped for future use.
// - Two health points.
// - Delayed turning reaction during sword windup.
// - Delayed awareness of players approaching from behind.
// - 0.3-second turnaround delay after being hit from behind.
// - Randomized attack windup variation of +/- 0.1 seconds.
// - Pale-white hit flashes.
// - No invulnerability period.
// - Delayed and slightly amplified defeat sound.
// - Collapsed corpse remains permanently in place.
//
// Facing and detection behavior:
// - Before being hit, only detects players in front.
// - Does not turn toward the player during normal patrol.
// - The first successful hit alerts the Skeleton permanently.
// - After being hit, detects players from either direction.
// - Cannot initiate combat during its turnaround delay.
// - Turns toward the player when the 0.3-second delay expires.
// - Has a 0.12-second base attack windup.
// - Still reverses direction normally when blocked.
//
// Sprite sheet:
// - 416 x 576 pixels.
// - 13 x 18 logical cells of 32 x 32 pixels.
// - Animation frames occupy 96 x 96 pixel regions.
// - The extended thrust uses an additional 32-pixel-wide piece.

import { DarkKnight } from './darkKnight.js';

const FRAME_SIZE = 96;
const DRAW_SIZE = 88;

const WALK_FRAME_DURATION = 0.10;

const WINDUP_DURATION = 0.08;
const WINDUP_TURN_REACTION_DELAY = 0.2;

const HIT_TURNAROUND_DELAY = 0.3;

const DEFEAT_SOUND_DELAY = 0.2;
const DEFEAT_SOUND_VOLUME = 1.15;

const ATTACK_FRAME_DURATION = 0.12;
const FINAL_ATTACK_HOLD = 0.4;
const RECOVERY_DURATION = 0.35;

const DEATH_FRAME_DURATION = 0.13;

const HIT_FLASH_DURATION = 0.22;

const MAX_HEALTH = 2;

// Four walking frames.
const WALK_FRAMES = [
  { x: 0,   y: 0 },
  { x: 96,  y: 0 },
  { x: 192, y: 0 },
  { x: 288, y: 0 },
];

// Four attack frames.
//
// The third frame is split into:
// - Its normal 96 x 96 character frame.
// - A separate 32 x 96 sword extension.
//
// The final frame starts at x = 320 because the previous
// extended frame occupies the additional column.
const ATTACK_FRAMES = [
  { x: 0,   y: 96 },
  { x: 96,  y: 96 },
  {
    x: 192,
    y: 96,
    extension: {
      x: 288,
      y: 96,
      width: 32,
    },
  },
  { x: 320, y: 96 },
];

// The extended thrust is the damaging frame.
const ACTIVE_ATTACK_FRAMES = [2];

// Seven defeat frames.
const DEATH_FRAMES = [
  { x: 0,   y: 192 },
  { x: 96,  y: 192 },
  { x: 192, y: 192 },
  { x: 288, y: 192 },

  { x: 0,   y: 288, sinkIntoGround: true },
  { x: 96,  y: 288, sinkIntoGround: true },
  { x: 192, y: 288, sinkIntoGround: true },
];

// Seven resurrection frames, reserved for future use.
const RESURRECTION_FRAMES = [
  { x: 0,   y: 384, sinkIntoGround: true },
  { x: 96,  y: 384 },
  { x: 192, y: 384 },

  { x: 0,   y: 480 },
  { x: 96,  y: 480 },
  { x: 192, y: 480 },
  { x: 288, y: 480 },
];

export class Skeleton extends DarkKnight {
  constructor(spawn, spriteSheet, audio = null) {
    super(spawn, spriteSheet, audio);

    // Inherits both 'patrol' and 'undead' classifications
    // from DarkKnight.

    this.maxHealth = MAX_HEALTH;
    this.health = MAX_HEALTH;

    this.walkFrameIndex = 0;
    this.attackFrameIndex = 0;
    this.deathFrameIndex = 0;

    this.attackHasHitPlayer = false;

    // Tracks when the Skeleton is next allowed to react to
    // a change in the player's horizontal position.
    this.windupTurnTimer = 0;

    // The Skeleton initially ignores players behind it.
    // Its first successful hit permanently makes it alert.
    this.hasBeenHit = false;

    // Delays turning toward the player after being hit from behind.
    this.hitTurnaroundTimer = 0;

    // Counts down before the defeat sound plays.
    this.defeatSoundTimer = null;
  }

  // Update the turnaround timer before running inherited
  // movement, detection, and combat behavior.
  update(dt, tilemap, player) {
    this.updateHitTurnaroundTimer(dt, player);

    super.update(dt, tilemap, player);
  }

  // Count down the delay after the Skeleton is hit from behind.
  //
  // When the delay expires, explicitly turn toward the player
  // before allowing normal detection and combat to resume.
  updateHitTurnaroundTimer(dt, player) {
    if (this.hitTurnaroundTimer <= 0) return;

    this.hitTurnaroundTimer = Math.max(
      0,
      this.hitTurnaroundTimer - dt
    );

    if (
      this.hitTurnaroundTimer <= 0 &&
      this.hasBeenHit &&
      player
    ) {
      super.facePlayer(player);
    }
  }

  // Before being hit, only detect players in front.
  // After being hit, detect players from either direction.
  //
  // Do not allow detection or combat initiation while the
  // Skeleton is waiting to turn toward the player.
  canDetectPlayer(player, tilemap) {
    if (!player) return false;

    if (
      this.hasBeenHit &&
      this.hitTurnaroundTimer > 0
    ) {
      return false;
    }

    if (!this.hasBeenHit && this.state === 'walk') {
      const skeletonCenterX = this.x + this.width / 2;
      const playerCenterX = player.x + player.width / 2;

      const playerIsAhead = this.facing === 1
        ? playerCenterX >= skeletonCenterX
        : playerCenterX <= skeletonCenterX;

      if (!playerIsAhead) {
        return false;
      }
    }

    return super.canDetectPlayer(player, tilemap);
  }

  // The Skeleton cannot turn toward the player during normal
  // walking or pursuit.
  //
  // Before being hit, it can turn during windup.
  // After being hit from behind, it can turn once its turnaround delay expires.
  facePlayer(player) {
    const canTurnDuringWindup =
      this.state === 'windup' &&
      !this.hasBeenHit;

    const canTurnAfterBeingHit =
      this.hasBeenHit &&
      this.hitTurnaroundTimer <= 0;

    if (
      !canTurnDuringWindup &&
      !canTurnAfterBeingHit
    ) {
      return;
    }

    super.facePlayer(player);
  }

  // Keep the Dark Knight's movement behavior, but use the
  // Skeleton's four-frame walking animation.
  updateWalking(dt, tilemap, player) {
    super.updateWalking(dt, tilemap, player);

    this.walkFrameIndex %= WALK_FRAMES.length;
  }

  takeDamage(player = null) {
    if (
      this.state === 'dying' ||
      this.state === 'corpse' ||
      this.dead
    ) {
      return false;
    }

    this.health = Math.max(0, this.health - 1);
    this.hitFlashTimer = HIT_FLASH_DURATION;

    // The first successful hit alerts the Skeleton permanently.
    if (!this.hasBeenHit) {
      this.hasBeenHit = true;
    }

    // Only apply the 0.3-second turnaround delay if the hit came from behind.
    if (player) {
      const skeletonCenterX = this.x + this.width / 2;
      const playerCenterX = player.x + player.width / 2;
      const playerIsBehind = this.facing === 1
        ? playerCenterX < skeletonCenterX
        : playerCenterX > skeletonCenterX;

      if (playerIsBehind) {
        this.hitTurnaroundTimer = HIT_TURNAROUND_DELAY;
      }
    }

    // Play the hit sound on every successful hit,
    // including the final hit that defeats the Skeleton.
    this.audio?.playSfx('assets/audio/enemyHit.wav');

    if (this.health <= 0) {
      this.beginDeath();
    }

    return true;
  }

  beginDeath() {
    this.state = 'dying';
    this.stateTimer = 0;
    this.deathFrameIndex = 0;

    this.vx = 0;
    this.vy = 0;

    // Start the defeat-sound countdown.
    // The sound will play shortly after the collapse begins.
    this.defeatSoundTimer = DEFEAT_SOUND_DELAY;
  }

  updateDeathAnimation(dt) {
    // Count down to the defeat sound independently of the
    // collapse animation timing.
    if (this.defeatSoundTimer !== null) {
      this.defeatSoundTimer -= dt;

      if (this.defeatSoundTimer <= 0) {
        this.audio?.playSfx(
          'assets/audio/skeletonDefeat.wav',
          DEFEAT_SOUND_VOLUME
        );

        // Ensure the sound can only play once.
        this.defeatSoundTimer = null;
      }
    }

    // Advance the collapse animation.
    this.stateTimer += dt;

    while (this.stateTimer >= DEATH_FRAME_DURATION) {
      this.stateTimer -= DEATH_FRAME_DURATION;
      this.deathFrameIndex++;

      if (this.deathFrameIndex >= DEATH_FRAMES.length) {
        this.state = 'corpse';
        this.stateTimer = 0;
        this.deathFrameIndex = DEATH_FRAMES.length - 1;
        return;
      }
    }
  }

  beginAttack() {
    this.state = 'windup';
    this.stateTimer = 0;
    this.attackFrameIndex = 0;
    this.attackHasHitPlayer = false;

    this.windupTurnTimer = 0;

    // Generate a fresh random windup variation for this attack.
    this.setAttackWindupVariation();

    this.vx = 0;
  }

  updateAttackState(dt, tilemap, player) {
    this.stateTimer += dt;

    if (this.state === 'windup') {
      // Periodically check the player's position during windup.
      this.windupTurnTimer += dt;

      if (
        this.windupTurnTimer >=
        WINDUP_TURN_REACTION_DELAY
      ) {
        this.windupTurnTimer = 0;
        this.facePlayer(player);
      }

      // Use the Skeleton's own base windup duration plus
      // the shared random variation.
      const adjustedWindupDuration =
        this.getAdjustedWindupDuration(WINDUP_DURATION);

      if (this.stateTimer >= adjustedWindupDuration) {
        this.state = 'attack';
        this.stateTimer = 0;
        this.attackFrameIndex = 0;
      }

      return;
    }

    if (this.state === 'attack') {
      const duration =
        this.attackFrameIndex === ATTACK_FRAMES.length - 1
          ? FINAL_ATTACK_HOLD
          : ATTACK_FRAME_DURATION;

      if (this.stateTimer >= duration) {
        this.stateTimer -= duration;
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
      this.state !== 'attack' ||
      this.attackHasHitPlayer ||
      !ACTIVE_ATTACK_FRAMES.includes(this.attackFrameIndex)
    ) {
      return null;
    }

    const attackWidth = 76;
    const attackHeight = 48;
    const overlap = 16;

    return {
      x: this.facing === 1
        ? this.x + this.width - overlap
        : this.x - attackWidth + overlap,

      y: this.y + this.height / 2 - attackHeight / 2,
      width: attackWidth,
      height: attackHeight,
    };
  }

  getCurrentArtworkFrame() {
    if (this.state === 'dying' || this.state === 'corpse') {
      return DEATH_FRAMES[this.deathFrameIndex];
    }

    if (this.state === 'attack') {
      return ATTACK_FRAMES[this.attackFrameIndex];
    }

    // Keep the final attack pose visible throughout recovery.
    if (this.state === 'recovery') {
      return ATTACK_FRAMES[ATTACK_FRAMES.length - 1];
    }

    if (this.state === 'windup') {
      return WALK_FRAMES[0];
    }

    return WALK_FRAMES[
      this.walkFrameIndex % WALK_FRAMES.length
    ];
  }

  drawCurrentArtwork(ctx, zoom) {
    const frame = this.getCurrentArtworkFrame();

    if (!frame) return;

    // Draw the normal 96 x 96 frame at the standard character size.
    ctx.drawImage(
      this.spriteSheet,
      frame.x,
      frame.y,
      FRAME_SIZE,
      FRAME_SIZE,
      0,
      0,
      DRAW_SIZE * zoom,
      DRAW_SIZE * zoom
    );

    // Draw the extended sword separately so the Skeleton's body
    // remains the same size and position throughout the attack.
    if (frame.extension) {
      const extension = frame.extension;

      const extensionWidth =
        DRAW_SIZE * (extension.width / FRAME_SIZE);

      ctx.drawImage(
        this.spriteSheet,
        extension.x,
        extension.y,
        extension.width,
        FRAME_SIZE,
        DRAW_SIZE * zoom,
        0,
        extensionWidth * zoom,
        DRAW_SIZE * zoom
      );
    }
  }

  draw(ctx, camera) {
    if (this.dead) return;

    const zoom = camera.zoom;
    const frame = this.getCurrentArtworkFrame();

    if (!frame) return;

    const baseWorldX =
      this.x + (this.width - DRAW_SIZE) / 2;

    const baseWorldY =
      this.y + this.height - DRAW_SIZE;

    // The final three collapse frames and first resurrection frame
    // sink one-third of their rendered height into the ground.
    const groundOffset = frame.sinkIntoGround
      ? DRAW_SIZE / 3
      : 0;

    const baseScreenX = Math.round(
      (baseWorldX - camera.x) * zoom
    );

    const baseScreenY = Math.round(
      (baseWorldY + groundOffset - camera.y) * zoom
    );

    ctx.save();

    // Flip around the character's normal 64-pixel width.
    // This keeps the sword extension on the correct side.
    if (this.facing === -1) {
      ctx.translate(
        baseScreenX + DRAW_SIZE * zoom,
        baseScreenY
      );
      ctx.scale(-1, 1);
    } else {
      ctx.translate(baseScreenX, baseScreenY);
    }

    // Corpse artwork is drawn at full opacity and remains visible.
    this.drawCurrentArtwork(ctx, zoom);

    // Two brief pale-white flashes when damaged.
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

      this.drawCurrentArtwork(ctx, zoom);

      ctx.filter = 'none';
      ctx.globalAlpha = originalAlpha;
    }

    ctx.restore();
  }
}