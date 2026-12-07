// collectibleManager.js
// Creates, updates, resets, and draws collectible objects.
//
// Responsibilities:
// - Reads coin spawn positions extracted from Tiled.
// - Recognizes only objects using the designated coin tile.
// - Collects coins when touched by a living player.
// - Staggers coin sounds when multiple coins are collected together.
// - Animates collected coins shrinking and flying toward the HUD counter.
// - Tracks total coins and coins collected during the current life.
// - Restores all coins after death without losing the existing total.
//
// Tiled tileset:
// - Coin local tile ID: 16.
//
// The local tile ID is used so coins work even when different levels
// have different global GID ranges.

const COIN_TILE_ID = 16;

// Legacy fallback for spawn data that does not contain tileId.
const COIN_GLOBAL_GID = 125;

// Collection animation settings.
const COLLECTION_ANIMATION_DURATION = 0.45;

// Delay between sounds when multiple coins are collected.
const COIN_SOUND_INTERVAL = 0.07;

// HUD coin icon position. Keep these values synchronized with hud.js.
const HUD_COIN_X = 12;
const HUD_COIN_Y = 48;
const HUD_COIN_SIZE = 32;

export class CollectibleManager {
  constructor(collectibleSpawns, coinImage, audio = null) {
    this.coinImage = coinImage;
    this.audio = audio;

    // Keep only objects using the designated coin tile.
    // Prefer the local tile ID supplied by level.js.
    // Preserve original positions for future resets.
    this.collectibleSpawns = collectibleSpawns
      .filter((spawn) => (
        spawn.tileId === COIN_TILE_ID ||
        (
          spawn.tileId == null &&
          spawn.gid === COIN_GLOBAL_GID
        )
      ))
      .map((spawn) => ({ ...spawn }));

    this.coins = [];

    // Coins currently flying toward the HUD.
    this.collectingCoins = [];

    // Queued sounds waiting to play.
    this.pendingCoinSounds = [];
    this.coinSoundTimer = 0;

    // Total coins collected across all lives in this level.
    this.coinCount = 0;

    // Coins collected since the most recent spawn or retry.
    this.coinsCollectedThisLife = 0;

    // Create the initial set of coins.
    this.reset();
  }

  // Recreate every coin at its original Tiled spawn position.
  restoreCoins() {
    this.coins = this.collectibleSpawns.map((spawn) => ({
      ...spawn,
      collected: false,
    }));

    // Clear temporary collection effects when restoring coins.
    this.collectingCoins = [];
    this.pendingCoinSounds = [];
    this.coinSoundTimer = 0;
  }

  // Full reset for starting a completely new level.
  reset() {
    this.restoreCoins();

    this.coinCount = 0;
    this.coinsCollectedThisLife = 0;
  }

  // Called after the player dies and respawns.
  // Restore all coins, but preserve the total coin count.
  beginNewLife() {
    this.restoreCoins();

    this.coinsCollectedThisLife = 0;
  }

  // Called when the player chooses RESTART LEVEL.
  // Remove only coins collected during the current life.
  restartLevel() {
    this.coinCount = Math.max(
      0,
      this.coinCount - this.coinsCollectedThisLife
    );

    this.coinsCollectedThisLife = 0;

    this.restoreCoins();
  }

  update(dt, player) {
    // Update existing collection animations.
    this.updateCollectionAnimations(dt);

    // Process any queued collection sounds.
    this.updateCoinSounds(dt);

    // Coins cannot be collected during the death animation.
    if (!player || player.state !== 'alive') return;

    for (const coin of this.coins) {
      if (coin.collected) continue;

      if (this.overlaps(player, coin)) {
        coin.collected = true;

        this.coinCount += 1;
        this.coinsCollectedThisLife += 1;

        // Start a separate animation for this coin.
        this.collectingCoins.push({
          x: coin.x,
          y: coin.y,
          width: coin.width,
          height: coin.height,
          elapsed: 0,
        });

        // Queue one sound for this coin.
        this.pendingCoinSounds.push(true);
      }
    }
  }

  // Advances every coin flying toward the HUD.
  updateCollectionAnimations(dt) {
    for (const coin of this.collectingCoins) {
      coin.elapsed += dt;
    }

    this.collectingCoins = this.collectingCoins.filter(
      (coin) => coin.elapsed < COLLECTION_ANIMATION_DURATION
    );
  }

  // Plays queued coin sounds with a small gap between each one.
  updateCoinSounds(dt) {
    if (this.pendingCoinSounds.length === 0) return;

    this.coinSoundTimer -= dt;

    while (
      this.pendingCoinSounds.length > 0 &&
      this.coinSoundTimer <= 0
    ) {
      this.pendingCoinSounds.shift();

      this.audio?.playSfx('assets/audio/coin.wav');

      this.coinSoundTimer += COIN_SOUND_INTERVAL;
    }
  }

  overlaps(a, b) {
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y
    );
  }

  draw(ctx, camera) {
    if (!this.coinImage) return;

    const zoom = camera.zoom;

    // Draw coins that have not been collected.
    for (const coin of this.coins) {
      if (coin.collected) continue;

      const drawX = Math.round(
        (coin.x - camera.x) * zoom
      );

      const drawY = Math.round(
        (coin.y - camera.y) * zoom
      );

      ctx.drawImage(
        this.coinImage,
        drawX,
        drawY,
        coin.width * zoom,
        coin.height * zoom
      );
    }

    // Draw collected coins shrinking and flying toward the HUD.
    for (const coin of this.collectingCoins) {
      const progress = Math.min(
        coin.elapsed / COLLECTION_ANIMATION_DURATION,
        1
      );

      // Smooth acceleration and deceleration.
      const easedProgress =
        progress * progress * (3 - 2 * progress);

      // Convert the coin's original world position to screen space.
      const startX =
        (coin.x - camera.x) * zoom + (coin.width * zoom) / 2;

      const startY =
        (coin.y - camera.y) * zoom + (coin.height * zoom) / 2;

      // Target the center of the HUD coin icon.
      const targetX = HUD_COIN_X + HUD_COIN_SIZE / 2;
      const targetY = HUD_COIN_Y + HUD_COIN_SIZE / 2;

      const drawCenterX =
        startX + (targetX - startX) * easedProgress;

      const drawCenterY =
        startY + (targetY - startY) * easedProgress;

      // Shrink the coin as it approaches the counter.
      const scale = 1 - easedProgress * 0.85;

      const drawWidth = coin.width * zoom * scale;
      const drawHeight = coin.height * zoom * scale;

      ctx.drawImage(
        this.coinImage,
        drawCenterX - drawWidth / 2,
        drawCenterY - drawHeight / 2,
        drawWidth,
        drawHeight
      );
    }
  }
}