// collision.js
// Tile-based AABB collision resolution, shared by any entity with
// x/y/width/height/vx/vy (player now, enemies later). Axes are resolved
// separately (move+resolve X, then move+resolve Y) -- the standard
// technique for clean tile collision without corner-clipping bugs.
//
// Note: this operates purely on hitbox dimensions. Visual sprite overlap
// (e.g. an arm swinging past a wall) is a rendering concern, not this one.

export function moveAndCollide(entity, dt, tilemap) {
  entity.x += entity.vx * dt;
  resolveHorizontal(entity, tilemap);

  entity.y += entity.vy * dt;
  resolveVertical(entity, tilemap);
}

function resolveHorizontal(entity, tilemap) {
  const ts = tilemap.tileSize;
  const topRow = Math.floor(entity.y / ts);
  const bottomRow = Math.floor((entity.y + entity.height - 1) / ts);

  if (entity.vx > 0) {
    // Subtract 1 so an edge exactly on a tile boundary
    // does not count the adjacent tile as an overlap.
    const rightCol = Math.floor(
      (entity.x + entity.width - 1) / ts
    );
    for (let row = topRow; row <= bottomRow; row++) {
      if (tilemap.isSolid(rightCol, row)) {
        entity.x = rightCol * ts - entity.width;
        entity.vx = 0;
        break;
      }
    }
  } else if (entity.vx < 0) {
    const leftCol = Math.floor(entity.x / ts);
    for (let row = topRow; row <= bottomRow; row++) {
      if (tilemap.isSolid(leftCol, row)) {
        entity.x = (leftCol + 1) * ts;
        entity.vx = 0;
        break;
      }
    }
  }
}

function resolveVertical(entity, tilemap) {
  const ts = tilemap.tileSize;
  const leftCol = Math.floor(entity.x / ts);
  const rightCol = Math.floor((entity.x + entity.width - 1) / ts);

  entity.onGround = false;

  if (entity.vy > 0) {
    const bottomRow = Math.floor((entity.y + entity.height) / ts);
    for (let col = leftCol; col <= rightCol; col++) {
      if (tilemap.isSolid(col, bottomRow)) {
        entity.y = bottomRow * ts - entity.height;
        entity.vy = 0;
        entity.onGround = true;
        break;
      }
    }
  } else if (entity.vy < 0) {
    const topRow = Math.floor(entity.y / ts);
    for (let col = leftCol; col <= rightCol; col++) {
      if (tilemap.isSolid(col, topRow)) {
        entity.y = (topRow + 1) * ts;
        entity.vy = 0;
        break;
      }
    }
  }
}