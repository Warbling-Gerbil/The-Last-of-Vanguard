
// enemyManager.js
// Creates, updates, and draws level enemies.
//
// Responsibilities:
// - Creates Dark Knights and Skeletons from Tiled enemy spawn markers.
// - Updates enemy movement, AI, and animations.
// - Checks player sword hitboxes against enemy hitboxes.
// - Ensures each enemy can only be damaged once per player swing.
// - Checks enemy attacks against the player.
// - Removes enemies that have been marked dead or moved outside the level.
// - Removes ordinary enemies outside the active boss arena.
// - Summons two special Dark Knights when the Dark Mage enters rage mode.
//
// Enemy tileset:
// - First global tile ID: 109.
// - Local tile ID 4: Dark Knight facing left.
// - Local tile ID 5: Dark Knight facing right.
// - Local tile ID 10: Skeleton facing right.
// - Local tile ID 11: Skeleton facing left.

import { DarkKnight } from '../entities/enemies/darkKnight.js';
import { Skeleton } from '../entities/enemies/skeleton.js';

const ENEMY_TILESET_FIRST_GID = 109;

const DARK_KNIGHT_LEFT_TILE_ID = 4;
const DARK_KNIGHT_RIGHT_TILE_ID = 5;

const SKELETON_RIGHT_TILE_ID = 10;
const SKELETON_LEFT_TILE_ID = 11;

const RAGE_KNIGHT_FADE_DURATION = 1.25;
const OUT_OF_LEVEL_MARGIN = 128;

// -----------------------------------------------------------
// COLLISION
// -----------------------------------------------------------

function overlaps(a, b) {
  if (!a || !b) return false;

  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export class EnemyManager {
  constructor(enemySpawns, images, audio = null) {
    this.enemySpawns = enemySpawns || [];
    this.images = images || {};
    this.audio = audio;

    this.enemies = [];
    this.rageKnightsSpawned = false;

    this.player = null;

    this.createEnemies();
  }

  // -----------------------------------------------------------
  // SPAWN MARKERS
  // -----------------------------------------------------------

  getLocalTileId(spawn) {
    if (Number.isFinite(spawn.tileId)) {
      return spawn.tileId;
    }

    if (Number.isFinite(spawn.gid)) {
      return spawn.gid - ENEMY_TILESET_FIRST_GID + 1;
    }

    return 0;
  }

  createEnemies() {
    this.enemies = [];
    this.rageKnightsSpawned = false;

    for (const enemySpawn of this.enemySpawns) {
      const tileId = this.getLocalTileId(enemySpawn);

      if (
        tileId === DARK_KNIGHT_LEFT_TILE_ID ||
        tileId === DARK_KNIGHT_RIGHT_TILE_ID
      ) {
        const spawn = {
          ...enemySpawn,
          direction:
            tileId === DARK_KNIGHT_RIGHT_TILE_ID ? 1 : -1,
        };

        this.enemies.push(
          new DarkKnight(
            spawn,
            this.images.darkKnight,
            this.audio
          )
        );

        continue;
      }

      if (
        tileId === SKELETON_RIGHT_TILE_ID ||
        tileId === SKELETON_LEFT_TILE_ID
      ) {
        const spawn = {
          ...enemySpawn,
          direction:
            tileId === SKELETON_RIGHT_TILE_ID ? 1 : -1,
        };

        this.enemies.push(
          new Skeleton(
            spawn,
            this.images.skeleton,
            this.audio
          )
        );
      }
    }
  }

  // -----------------------------------------------------------
  // RAGE KNIGHT SUMMONING
  // -----------------------------------------------------------

  spawnRageKnights(bossSpawn, tileWidth, tileHeight) {
    if (this.rageKnightsSpawned) {
      return false;
    }

    if (!bossSpawn || !this.images.darkKnight) {
      console.error(
        'Cannot summon rage Knights: boss spawn or Dark Knight sprite sheet is missing.',
        {
          bossSpawn,
          darkKnightImage: this.images.darkKnight,
        }
      );

      return false;
    }

    if (
      !Number.isFinite(bossSpawn.x) ||
      !Number.isFinite(bossSpawn.y) ||
      !Number.isFinite(tileWidth) ||
      !Number.isFinite(tileHeight) ||
      tileWidth <= 0 ||
      tileHeight <= 0
    ) {
      console.error(
        'Cannot summon rage Knights: invalid spawn coordinates or tile dimensions.',
        { bossSpawn, tileWidth, tileHeight }
      );

      return false;
    }

    // The original boss spawn marker is the reference tile.
    // The Knights appear six tiles to either side and one tile
    // below that original tile.
    const spawnY = bossSpawn.y + tileHeight;

    const leftSpawn = {
      x: bossSpawn.x - 6 * tileWidth,
      y: spawnY,
      width: tileWidth,
      height: tileHeight,
      direction: -1,
    };

    const rightSpawn = {
      x: bossSpawn.x + 6 * tileWidth,
      y: spawnY,
      width: tileWidth,
      height: tileHeight,
      direction: 1,
    };

    const rageOptions = {
      rageKnight: true,
      fadeInDuration: RAGE_KNIGHT_FADE_DURATION,
    };

    const leftKnight = new DarkKnight(
      leftSpawn,
      this.images.darkKnight,
      this.audio,
      rageOptions
    );

    const rightKnight = new DarkKnight(
      rightSpawn,
      this.images.darkKnight,
      this.audio,
      rageOptions
    );

    // Explicitly identify both summoned Knights.
    // Arena filtering uses this property to distinguish them
    // from ordinary enemies.
    leftKnight.isRageKnight = true;
    rightKnight.isRageKnight = true;

    this.enemies.push(leftKnight, rightKnight);

    this.rageKnightsSpawned = true;

    return true;
  }

  // -----------------------------------------------------------
  // RESET
  // -----------------------------------------------------------

  reset() {
    this.createEnemies();
  }

  // -----------------------------------------------------------
  // ARENA FILTERING
  // -----------------------------------------------------------

  removeOutsideArena(arenaBounds, arenaTop, arenaBottom) {
    if (!arenaBounds) return;

    this.enemies = this.enemies.filter((enemy) => {
      // Rage Knights are summoned outside the normal arena
      // boundaries by design. Do not remove them here.
      if (enemy.isRageKnight) {
        return true;
      }

      const centerX = enemy.x + enemy.width / 2;
      const centerY = enemy.y + enemy.height / 2;

      return (
        centerX >= arenaBounds.left &&
        centerX <= arenaBounds.right &&
        centerY >= arenaTop &&
        centerY <= arenaBottom
      );
    });
  }

  // -----------------------------------------------------------
  // PLAYER AND ENEMY COMBAT
  // -----------------------------------------------------------

  checkPlayerAttacks() {
    const player = this.player;

    if (
      !player ||
      player.state !== 'alive' ||
      typeof player.getAttackHitbox !== 'function' ||
      typeof player.hasHitEnemy !== 'function' ||
      typeof player.markAttackHit !== 'function'
    ) {
      return;
    }

    // Only enemies overlapping the player's actual sword
    // hitbox can receive damage.
    const attackHitbox = player.getAttackHitbox();

    if (!attackHitbox) return;

    for (const enemy of this.enemies) {
      if (
        enemy.isMaterializing ||
        enemy.state === 'dying' ||
        enemy.state === 'corpse' ||
        enemy.dead
      ) {
        continue;
      }

      // Do not damage the same enemy more than once
      // during a single sword swing.
      if (player.hasHitEnemy(enemy)) {
        continue;
      }

      const enemyHitbox = {
        x: enemy.x,
        y: enemy.y,
        width: enemy.width,
        height: enemy.height,
      };

      if (!overlaps(attackHitbox, enemyHitbox)) {
        continue;
      }

      // Skeleton.takeDamage() expects the attacking player.
      // DarkKnight.takeDamage() expects a numeric damage amount.
      let successfullyDamaged = false;

      if (enemy instanceof Skeleton) {
        successfullyDamaged = enemy.takeDamage(player);
      } else {
        successfullyDamaged = enemy.takeDamage(1);
      }

      // Record the hit only when damage was successfully applied.
      if (successfullyDamaged) {
        player.markAttackHit(enemy);
      }
    }
  }

  checkEnemyAttacks(player) {
    if (!player || player.state !== 'alive') return;

    for (const enemy of this.enemies) {
      if (
        enemy.isMaterializing ||
        enemy.dead ||
        enemy.state === 'dying' ||
        enemy.state === 'corpse' ||
        typeof enemy.getAttackHitbox !== 'function'
      ) {
        continue;
      }

      const attackHitbox = enemy.getAttackHitbox();

      if (!attackHitbox) continue;

      const playerHitbox = {
        x: player.x,
        y: player.y,
        width: player.width,
        height: player.height,
      };

      if (overlaps(attackHitbox, playerHitbox)) {
        player.takeDamage();
        enemy.markAttackHit?.();
      }
    }
  }

  // -----------------------------------------------------------
  // UPDATE
  // -----------------------------------------------------------

  update(dt, tilemap, player) {
    this.player = player;

    for (const enemy of this.enemies) {
      if (enemy.dead) continue;

      enemy.update(dt, tilemap, player);
    }

    this.checkPlayerAttacks();
    this.checkEnemyAttacks(player);

    this.enemies = this.enemies.filter((enemy) => {
      if (enemy.dead) {
        return false;
      }

      // Keep defeated Dark Knight and Skeleton armor in the level.
      if (
        enemy.state === 'corpse' ||
        enemy.state === 'dying'
      ) {
        return true;
      }

      if (!tilemap) return true;

      // Remove enemies that have moved well beyond the level.
      // This still applies to Rage Knights; preserving them from
      // arena filtering does not allow them to remain indefinitely
      // outside the actual level.
      return (
        enemy.x + enemy.width >= -OUT_OF_LEVEL_MARGIN &&
        enemy.x <= tilemap.widthPx + OUT_OF_LEVEL_MARGIN &&
        enemy.y + enemy.height >= -OUT_OF_LEVEL_MARGIN &&
        enemy.y <= tilemap.heightPx + OUT_OF_LEVEL_MARGIN
      );
    });

    this.player = null;
  }

  // -----------------------------------------------------------
  // DRAW
  // -----------------------------------------------------------

  draw(ctx, camera) {
    for (const enemy of this.enemies) {
      enemy.draw(ctx, camera);
    }
  }
}
