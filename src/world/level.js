
// level.js
// Loads a Tiled JSON map and extracts world layers, enemy spawns,
// collectible spawns, instructional text, and the Dark Mage boss data.

export async function loadLevel(path) {
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(`Failed to load level: ${path} (${response.status})`);
  }

  const mapData = await response.json();

  const {
    width,
    height,
    tilewidth: tileWidth,
    tileheight: tileHeight,
  } = mapData;

  const layersByName = {};

  let enemySpawns = [];
  let collectibleSpawns = [];
  let commentSpawns = [];
  let bossSpawn = null;

  const levelMatch = path.match(/level[-_ ]?(\d+)/i);
  const levelNumber = levelMatch ? Number(levelMatch[1]) : 1;

  const commentTextByTileId = {
    22: 'WASD / ARROW KEYS TO MOVE',
    23: 'J / X / LEFT CLICK TO ATTACK',
    28: 'Each enemy is different. Skeletons\nattack faster, but are weaker and can be\nsurprised from behind.',
    35: 'A dead end wall?',
    40: 'Keep an eye for secret passageways\nfor bonus loot!',
  };

  for (const layer of mapData.layers) {
    const layerName = layer.name.toLowerCase();

    if (layer.type === 'tilelayer') {
      layersByName[layerName] = toGrid(
        layer.data,
        width,
        height
      );

      continue;
    }

    if (layer.type !== 'objectgroup') continue;

    if (layerName === 'enemies') {
      enemySpawns = layer.objects
        .map((object) => {
          if (object.visible === false || !object.gid) {
            return null;
          }

          return {
            x: object.x,
            y: object.y - object.height,
            width: object.width,
            height: object.height,
            gid: object.gid,
            tileId: getLocalTileId(
              object.gid,
              mapData.tilesets
            ),
          };
        })
        .filter(Boolean);
    }

    if (layerName === 'collectibles') {
      collectibleSpawns = layer.objects
        .map((object) => {
          if (object.visible === false || !object.gid) {
            return null;
          }

          const tileId = getLocalTileId(
            object.gid,
            mapData.tilesets
          );

          const spawn = {
            x: object.x,
            y: object.y - object.height,
            width: object.width || tileWidth,
            height: object.height || tileHeight,
            gid: object.gid,
            tileId,
          };

          // Local tile ID 34 is the Dark Mage trigger.
          // Keep it separate from ordinary collectible creation.
          if (tileId === 34) {
            bossSpawn = spawn;
          }

          return spawn;
        })
        .filter(Boolean);
    }

    if (layerName === 'comments') {
      commentSpawns = layer.objects
        .map((object) => {
          if (object.visible === false || !object.gid) {
            return null;
          }

          const localTileId = getLocalTileId(
            object.gid,
            mapData.tilesets
          );

          const text = commentTextByTileId[localTileId];

          if (!text) return null;

          return {
            x: object.x + object.width / 2,
            y: object.y - object.height,
            text,
          };
        })
        .filter(Boolean);
    }
  }

  const tilesetDef = mapData.tilesets[0];

  const tileset = {
    firstGid: tilesetDef.firstgid,
    columns: tilesetDef.columns,
    tileWidth: tilesetDef.tilewidth,
    tileHeight: tilesetDef.tileheight,
  };

  return {
    width,
    height,
    tileWidth,
    tileHeight,
    levelNumber,

    background: layersByName.background || null,
    terrain: layersByName.terrain,
    overlay: layersByName.overlay || null,
    blockers: layersByName.blockers || null,

    // Level 3 boss encounter data.
    bossBlocks: layersByName.boss_blocks || null,
    bossSpawn,

    enemySpawns,
    collectibleSpawns,
    commentSpawns,

    tileset,
  };
}

function getLocalTileId(gid, tilesets) {
  const cleanGid = gid & 0x1fffffff;

  const tileset = [...tilesets]
    .reverse()
    .find((entry) => (
      cleanGid >= entry.firstgid &&
      cleanGid < entry.firstgid + entry.tilecount
    ));

  if (!tileset) return null;

  return cleanGid - tileset.firstgid;
}

function toGrid(flatData, width, height) {
  const grid = [];

  for (let row = 0; row < height; row++) {
    grid.push(
      flatData.slice(row * width, (row + 1) * width)
    );
  }

  return grid;
}
