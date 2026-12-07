
// tilemap.js
// Stores and draws the level's tile layers.
// Boss blocks become visible and solid one row at a time during
// the Dark Mage encounter.

export class TileMap {
  constructor(levelData, tilesetImage) {
    this.terrain = levelData.terrain;
    this.background = levelData.background;
    this.overlay = levelData.overlay;
    this.blockers = levelData.blockers;

    this.bossBlocks = levelData.bossBlocks;

    // Only rows added to this set are currently solid and visible.
    this.activeBossBlockRows = new Set();

    this.tileWidth = levelData.tileWidth;
    this.tileHeight = levelData.tileHeight;
    this.tileSize = this.tileWidth;

    this.rows = levelData.height;
    this.cols = levelData.width;
    this.widthPx = this.cols * this.tileWidth;
    this.heightPx = this.rows * this.tileHeight;

    this.tilesetImage = tilesetImage;
    this.tileset = levelData.tileset;
  }

  isSolid(col, row) {
    if (
      row < 0 ||
      col < 0 ||
      col >= this.cols ||
      row >= this.rows
    ) {
      return false;
    }

    if (this.terrain[row][col] !== 0) {
      return true;
    }

    return (
      this.bossBlocks !== null &&
      this.bossBlocks !== undefined &&
      this.activeBossBlockRows.has(row) &&
      this.bossBlocks[row][col] !== 0
    );
  }

  isBlocker(col, row) {
    if (!this.blockers) return false;

    if (
      row < 0 ||
      col < 0 ||
      col >= this.cols ||
      row >= this.rows
    ) {
      return false;
    }

    return this.blockers[row][col] !== 0;
  }

  activateBossBlockRow(row) {
    if (!this.bossBlocks) return;
    this.activeBossBlockRows.add(row);
  }

  deactivateBossBlockRow(row) {
    this.activeBossBlockRows.delete(row);
  }

  clearBossBlocks() {
    this.activeBossBlockRows.clear();
  }

  drawBackground(ctx, camera) {
    if (!this.background) return;

    const bounds = this.getVisibleBounds(camera);

    this.drawLayer(
      ctx,
      camera,
      this.background,
      bounds.firstCol,
      bounds.lastCol,
      bounds.firstRow,
      bounds.lastRow
    );
  }

  drawTerrain(ctx, camera) {
    const bounds = this.getVisibleBounds(camera);

    this.drawLayer(
      ctx,
      camera,
      this.terrain,
      bounds.firstCol,
      bounds.lastCol,
      bounds.firstRow,
      bounds.lastRow
    );
  }

  draw(ctx, camera) {
    this.drawBackground(ctx, camera);
    this.drawTerrain(ctx, camera);
    this.drawBossBlocks(ctx, camera);
  }

  drawBossBlocks(ctx, camera) {
    if (!this.bossBlocks || this.activeBossBlockRows.size === 0) {
      return;
    }

    const bounds = this.getVisibleBounds(camera);

    for (const row of this.activeBossBlockRows) {
      if (row < bounds.firstRow || row > bounds.lastRow) {
        continue;
      }

      for (
        let col = bounds.firstCol;
        col <= bounds.lastCol;
        col++
      ) {
        const gid = this.bossBlocks[row][col];

        if (gid === 0) continue;

        this.drawTile(ctx, camera, gid, col, row);
      }
    }
  }

  isPlayerInOverlay(player, threshold = 0.5) {
    if (!this.overlay || !player) return false;

    const playerArea = player.width * player.height;

    if (playerArea <= 0) return false;

    let overlappingArea = 0;

    const firstCol = Math.max(
      0,
      Math.floor(player.x / this.tileWidth)
    );

    const lastCol = Math.min(
      this.cols - 1,
      Math.floor(
        (player.x + player.width - 0.001) / this.tileWidth
      )
    );

    const firstRow = Math.max(
      0,
      Math.floor(player.y / this.tileHeight)
    );

    const lastRow = Math.min(
      this.rows - 1,
      Math.floor(
        (player.y + player.height - 0.001) / this.tileHeight
      )
    );

    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = firstCol; col <= lastCol; col++) {
        if (this.overlay[row][col] === 0) continue;

        const tileLeft = col * this.tileWidth;
        const tileRight = tileLeft + this.tileWidth;
        const tileTop = row * this.tileHeight;
        const tileBottom = tileTop + this.tileHeight;

        const overlapWidth = Math.max(
          0,
          Math.min(player.x + player.width, tileRight) -
          Math.max(player.x, tileLeft)
        );

        const overlapHeight = Math.max(
          0,
          Math.min(player.y + player.height, tileBottom) -
          Math.max(player.y, tileTop)
        );

        overlappingArea += overlapWidth * overlapHeight;
      }
    }

    return overlappingArea >= playerArea * threshold;
  }

  getVisibleBounds(camera) {
    return {
      firstCol: Math.max(
        0,
        Math.floor(camera.x / this.tileWidth)
      ),

      lastCol: Math.min(
        this.cols - 1,
        Math.ceil(
          (camera.x + camera.width) / this.tileWidth
        )
      ),

      firstRow: Math.max(
        0,
        Math.floor(camera.y / this.tileHeight)
      ),

      lastRow: Math.min(
        this.rows - 1,
        Math.ceil(
          (camera.y + camera.height) / this.tileHeight
        )
      ),
    };
  }

  drawLayer(ctx, camera, grid, firstCol, lastCol, firstRow, lastRow) {
    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = firstCol; col <= lastCol; col++) {
        const gid = grid[row][col];

        if (gid === 0) continue;

        this.drawTile(ctx, camera, gid, col, row);
      }
    }
  }

  drawTile(ctx, camera, gid, col, row) {
    const { sx, sy } = this.tileSource(gid);
    const zoom = camera.zoom;

    const drawX = Math.round(
      (col * this.tileWidth - camera.x) * zoom
    );

    const drawY = Math.round(
      (row * this.tileHeight - camera.y) * zoom
    );

    ctx.drawImage(
      this.tilesetImage,
      sx,
      sy,
      this.tileset.tileWidth,
      this.tileset.tileHeight,
      drawX,
      drawY,
      this.tileWidth * zoom,
      this.tileHeight * zoom
    );
  }

  drawOverlay(ctx, camera, opacity = 1) {
    if (!this.overlay) return;

    const bounds = this.getVisibleBounds(camera);

    ctx.save();
    ctx.globalAlpha *= opacity;

    this.drawLayer(
      ctx,
      camera,
      this.overlay,
      bounds.firstCol,
      bounds.lastCol,
      bounds.firstRow,
      bounds.lastRow
    );

    ctx.restore();
  }

  tileSource(gid) {
    const index = gid - this.tileset.firstGid;
    const col = index % this.tileset.columns;
    const row = Math.floor(index / this.tileset.columns);

    return {
      sx: col * this.tileset.tileWidth,
      sy: row * this.tileset.tileHeight,
    };
  }
}
