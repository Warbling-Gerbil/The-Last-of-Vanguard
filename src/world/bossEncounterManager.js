
// bossEncounterManager.js
// Controls the Dark Mage boss encounter.
//
// Rage mode:
// - Begins at 20 health or below.
// - Summons two special Dark Knights once.
// - Gives the Mage a slight red tint.
// - Rage-mode fireballs grow faster and travel 35% faster.
// - Upgrades Rain, Drop, and Dive.
// - Adds Corner Barrage.
//
// Normal recovery:
// - Returns to the arena center after each attack.
// - Only after every third completed attack does the Mage lower
//   to one tile above the arena floor.
// - Remains vulnerable there for three seconds.
// - Flies back to his original airborne height.
// - Waits one second before selecting another attack.
//
// Rage recovery:
// - Returns to the center while remaining airborne.
// - Skips the lowering and vulnerable pause.
// - Waits one second before selecting another attack.
//
// Defeat sequence:
// - The Mage progressively turns white and fades away.
// - Five explosion sounds play rapidly.
// - Boss-block rows are removed one at a time.
// - The player is released after the Mage and barriers are gone.
//
// The player takes contact damage while the Mage performs the Dive attack.

import { DarkMage } from '../entities/enemies/darkMage.js';

const BOSS_BLOCK_ROW_DELAY = 0.5;
const PLAYER_RELEASE_DELAY = 0.5;

const MAGE_DAMAGE_PER_HIT = 1;
const MAGE_RAGE_HEALTH_THRESHOLD = 20;

// Rage appearance and projectile upgrades.
const RAGE_FIREBALL_SPEED_MULTIPLIER = 1.35;
const RAGE_FIREBALL_GROW_FRAME_TIME = 0.025;

// Defeat sequence.
const MAGE_DEATH_SOUND = 'assets/audio/explode.mp3';
const MAGE_DEATH_SOUND_COUNT = 5;
const MAGE_DEATH_SOUND_INTERVAL = 0.14;

const HEALTH_BAR_WIDTH = 360;
const HEALTH_BAR_HEIGHT = 14;
const HEALTH_BAR_Y = 22;
const MAGE_NAME = 'DARK MAGE';

// Fireball source sheet: 500x128, with 125x64 frames.
const FIREBALL_FRAME_WIDTH = 125;
const FIREBALL_FRAME_HEIGHT = 64;

const FIREBALL_GROW_FRAMES = [0, 1, 2];
const FIREBALL_FLIGHT_FRAMES = [3, 4];

const FIREBALL_GROW_FRAME_TIME = 0.045;
const FIREBALL_FLIGHT_FRAME_TIME = 0.12;

// Fireball appearance and collision size.
const FIREBALL_DRAW_HEIGHT = 40;
const FIREBALL_DRAW_WIDTH =
  FIREBALL_DRAW_HEIGHT *
  (FIREBALL_FRAME_WIDTH / FIREBALL_FRAME_HEIGHT);

const FIREBALL_HITBOX_SIZE = 22;

// Fireball audio.
const FIREBALL_WHOOSH_SOUND = 'assets/audio/fireWhoosh.wav';
const FIREBALL_CRACKLE_SOUND = 'assets/audio/fireCrackle.wav';

// Blast attack.
const BLAST_SHOTS = 3;
const BLAST_SHOT_DELAY = 1.8;
const BLAST_HOLD_TIME = 0.25;
const BLAST_SPEED = 330;

// Horizontal Drop attack.
const DROP_SHOTS = 3;
const DROP_SHOT_DELAY = 0.55;
const DROP_DASH_SPEED = 650;
const DROP_FIREBALL_SPEED = 310;

// Rage Drop fires a three-fireball fan in one volley.
const RAGE_DROP_ANGLES = [
  Math.PI / 2,
  Math.PI * 3 / 4,
  Math.PI / 4,
];

// Rain attack.
const RAIN_FIREBALL_COUNT = 5;
const RAGE_RAIN_FIREBALL_COUNT = 6;
const RAIN_STAGGER_DELAY = 0.22;
const RAIN_FALL_SPEED = 260;
const RAIN_EDGE_MARGIN = 56;
const RAIN_HEIGHT_ABOVE_ARENA = 11;

// Dive attack.
const DIVE_SPEED = 300;
const DIVE_RISE_SPEED = 100;
const DIVE_RISE_HORIZONTAL_SPEED = 45;
const DIVE_GROUND_HOLD = 0.65;
const DIVE_CONTACT_DAMAGE_COOLDOWN = 0.6;
const DIVE_TOTAL_LUNGES = 2;
const RAGE_DIVE_TOTAL_LUNGES = 3;

// Upward warning and pre-dive glide.
const DIVE_RISE_DISTANCE = 90;
const DIVE_WARNING_RISE = 24;
const DIVE_WARNING_SPEED = 120;
const DIVE_WARNING_GLIDE_DISTANCE = 24;
const DIVE_WARNING_GLIDE_SPEED = 90;

// The Mage stops slightly above the bottom of the arena.
const DIVE_TARGET_FLOOR_MARGIN = 16;

// Rage corner barrage.
const CORNER_BARRAGE_SHOTS = 3;
const CORNER_BARRAGE_SHOT_DELAY = 0.75;
const CORNER_BARRAGE_SPEED = 310;
const CORNER_BARRAGE_FLOOR_MARGIN = 6;

// Keeps the Mage's entire body inside the arena walls.
const CORNER_BARRAGE_WALL_MARGIN = 8;

// Center-return movement.
const RETURN_SPEED = 360;

// Normal recovery movement.
const RECOVERY_LOWER_SPEED = 80;
const RECOVERY_RISE_SPEED = 180;

// Recovery timing.
const RECOVERY_VULNERABLE_DURATION = 3;
const RECOVERY_WAIT_DURATION = 1;

// Initial delay before the first attack.
const INITIAL_ATTACK_DELAY = 1.8;

function rectanglesOverlap(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function getPlayerCenter(player) {
  return {
    x: player.x + player.width / 2,
    y: player.y + player.height / 2,
  };
}

// -------------------------------------------------------------
// FIREBALL
// -------------------------------------------------------------

class Fireball {
  constructor(
    image,
    x,
    y,
    angle = Math.PI / 2,
    audio = null,
    rageMode = false
  ) {
    this.image = image;
    this.audio = audio;

    this.x = x;
    this.y = y;

    this.vx = 0;
    this.vy = 0;

    this.angle = angle;

    this.width = FIREBALL_HITBOX_SIZE;
    this.height = FIREBALL_HITBOX_SIZE;

    this.mode = 'growing';
    this.growthFrame = 0;
    this.flightFrame = 0;

    this.animationTimer = 0;

    this.speed = 0;
    this.dead = false;

    this.scale = 0.35;

    this.allowAboveLevel = false;

    this.crackleAudio = null;
    this.hasLaunched = false;

    // Rage-mode charge fireballs complete their growth animation faster.
    this.growthFrameTime = rageMode
      ? RAGE_FIREBALL_GROW_FRAME_TIME
      : FIREBALL_GROW_FRAME_TIME;
  }

  get hitbox() {
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height / 2,
      width: this.width,
      height: this.height,
    };
  }

  aimAt(targetX, targetY) {
    this.angle = Math.atan2(
      targetY - this.y,
      targetX - this.x
    );
  }

  launch(angle, speed) {
    if (this.dead) return;

    this.angle = angle;
    this.speed = speed;

    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;

    this.mode = 'flying';
    this.animationTimer = 0;
    this.flightFrame = 0;

    if (!this.hasLaunched) {
      this.hasLaunched = true;

      this.audio?.playSfx(FIREBALL_WHOOSH_SOUND);

      this.crackleAudio =
        this.audio?.playSfx(FIREBALL_CRACKLE_SOUND) || null;

      if (this.crackleAudio) {
        this.crackleAudio.loop = true;
      }
    }
  }

  launchDownward(speed) {
    this.launch(Math.PI / 2, speed);
  }

  destroy() {
    if (this.dead && !this.crackleAudio) return;

    this.dead = true;

    if (this.crackleAudio) {
      this.crackleAudio.pause();

      try {
        this.crackleAudio.currentTime = 0;
      } catch (error) {
        // Ignore playback reset errors during cleanup.
      }

      this.crackleAudio = null;
    }
  }

  update(dt) {
    if (this.dead) return;

    this.animationTimer += dt;

    if (this.mode === 'growing') {
      while (
        this.animationTimer >= this.growthFrameTime &&
        this.growthFrame < FIREBALL_GROW_FRAMES.length - 1
      ) {
        this.animationTimer -= this.growthFrameTime;
        this.growthFrame += 1;
      }

      const growthScales = [0.35, 0.68, 1];
      this.scale = growthScales[this.growthFrame];

      return;
    }

    if (this.mode === 'flying') {
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      while (
        this.animationTimer >= FIREBALL_FLIGHT_FRAME_TIME
      ) {
        this.animationTimer -= FIREBALL_FLIGHT_FRAME_TIME;

        this.flightFrame =
          (this.flightFrame + 1) % FIREBALL_FLIGHT_FRAMES.length;
      }
    }
  }

  draw(ctx, camera) {
    if (this.dead || !this.image) return;

    let sourceFrame;

    if (this.mode === 'growing') {
      sourceFrame = FIREBALL_GROW_FRAMES[this.growthFrame];
    } else {
      sourceFrame = FIREBALL_FLIGHT_FRAMES[this.flightFrame];
    }

    const sourceX =
      (sourceFrame % 4) * FIREBALL_FRAME_WIDTH;

    const sourceY =
      Math.floor(sourceFrame / 4) * FIREBALL_FRAME_HEIGHT;

    const zoom = camera.zoom;

    const drawWidth =
      FIREBALL_DRAW_WIDTH * this.scale * zoom;

    const drawHeight =
      FIREBALL_DRAW_HEIGHT * this.scale * zoom;

    const screenX =
      (this.x - camera.x) * zoom;

    const screenY =
      (this.y - camera.y) * zoom;

    ctx.save();

    ctx.translate(screenX, screenY);
    ctx.rotate(this.angle);

    ctx.drawImage(
      this.image,
      sourceX,
      sourceY,
      FIREBALL_FRAME_WIDTH,
      FIREBALL_FRAME_HEIGHT,
      -drawWidth / 2,
      -drawHeight / 2,
      drawWidth,
      drawHeight
    );

    ctx.restore();
  }
}

// -------------------------------------------------------------
// BOSS ENCOUNTER MANAGER
// -------------------------------------------------------------

export class BossEncounterManager {
  constructor(levelData, mageImage, fireballImage, audio = null) {
    this.bossSpawn = levelData.bossSpawn || null;
    this.bossBlocks = levelData.bossBlocks || null;

    this.tileWidth = levelData.tileWidth;
    this.tileHeight = levelData.tileHeight;

    this.mageImage = mageImage;
    this.fireballImage = fireballImage;
    this.audio = audio;

    this.mage = null;

    this.phase = 'idle';

    this.rowTimer = 0;
    this.releaseTimer = 0;
    this.nextRowIndex = 0;

    this.materializeRows = [];
    this.removeRows = [];

    this.arenaBounds = this.calculateArenaBounds();
    this.arenaTop = this.calculateArenaTop();
    this.arenaBottom = this.calculateArenaBottom();

    this.arenaCenterX = this.arenaBounds
      ? (this.arenaBounds.left + this.arenaBounds.right) / 2
      : this.bossSpawn
        ? this.bossSpawn.x + this.bossSpawn.width / 2
        : 0;

    this.triggerConsumed = false;

    this.projectiles = [];
    this.chargeFireball = null;

    this.currentAttack = null;
    this.attackRecoveryTimer = 0;

    this.previousAttackType = null;

    this.recoveryStage = null;
    this.recoveryTimer = 0;

    this.mageHomeY = 0;

    this.diveContactCooldown = 0;

    this.rageMode = false;
    this.rageKnightsSpawned = false;

    this.normalAttacksSinceRecovery = 0;

    this.deathSoundTimer = 0;
    this.deathSoundsPlayed = 0;
  }

  get isDefeated() {
    return this.phase === 'defeated';
  }

  get isActive() {
    return (
      this.phase === 'materializing' ||
      this.phase === 'opening' ||
      this.phase === 'active' ||
      this.phase === 'closing' ||
      this.phase === 'dying'
    );
  }

  // -----------------------------------------------------------
  // ARENA BOUNDS
  // -----------------------------------------------------------

  calculateArenaBounds() {
    if (!this.bossBlocks || this.bossBlocks.length === 0) {
      return null;
    }

    const occupiedColumns = [];

    for (const row of this.bossBlocks) {
      for (let col = 0; col < row.length; col++) {
        if (row[col] !== 0) {
          occupiedColumns.push(col);
        }
      }
    }

    if (occupiedColumns.length === 0) {
      return null;
    }

    const leftColumn = Math.min(...occupiedColumns);
    const rightColumn = Math.max(...occupiedColumns);

    return {
      left: leftColumn * this.tileWidth,
      right: (rightColumn + 1) * this.tileWidth,
    };
  }

  calculateArenaTop() {
    if (!this.bossBlocks || this.bossBlocks.length === 0) {
      return 0;
    }

    for (let row = 0; row < this.bossBlocks.length; row++) {
      if (this.bossBlocks[row].some((gid) => gid !== 0)) {
        return row * this.tileHeight;
      }
    }

    return 0;
  }

  calculateArenaBottom() {
    if (!this.bossBlocks || this.bossBlocks.length === 0) {
      return 0;
    }

    for (let row = this.bossBlocks.length - 1; row >= 0; row--) {
      if (this.bossBlocks[row].some((gid) => gid !== 0)) {
        return (row + 1) * this.tileHeight;
      }
    }

    return 0;
  }

  getCameraBounds() {
    if (!this.isActive) return null;
    return this.arenaBounds;
  }

  getOccupiedRows() {
    if (!this.bossBlocks) return [];

    const rows = [];

    for (let row = 0; row < this.bossBlocks.length; row++) {
      if (this.bossBlocks[row].some((gid) => gid !== 0)) {
        rows.push(row);
      }
    }

    return rows;
  }

  getArenaHorizontalLimits() {
    if (!this.arenaBounds || !this.mage) {
      return {
        min: -Infinity,
        max: Infinity,
      };
    }

    const halfWidth = this.mage.width / 2;

    return {
      min:
        this.arenaBounds.left +
        halfWidth +
        CORNER_BARRAGE_WALL_MARGIN,

      max:
        this.arenaBounds.right -
        halfWidth -
        CORNER_BARRAGE_WALL_MARGIN,
    };
  }

  getMageHeight() {
    if (!this.mage) return 0;

    return (
      this.mage.hitboxHeight ||
      this.mage.height
    );
  }

  getMageHitbox() {
    if (!this.mage) return null;

    if (this.mage.hitbox) {
      return this.mage.hitbox;
    }

    return {
      x: this.mage.x,
      y: this.mage.y,
      width: this.mage.width,
      height: this.mage.height,
    };
  }

  // -----------------------------------------------------------
  // ENCOUNTER START AND FINISH
  // -----------------------------------------------------------

  beginEncounter(player, tilemap) {
    if (this.phase !== 'idle' || !this.bossSpawn) {
      return;
    }

    this.triggerConsumed = true;

    player.setFrozen(true);

    this.mage = new DarkMage(
      this.bossSpawn,
      this.mageImage,
      this.audio
    );

    this.mageHomeY = this.mage.y;

    tilemap.clearBossBlocks();

    this.materializeRows = this.getOccupiedRows()
      .sort((a, b) => b - a);

    this.nextRowIndex = 0;
    this.rowTimer = 0;
    this.releaseTimer = 0;

    this.phase = 'materializing';

    this.activateNextRow(tilemap);
  }

  activateNextRow(tilemap) {
    if (this.nextRowIndex >= this.materializeRows.length) {
      this.phase = 'opening';
      this.releaseTimer = 0;
      return;
    }

    const row = this.materializeRows[this.nextRowIndex];

    tilemap.activateBossBlockRow(row);

    this.nextRowIndex += 1;
    this.rowTimer = 0;

    if (this.nextRowIndex >= this.materializeRows.length) {
      this.phase = 'opening';
      this.releaseTimer = 0;
    }
  }

  beginDefeat(player, tilemap) {
    if (this.phase !== 'active' || !this.mage) {
      return;
    }

    player.setFrozen(true);

    this.mage.beginDeath();

    for (const projectile of this.projectiles) {
      projectile.destroy();
    }

    this.projectiles = [];

    this.chargeFireball?.destroy();
    this.chargeFireball = null;

    this.currentAttack = null;

    this.recoveryStage = null;
    this.recoveryTimer = 0;

    this.removeRows = this.getOccupiedRows()
      .sort((a, b) => a - b);

    this.nextRowIndex = 0;
    this.rowTimer = 0;
    this.releaseTimer = 0;

    this.deathSoundsPlayed = 0;
    this.deathSoundTimer = 0;

    this.audio?.playSfx(MAGE_DEATH_SOUND);
    this.deathSoundsPlayed += 1;

    this.deactivateNextRow(tilemap);

    this.phase = 'dying';
  }

  deactivateNextRow(tilemap) {
    if (this.nextRowIndex >= this.removeRows.length) {
      return;
    }

    const row = this.removeRows[this.nextRowIndex];

    tilemap.deactivateBossBlockRow(row);

    this.nextRowIndex += 1;
    this.rowTimer = 0;
  }

  updateDeathSequence(dt, player, tilemap) {
    if (this.mage && !this.mage.deathComplete) {
      this.mage.update(dt);
    }

    if (this.deathSoundsPlayed < MAGE_DEATH_SOUND_COUNT) {
      this.deathSoundTimer += dt;

      while (
        this.deathSoundTimer >= MAGE_DEATH_SOUND_INTERVAL &&
        this.deathSoundsPlayed < MAGE_DEATH_SOUND_COUNT
      ) {
        this.deathSoundTimer -= MAGE_DEATH_SOUND_INTERVAL;

        this.audio?.playSfx(MAGE_DEATH_SOUND);
        this.deathSoundsPlayed += 1;
      }
    }

    if (this.nextRowIndex < this.removeRows.length) {
      this.rowTimer += dt;

      if (this.rowTimer >= BOSS_BLOCK_ROW_DELAY) {
        this.deactivateNextRow(tilemap);
      }
    }

    const mageFinished =
      !this.mage || this.mage.deathComplete;

    const barriersFinished =
      this.nextRowIndex >= this.removeRows.length;

    if (mageFinished && barriersFinished) {
      this.mage = null;
      this.phase = 'defeated';

      player.setFrozen(false);
    }
  }

  // -----------------------------------------------------------
  // RAGE MODE
  // -----------------------------------------------------------

  activateRageMode(enemyManager) {
    if (this.rageMode || !this.mage) return;

    this.rageMode = true;
    this.mage.isEnraged = true;

    if (
      enemyManager &&
      !this.rageKnightsSpawned &&
      typeof enemyManager.spawnRageKnights === 'function'
    ) {
      enemyManager.spawnRageKnights(
        this.bossSpawn,
        this.tileWidth,
        this.tileHeight
      );

      this.rageKnightsSpawned = true;
    }

    if (
      this.recoveryStage === 'lowering' ||
      this.recoveryStage === 'vulnerable'
    ) {
      this.recoveryStage = 'rising';
      this.recoveryTimer = 0;
    }
  }

  getFireballSpeed(baseSpeed) {
    return this.rageMode
      ? baseSpeed * RAGE_FIREBALL_SPEED_MULTIPLIER
      : baseSpeed;
  }

  // -----------------------------------------------------------
  // ATTACK SELECTION
  // -----------------------------------------------------------

  startRandomAttack(player) {
    const allAttacks = [
      'blast',
      'drop',
      'rain',
      'dive',
    ];

    if (this.rageMode) {
      allAttacks.push('cornerBarrage');
    }

    const availableAttacks = allAttacks.filter(
      (type) => type !== this.previousAttackType
    );

    const selected = availableAttacks[
      Math.floor(Math.random() * availableAttacks.length)
    ];

    this.previousAttackType = selected;

    if (selected === 'blast') {
      this.startBlastAttack();
    } else if (selected === 'drop') {
      this.startDropAttack(player);
    } else if (selected === 'rain') {
      this.startRainAttack();
    } else if (selected === 'dive') {
      this.startDiveAttack(player);
    } else {
      this.startCornerBarrage();
    }
  }

  startBlastAttack() {
    this.currentAttack = {
      type: 'blast',
      stage: 'raise',
      timer: 0,
      shotsFired: 0,
    };

    this.chargeFireball = null;

    this.mage.setAnimation('staffRaise');
  }

  startDropAttack(player) {
    this.mage.setAnimation('dash');

    const target = this.getDashTarget(player);

    this.currentAttack = {
      type: 'drop',
      stage: 'dash',
      timer: 0,
      shotsFired: 0,
      targetX: target.x,
      reachedTarget: false,
    };

    this.chargeFireball = null;

    this.mage.setFacing(
      target.centerX < this.mage.centerX ? -1 : 1
    );
  }

  startRainAttack() {
    const bounds = this.arenaBounds;

    if (!bounds) {
      this.finishAttack();
      return;
    }

    const fireballCount = this.rageMode
      ? RAGE_RAIN_FIREBALL_COUNT
      : RAIN_FIREBALL_COUNT;

    const left = bounds.left + RAIN_EDGE_MARGIN;
    const right = bounds.right - RAIN_EDGE_MARGIN;

    const usableWidth = Math.max(1, right - left);
    const sectionWidth = usableWidth / fireballCount;

    const spawnXs = [];

    for (let i = 0; i < fireballCount; i++) {
      const sectionLeft = left + i * sectionWidth;
      const sectionRight = sectionLeft + sectionWidth;

      spawnXs.push(
        randomBetween(
          sectionLeft + sectionWidth * 0.2,
          sectionRight - sectionWidth * 0.2
        )
      );
    }

    this.currentAttack = {
      type: 'rain',
      stage: 'releasing',
      timer: 0,
      spawned: 0,
      fireballCount,
      spawnXs,
    };

    this.mage.setAnimation('staffRaise');
  }

  // -----------------------------------------------------------
  // DIVE ATTACK SETUP
  // -----------------------------------------------------------

  startDiveAttack(player) {
    this.mage.setAnimation('dash');

    const target = this.getDashTarget(player);

    const initialDirection =
      Math.sign(target.centerX - this.mage.centerX) ||
      this.mage.facing;

    const warningTargetX =
      this.mage.centerX +
      clamp(
        target.centerX - this.mage.centerX,
        -DIVE_WARNING_GLIDE_DISTANCE,
        DIVE_WARNING_GLIDE_DISTANCE
      );

    this.currentAttack = {
      type: 'dive',
      stage: 'preparing',
      timer: 0,
      cyclesCompleted: 0,

      targetX: this.mage.centerX,
      targetY: this.mage.y,

      direction: initialDirection,

      warningTargetX,
      warningTargetY: this.mage.y - DIVE_WARNING_RISE,

      riseTargetX: this.mage.centerX,
    };

    this.diveContactCooldown = 0;
    this.chargeFireball = null;
  }

  beginDiveDescent(player) {
    const attack = this.currentAttack;

    if (!attack || attack.type !== 'dive') return;

    const target = this.getDashTarget(player);

    const direction =
      Math.sign(target.centerX - this.mage.centerX) ||
      this.mage.facing;

    const mageHeight = this.getMageHeight();

    let targetY =
      this.arenaBottom -
      mageHeight -
      DIVE_TARGET_FLOOR_MARGIN;

    if (
      !Number.isFinite(targetY) ||
      targetY <= this.mage.y
    ) {
      targetY = this.mage.y + 120;
    }

    attack.targetX = target.centerX;
    attack.targetY = targetY;
    attack.direction = direction;
    attack.timer = 0;
    attack.stage = 'descending';

    this.mage.setFacing(direction);
    this.mage.setAnimation('dash');
  }

  facePlayer(player) {
    const playerCenter = getPlayerCenter(player);

    this.mage.setFacing(
      playerCenter.x < this.mage.centerX ? -1 : 1
    );
  }

  getDashTarget(player) {
    const playerCenter = getPlayerCenter(player);
    const halfWidth = this.mage.width / 2;

    let targetCenterX = playerCenter.x;

    if (this.arenaBounds) {
      const limits = this.getArenaHorizontalLimits();

      if (limits.min <= limits.max) {
        targetCenterX = clamp(
          targetCenterX,
          limits.min,
          limits.max
        );
      } else {
        targetCenterX = this.arenaCenterX;
      }
    }

    return {
      x: targetCenterX - halfWidth,
      centerX: targetCenterX,
    };
  }

  // -----------------------------------------------------------
  // MAGE CENTER RETURN AND RECOVERY
  // -----------------------------------------------------------

  getRecoveryTargetY() {
    if (!this.mage) return this.mageHomeY;

    return (
      this.arenaBottom -
      this.tileHeight -
      this.mage.height
    );
  }

  updateRecovery(dt) {
    if (!this.mage || !this.recoveryStage) return;

    const mage = this.mage;

    if (mage.animationName !== 'hover') {
      mage.setAnimation('hover');
    }

    if (
      this.rageMode &&
      (
        this.recoveryStage === 'lowering' ||
        this.recoveryStage === 'vulnerable'
      )
    ) {
      this.recoveryStage = 'rising';
      this.recoveryTimer = 0;
    }

    if (this.recoveryStage === 'returning') {
      const limits = this.getArenaHorizontalLimits();

      const targetX = clamp(
        this.arenaCenterX,
        limits.min,
        limits.max
      );

      const dx = targetX - mage.centerX;
      const horizontalStep = RETURN_SPEED * dt;

      if (Math.abs(dx) <= horizontalStep || Math.abs(dx) <= 1) {
        mage.setCenterX(targetX);

        if (this.rageMode) {
          mage.y = this.mageHomeY;
          mage.baseY = this.mageHomeY;

          this.recoveryStage = 'waiting';
          this.recoveryTimer = RECOVERY_WAIT_DURATION;
        } else if (this.normalAttacksSinceRecovery >= 3) {
          this.normalAttacksSinceRecovery = 0;
          this.recoveryStage = 'lowering';
        } else {
          this.recoveryStage = 'waiting';
          this.recoveryTimer = RECOVERY_WAIT_DURATION;
        }
      } else {
        mage.setCenterX(
          mage.centerX + Math.sign(dx) * horizontalStep
        );
      }

      return;
    }

    if (this.recoveryStage === 'lowering') {
      const targetY = this.getRecoveryTargetY();
      const dy = targetY - mage.y;

      const verticalStep = RECOVERY_LOWER_SPEED * dt;

      if (Math.abs(dy) <= verticalStep || Math.abs(dy) <= 1) {
        mage.y = targetY;
        mage.baseY = targetY;

        this.recoveryStage = 'vulnerable';
        this.recoveryTimer = RECOVERY_VULNERABLE_DURATION;
      } else {
        mage.y += Math.sign(dy) * verticalStep;
        mage.baseY = mage.y;
      }

      return;
    }

    if (this.recoveryStage === 'vulnerable') {
      this.recoveryTimer -= dt;

      if (this.recoveryTimer <= 0) {
        this.recoveryTimer = 0;
        this.recoveryStage = 'rising';
      }

      return;
    }

    if (this.recoveryStage === 'rising') {
      const dy = this.mageHomeY - mage.y;
      const verticalStep = RECOVERY_RISE_SPEED * dt;

      if (Math.abs(dy) <= verticalStep || Math.abs(dy) <= 1) {
        mage.y = this.mageHomeY;
        mage.baseY = this.mageHomeY;

        this.recoveryStage = 'waiting';
        this.recoveryTimer = RECOVERY_WAIT_DURATION;
      } else {
        mage.y += Math.sign(dy) * verticalStep;
        mage.baseY = mage.y;
      }

      return;
    }

    if (this.recoveryStage === 'waiting') {
      this.recoveryTimer -= dt;

      if (this.recoveryTimer <= 0) {
        this.recoveryTimer = 0;
        this.recoveryStage = null;
      }
    }
  }

  // -----------------------------------------------------------
  // FIREBALL CREATION
  // -----------------------------------------------------------

  createChargeFireball() {
    const tip = this.mage.getStaffTip();

    this.chargeFireball = new Fireball(
      this.fireballImage,
      tip.x,
      tip.y,
      Math.PI / 2,
      this.audio,
      this.rageMode
    );
  }

  updateChargeFireballPosition() {
    if (!this.chargeFireball || !this.mage) return;

    const tip = this.mage.getStaffTip();

    this.chargeFireball.x = tip.x;
    this.chargeFireball.y = tip.y;
  }

  launchChargeFireball(angle, speed) {
    if (!this.chargeFireball) return;

    this.chargeFireball.launch(
      angle,
      this.getFireballSpeed(speed)
    );

    this.projectiles.push(this.chargeFireball);
    this.chargeFireball = null;
  }

  spawnDirectionalFireball(x, y, angle, speed) {
    const fireball = new Fireball(
      this.fireballImage,
      x,
      y,
      angle,
      this.audio,
      this.rageMode
    );

    fireball.mode = 'flying';
    fireball.growthFrame = 2;
    fireball.scale = 1;

    fireball.launch(
      angle,
      this.getFireballSpeed(speed)
    );

    this.projectiles.push(fireball);
  }

  spawnDownwardFireball(
    x,
    y,
    speed,
    allowAboveLevel = false
  ) {
    const fireball = new Fireball(
      this.fireballImage,
      x,
      y,
      Math.PI / 2,
      this.audio,
      this.rageMode
    );

    fireball.mode = 'flying';
    fireball.growthFrame = 2;
    fireball.scale = 1;

    fireball.allowAboveLevel = allowAboveLevel;

    fireball.launchDownward(
      this.getFireballSpeed(speed)
    );

    this.projectiles.push(fireball);
  }

  // -----------------------------------------------------------
  // BLAST ATTACK
  // -----------------------------------------------------------

  updateBlastAttack(dt, player) {
    const attack = this.currentAttack;

    attack.timer += dt;

    if (attack.stage === 'raise') {
      if (this.mage.animationComplete) {
        this.createChargeFireball();

        attack.stage = 'charge';
        attack.timer = 0;
      }

      return;
    }

    if (attack.stage === 'charge') {
      this.updateChargeFireballPosition();

      const target = getPlayerCenter(player);

      this.chargeFireball.aimAt(target.x, target.y);
      this.chargeFireball.update(dt);

      if (
        this.chargeFireball.growthFrame >=
        FIREBALL_GROW_FRAMES.length - 1
      ) {
        attack.stage = 'hold';
        attack.timer = 0;
      }

      return;
    }

    if (attack.stage === 'hold') {
      this.updateChargeFireballPosition();

      const target = getPlayerCenter(player);

      this.chargeFireball.aimAt(target.x, target.y);

      if (attack.timer >= BLAST_HOLD_TIME) {
        const angle = Math.atan2(
          target.y - this.chargeFireball.y,
          target.x - this.chargeFireball.x
        );

        this.launchChargeFireball(angle, BLAST_SPEED);

        this.mage.setAnimation('staffLower');

        attack.shotsFired += 1;
        attack.stage = 'betweenShots';
        attack.timer = 0;
      }

      return;
    }

    if (attack.stage === 'betweenShots') {
      if (attack.shotsFired >= BLAST_SHOTS) {
        if (this.projectiles.length === 0) {
          this.finishAttack();
        }

        return;
      }

      if (attack.timer >= BLAST_SHOT_DELAY) {
        this.mage.setAnimation('staffRaise');

        attack.stage = 'raise';
        attack.timer = 0;
      }
    }
  }

  // -----------------------------------------------------------
  // DROP ATTACK
  // -----------------------------------------------------------

  updateDropAttack(dt, player) {
    const attack = this.currentAttack;

    attack.timer += dt;

    if (attack.stage === 'dash') {
      const dx = attack.targetX - this.mage.x;
      const distance = Math.abs(dx);
      const movement = DROP_DASH_SPEED * dt;

      const fixedY = this.mage.y;

      if (distance <= movement || distance <= 1) {
        this.mage.setPosition(attack.targetX, fixedY);
        attack.reachedTarget = true;
      } else {
        const directionX = Math.sign(dx);

        this.mage.setPosition(
          this.mage.x + directionX * movement,
          fixedY
        );
      }

      if (
        this.mage.animationComplete &&
        !attack.reachedTarget
      ) {
        this.mage.setAnimation('dash');
      }

      if (
        attack.reachedTarget &&
        this.mage.animationComplete
      ) {
        this.mage.setAnimation('staffRaise');

        attack.stage = 'raise';
        attack.timer = 0;
      }

      return;
    }

    if (attack.stage === 'raise') {
      this.facePlayer(player);

      if (this.mage.animationComplete) {
        const tip = this.mage.getStaffTip();

        if (this.rageMode) {
          for (const angle of RAGE_DROP_ANGLES) {
            this.spawnDirectionalFireball(
              tip.x,
              tip.y,
              angle,
              DROP_FIREBALL_SPEED
            );
          }

          attack.shotsFired = 1;
        } else {
          this.spawnDownwardFireball(
            tip.x,
            tip.y,
            DROP_FIREBALL_SPEED
          );

          attack.shotsFired += 1;
        }

        this.mage.setAnimation('staffLower');

        attack.stage = 'betweenShots';
        attack.timer = 0;
      }

      return;
    }

    if (attack.stage === 'betweenShots') {
      const requiredShots = this.rageMode ? 1 : DROP_SHOTS;

      if (attack.shotsFired >= requiredShots) {
        if (this.projectiles.length === 0) {
          this.finishAttack();
        }

        return;
      }

      if (attack.timer >= DROP_SHOT_DELAY) {
        this.mage.setAnimation('dash');

        const target = this.getDashTarget(player);

        attack.targetX = target.x;
        attack.reachedTarget = false;

        this.mage.setFacing(
          target.centerX < this.mage.centerX ? -1 : 1
        );

        attack.stage = 'dash';
        attack.timer = 0;
      }
    }
  }

  // -----------------------------------------------------------
  // RAIN ATTACK
  // -----------------------------------------------------------

  updateRainAttack(dt) {
    const attack = this.currentAttack;

    if (attack.stage !== 'releasing') return;

    attack.timer += dt;

    if (
      attack.spawned < attack.fireballCount &&
      attack.timer >= RAIN_STAGGER_DELAY
    ) {
      attack.timer -= RAIN_STAGGER_DELAY;

      const x = attack.spawnXs[attack.spawned];

      const spawnY =
        this.arenaTop -
        RAIN_HEIGHT_ABOVE_ARENA * this.tileHeight;

      this.spawnDownwardFireball(
        x,
        spawnY,
        RAIN_FALL_SPEED,
        true
      );

      attack.spawned += 1;
    }

    if (
      attack.spawned >= attack.fireballCount &&
      this.projectiles.length === 0
    ) {
      this.finishAttack();
    }
  }

  // -----------------------------------------------------------
  // DIVE ATTACK
  // -----------------------------------------------------------

  updateDiveAttack(dt, player) {
    const attack = this.currentAttack;
    const mage = this.mage;

    attack.timer += dt;

    if (attack.stage === 'preparing') {
      const targetY = attack.warningTargetY;
      const targetX = attack.warningTargetX;

      const dx = targetX - mage.centerX;
      const dy = targetY - mage.y;

      const horizontalMovement =
        DIVE_WARNING_GLIDE_SPEED * dt;

      const verticalMovement =
        DIVE_WARNING_SPEED * dt;

      const nextX =
        Math.abs(dx) <= horizontalMovement
          ? targetX
          : mage.centerX +
            Math.sign(dx) * horizontalMovement;

      const nextY =
        Math.abs(dy) <= verticalMovement
          ? targetY
          : mage.y +
            Math.sign(dy) * verticalMovement;

      mage.setCenterX(nextX);
      mage.y = nextY;
      mage.baseY = mage.y;

      if (dx !== 0) {
        mage.setFacing(Math.sign(dx));
      }

      if (
        Math.abs(mage.y - targetY) <= 1 &&
        Math.abs(mage.centerX - targetX) <= 1
      ) {
        mage.setCenterX(targetX);
        mage.y = targetY;
        mage.baseY = targetY;

        this.beginDiveDescent(player);
      }

      return;
    }

    if (attack.stage === 'descending') {
      const dx = attack.targetX - mage.centerX;
      const dy = attack.targetY - mage.y;

      const distance = Math.hypot(dx, dy);
      const movement = DIVE_SPEED * dt;

      if (distance <= movement || distance <= 1) {
        mage.setCenterX(attack.targetX);
        mage.y = attack.targetY;
        mage.baseY = mage.y;

        mage.setAnimation('groundStrike');

        attack.stage = 'groundStrike';
        attack.timer = 0;

        return;
      }

      const directionX = Math.sign(dx) || attack.direction;

      mage.setFacing(directionX);

      mage.setCenterX(
        mage.centerX + (dx / distance) * movement
      );

      mage.y += (dy / distance) * movement;
      mage.baseY = mage.y;

      return;
    }

    if (attack.stage === 'groundStrike') {
      if (attack.timer >= DIVE_GROUND_HOLD) {
        mage.setAnimation('dash');
        mage.setFacing(attack.direction);

        const limits = this.getArenaHorizontalLimits();

        attack.riseTargetX = clamp(
          mage.centerX +
            attack.direction * DIVE_RISE_DISTANCE,
          limits.min,
          limits.max
        );

        attack.stage = 'rising';
        attack.timer = 0;
      }

      return;
    }

    if (attack.stage === 'rising') {
      mage.setFacing(attack.direction);

      const limits = this.getArenaHorizontalLimits();

      const targetX = clamp(
        attack.riseTargetX,
        limits.min,
        limits.max
      );

      const dx = targetX - mage.centerX;
      const dy = this.mageHomeY - mage.y;

      const horizontalStep =
        DIVE_RISE_HORIZONTAL_SPEED * dt;

      const verticalStep =
        DIVE_RISE_SPEED * dt;

      const nextX =
        Math.abs(dx) <= horizontalStep
          ? targetX
          : mage.centerX +
            Math.sign(dx) * horizontalStep;

      const nextY =
        Math.abs(dy) <= verticalStep
          ? this.mageHomeY
          : mage.y +
            Math.sign(dy) * verticalStep;

      mage.setCenterX(nextX);
      mage.y = nextY;
      mage.baseY = mage.y;

      if (
        Math.abs(mage.y - this.mageHomeY) <= 1 &&
        Math.abs(mage.centerX - targetX) <= 1
      ) {
        mage.setCenterX(targetX);
        mage.y = this.mageHomeY;
        mage.baseY = this.mageHomeY;

        attack.cyclesCompleted += 1;

        const requiredLunges = this.rageMode
          ? RAGE_DIVE_TOTAL_LUNGES
          : DIVE_TOTAL_LUNGES;

        if (attack.cyclesCompleted < requiredLunges) {
          const target = this.getDashTarget(player);

          attack.warningTargetX =
            mage.centerX +
            clamp(
              target.centerX - mage.centerX,
              -DIVE_WARNING_GLIDE_DISTANCE,
              DIVE_WARNING_GLIDE_DISTANCE
            );

          attack.warningTargetY =
            mage.y - DIVE_WARNING_RISE;

          attack.stage = 'preparing';
          attack.timer = 0;

          mage.setAnimation('dash');
        } else {
          this.finishAttack();
        }
      }
    }
  }

  // -----------------------------------------------------------
  // RAGE CORNER BARRAGE
  // -----------------------------------------------------------

  startCornerBarrage() {
    if (!this.arenaBounds || !this.mage) {
      this.finishAttack();
      return;
    }

    const limits = this.getArenaHorizontalLimits();

    const useLeftCorner = Math.random() < 0.5;

    const cornerX = useLeftCorner
      ? limits.min
      : limits.max;

    const cornerY =
      this.arenaBottom -
      this.getMageHeight() -
      CORNER_BARRAGE_FLOOR_MARGIN;

    this.currentAttack = {
      type: 'cornerBarrage',
      stage: 'flyingToCorner',
      timer: 0,
      shotsFired: 0,

      returnX: this.mage.centerX,
      returnY: this.mage.y,

      cornerX,
      cornerY,

      direction: useLeftCorner ? 1 : -1,
    };

    this.mage.setAnimation('dash');
    this.mage.setFacing(this.currentAttack.direction);
  }

  spawnCornerBarrageFireball(direction) {
    if (!this.arenaBounds || !this.mage) return;

    const radius = FIREBALL_HITBOX_SIZE / 2;

    const x = direction === 1
      ? this.arenaBounds.left + radius + 2
      : this.arenaBounds.right - radius - 2;

    const y =
      this.mage.y +
      this.getMageHeight() / 2;

    this.spawnDirectionalFireball(
      x,
      y,
      direction === 1 ? 0 : Math.PI,
      CORNER_BARRAGE_SPEED
    );
  }

  updateCornerBarrage(dt) {
    const attack = this.currentAttack;
    const mage = this.mage;

    if (!attack || !mage) return;

    if (attack.stage === 'flyingToCorner') {
      const dx = attack.cornerX - mage.centerX;
      const dy = attack.cornerY - mage.y;

      const distance = Math.hypot(dx, dy);
      const movement = RETURN_SPEED * dt;

      if (distance <= movement || distance <= 1) {
        mage.setCenterX(attack.cornerX);
        mage.y = attack.cornerY;
        mage.baseY = mage.y;

        attack.stage = 'firing';
        attack.timer = 0;
        attack.shotsFired = 0;

        mage.setFacing(attack.direction);
      } else {
        mage.setCenterX(
          mage.centerX + (dx / distance) * movement
        );

        mage.y += (dy / distance) * movement;
        mage.baseY = mage.y;
      }

      return;
    }

    if (attack.stage === 'firing') {
      attack.timer += dt;

      if (
        attack.shotsFired < CORNER_BARRAGE_SHOTS &&
        attack.timer >= CORNER_BARRAGE_SHOT_DELAY
      ) {
        attack.timer -= CORNER_BARRAGE_SHOT_DELAY;

        this.spawnCornerBarrageFireball(
          attack.direction
        );

        attack.shotsFired += 1;
      }

      if (attack.shotsFired >= CORNER_BARRAGE_SHOTS) {
        attack.stage = 'returning';
        attack.timer = 0;
      }

      return;
    }

    if (attack.stage === 'returning') {
      const dx = attack.returnX - mage.centerX;
      const dy = attack.returnY - mage.y;

      const distance = Math.hypot(dx, dy);
      const movement = RETURN_SPEED * dt;

      if (distance <= movement || distance <= 1) {
        mage.setCenterX(attack.returnX);
        mage.y = attack.returnY;
        mage.baseY = attack.returnY;

        attack.stage = 'waitingForProjectiles';
        attack.timer = 0;
      } else {
        mage.setCenterX(
          mage.centerX + (dx / distance) * movement
        );

        mage.y += (dy / distance) * movement;
        mage.baseY = mage.y;
      }

      return;
    }

    if (attack.stage === 'waitingForProjectiles') {
      if (this.projectiles.length === 0) {
        this.finishAttack();
      }
    }
  }

  // -----------------------------------------------------------
  // ATTACK UPDATE AND RECOVERY
  // -----------------------------------------------------------

  finishAttack() {
    this.currentAttack = null;

    this.chargeFireball?.destroy();
    this.chargeFireball = null;

    if (this.mage && !this.mage.dead) {
      this.mage.setAnimation('hover');

      if (!this.rageMode) {
        this.normalAttacksSinceRecovery += 1;
      }

      this.recoveryStage = 'returning';
      this.recoveryTimer = 0;
    } else {
      this.recoveryStage = null;
      this.recoveryTimer = 0;
      this.attackRecoveryTimer = 0;
    }
  }

  updateAttack(dt, player) {
    if (this.recoveryStage) {
      this.updateRecovery(dt);
      return;
    }

    if (!this.currentAttack) {
      this.attackRecoveryTimer -= dt;

      if (this.attackRecoveryTimer <= 0) {
        this.startRandomAttack(player);
      }

      return;
    }

    if (this.currentAttack.type === 'blast') {
      this.updateBlastAttack(dt, player);
    } else if (this.currentAttack.type === 'drop') {
      this.updateDropAttack(dt, player);
    } else if (this.currentAttack.type === 'rain') {
      this.updateRainAttack(dt);
    } else if (this.currentAttack.type === 'dive') {
      this.updateDiveAttack(dt, player);
    } else if (this.currentAttack.type === 'cornerBarrage') {
      this.updateCornerBarrage(dt);
    }
  }

  // -----------------------------------------------------------
  // MAGE CONTACT DAMAGE
  // -----------------------------------------------------------

  updateDiveContactDamage(dt, player) {
    if (this.diveContactCooldown > 0) {
      this.diveContactCooldown -= dt;
    }

    if (
      !this.currentAttack ||
      this.currentAttack.type !== 'dive' ||
      !['descending', 'groundStrike', 'rising'].includes(
        this.currentAttack.stage
      )
    ) {
      return;
    }

    if (this.diveContactCooldown > 0) {
      return;
    }

    const mageBox = this.getMageHitbox();

    const playerBox = {
      x: player.x,
      y: player.y,
      width: player.width,
      height: player.height,
    };

    if (rectanglesOverlap(mageBox, playerBox)) {
      player.takeDamage();

      this.diveContactCooldown =
        DIVE_CONTACT_DAMAGE_COOLDOWN;
    }
  }

  // -----------------------------------------------------------
  // PROJECTILE COLLISION AND UPDATE
  // -----------------------------------------------------------

  projectileHitsTerrain(projectile, tilemap) {
    const terrain = tilemap.terrain;

    if (!terrain) return false;

    const box = projectile.hitbox;

    const leftCol = Math.floor(box.x / this.tileWidth);

    const rightCol = Math.floor(
      (box.x + box.width - 1) / this.tileWidth
    );

    const topRow = Math.floor(box.y / this.tileHeight);

    const bottomRow = Math.floor(
      (box.y + box.height - 1) / this.tileHeight
    );

    for (let row = topRow; row <= bottomRow; row++) {
      for (let col = leftCol; col <= rightCol; col++) {
        if (
          row >= 0 &&
          row < terrain.length &&
          col >= 0 &&
          col < terrain[row].length &&
          terrain[row][col] !== 0
        ) {
          return true;
        }
      }
    }

    return false;
  }

  projectileIsOutsideLevel(projectile, tilemap) {
    const box = projectile.hitbox;

    if (
      box.y > tilemap.heightPx + FIREBALL_DRAW_HEIGHT
    ) {
      return true;
    }

    if (
      !projectile.allowAboveLevel &&
      box.y + box.height < 0
    ) {
      return true;
    }

    if (
      box.x + box.width < 0 ||
      box.x > tilemap.widthPx
    ) {
      return true;
    }

    return false;
  }

  updateProjectiles(dt, player, tilemap) {
    for (const projectile of this.projectiles) {
      projectile.update(dt);

      if (projectile.dead) continue;

      if (
        rectanglesOverlap(
          projectile.hitbox,
          {
            x: player.x,
            y: player.y,
            width: player.width,
            height: player.height,
          }
        )
      ) {
        projectile.destroy();
        player.takeDamage();
        continue;
      }

      if (this.projectileHitsTerrain(projectile, tilemap)) {
        projectile.destroy();
        continue;
      }

      if (
        this.projectileIsOutsideLevel(
          projectile,
          tilemap
        )
      ) {
        projectile.destroy();
      }
    }

    this.projectiles = this.projectiles.filter(
      (projectile) => !projectile.dead
    );
  }

  // -----------------------------------------------------------
  // MAIN UPDATE
  // -----------------------------------------------------------

  update(
    dt,
    player,
    tilemap,
    camera = null,
    enemyManager = null
  ) {
    if (!player || !tilemap) return;

    if (
      this.phase === 'idle' &&
      !this.triggerConsumed &&
      player.state === 'alive' &&
      this.bossSpawn
    ) {
      const playerRect = {
        x: player.x,
        y: player.y,
        width: player.width,
        height: player.height,
      };

      if (rectanglesOverlap(playerRect, this.bossSpawn)) {
        this.beginEncounter(player, tilemap);
      }
    }

    if (this.phase === 'idle' || this.phase === 'defeated') {
      return;
    }

    if (this.phase === 'materializing') {
      this.mage?.update(dt);

      this.rowTimer += dt;

      if (this.rowTimer >= BOSS_BLOCK_ROW_DELAY) {
        this.activateNextRow(tilemap);
      }

      return;
    }

    if (this.phase === 'opening') {
      this.mage?.update(dt);

      this.releaseTimer += dt;

      if (this.releaseTimer >= PLAYER_RELEASE_DELAY) {
        player.setFrozen(false);
        this.phase = 'active';

        this.attackRecoveryTimer = INITIAL_ATTACK_DELAY;
      }

      return;
    }

    if (this.phase === 'active') {
      if (!this.mage) return;

      this.mage.update(dt);

      this.updateProjectiles(
        dt,
        player,
        tilemap
      );

      this.updateDiveContactDamage(dt, player);

      this.updateAttack(dt, player);

      const attackHitbox = player.getAttackHitbox();

      if (
        attackHitbox &&
        !player.hasHitEnemy(this.mage) &&
        rectanglesOverlap(attackHitbox, {
          x: this.mage.x,
          y: this.mage.y,
          width: this.mage.width,
          height: this.mage.height,
        })
      ) {
        player.markAttackHit(this.mage);

        this.mage.takeDamage(MAGE_DAMAGE_PER_HIT);

        if (
          this.mage.health > 0 &&
          this.mage.health <= MAGE_RAGE_HEALTH_THRESHOLD
        ) {
          this.activateRageMode(enemyManager);
        }

        if (this.mage.health <= 0) {
          this.beginDefeat(player, tilemap);
        }
      }

      return;
    }

    if (this.phase === 'dying') {
      this.updateDeathSequence(dt, player, tilemap);
      return;
    }

    if (this.phase === 'closing') {
      this.rowTimer += dt;

      if (this.rowTimer >= BOSS_BLOCK_ROW_DELAY) {
        this.deactivateNextRow(tilemap);

        if (this.nextRowIndex >= this.removeRows.length) {
          this.phase = 'defeated';
          player.setFrozen(false);
        }
      }
    }
  }

  // -----------------------------------------------------------
  // RESET
  // -----------------------------------------------------------

  reset(player, tilemap) {
    player?.setFrozen(false);

    tilemap?.clearBossBlocks();

    this.mage = null;

    this.phase = 'idle';

    this.rowTimer = 0;
    this.releaseTimer = 0;
    this.nextRowIndex = 0;

    this.materializeRows = [];
    this.removeRows = [];

    this.triggerConsumed = false;

    for (const projectile of this.projectiles) {
      projectile.destroy();
    }

    this.projectiles = [];

    this.chargeFireball?.destroy();
    this.chargeFireball = null;

    this.currentAttack = null;
    this.attackRecoveryTimer = 0;

    this.previousAttackType = null;

    this.recoveryStage = null;
    this.recoveryTimer = 0;

    this.mageHomeY = 0;

    this.diveContactCooldown = 0;

    this.rageMode = false;
    this.rageKnightsSpawned = false;

    this.normalAttacksSinceRecovery = 0;

    this.deathSoundTimer = 0;
    this.deathSoundsPlayed = 0;
  }

  // -----------------------------------------------------------
  // DRAW
  // -----------------------------------------------------------

  draw(ctx, camera) {
    if (
      this.mage &&
      (
        this.phase === 'materializing' ||
        this.phase === 'opening' ||
        this.phase === 'active' ||
        this.phase === 'dying'
      )
    ) {
      ctx.save();

      // A restrained red filter makes rage mode visually distinct
      // without obscuring the Mage's sprite details.
      if (this.rageMode) {
        ctx.filter = 'sepia(0.22) saturate(1.45) hue-rotate(315deg)';
      }

      this.mage.draw(ctx, camera);

      ctx.restore();
    }

    if (this.phase === 'active') {
      if (this.chargeFireball) {
        this.chargeFireball.draw(ctx, camera);
      }

      for (const projectile of this.projectiles) {
        projectile.draw(ctx, camera);
      }

      if (this.mage) {
        this.drawHealthBar(ctx);
      }
    }
  }

  drawHealthBar(ctx) {
    if (!this.mage) return;

    const x = (800 - HEALTH_BAR_WIDTH) / 2;
    const y = HEALTH_BAR_Y;

    const healthRatio = Math.max(
      0,
      this.mage.health / this.mage.maxHealth
    );

    ctx.save();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.font = '18px Silver';
    ctx.fillStyle = '#ffffff';

    ctx.fillText(
      MAGE_NAME,
      400,
      y - 4
    );

    ctx.fillStyle = '#252525';

    ctx.fillRect(
      x,
      y,
      HEALTH_BAR_WIDTH,
      HEALTH_BAR_HEIGHT
    );

    ctx.fillStyle = '#a51f35';

    ctx.fillRect(
      x + 1,
      y + 1,
      (HEALTH_BAR_WIDTH - 2) * healthRatio,
      HEALTH_BAR_HEIGHT - 2
    );

    ctx.strokeStyle = '#d0d0d0';
    ctx.lineWidth = 2;

    ctx.strokeRect(
      x,
      y,
      HEALTH_BAR_WIDTH,
      HEALTH_BAR_HEIGHT
    );

    ctx.restore();
  }
}
