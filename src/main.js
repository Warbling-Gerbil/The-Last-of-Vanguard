
// main.js
// Entry point for The Last of the Vanguard.
//
// Wires together input, menus, level selection, gameplay, camera,
// timer, enemies, collectibles, world text, boss encounters, combat,
// audio, rendering, story sequences, campaign statistics, and the game loop.
//
// Individual systems and entities contain their own game logic.

import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  PLAYER_HEIGHT,
  TIMER_FONT_NAME,
  TIMER_FONT_PATH,
} from './utils/constants.js';

import { loadImages, loadFont } from './utils/assetLoader.js';
import { InputHandler } from './core/input.js';
import { Camera } from './core/camera.js';
import { LevelTimer } from './core/timer.js';
import { startLoop } from './core/loop.js';
import { AudioManager } from './core/audio.js';

import { TileMap } from './world/tilemap.js';
import { loadLevel } from './world/level.js';
import { moveAndCollide } from './world/collision.js';
import { EnemyManager } from './world/enemyManager.js';
import { CollectibleManager } from './world/collectibleManager.js';
import { WorldTextManager } from './world/worldTextManager.js';
import { BossEncounterManager } from './world/bossEncounterManager.js';

import {
  getHighestUnlockedLevel,
  unlockNextLevel,
  unlockAllLevels,
} from './world/levelProgress.js';

import { Player } from './entities/player.js';

import { drawTimer, drawHUD } from './rendering/hud.js';

import { MainMenu } from './states/menu.js';
import { LevelSelect } from './states/levelSelect.js';
import { OptionsMenu } from './states/options.js';
import { CreditsScreen } from './states/credits.js';
import { HowToPlayScreen } from './states/howToPlay.js';

// Visual world zoom. 1.0 = original size, 1.5 = 50% larger.
const WORLD_ZOOM = 1.5;

// Boss trigger marker tile ID in the Tiled enemy layer.
const BOSS_TRIGGER_TILE_ID = 34;

// Story text settings.
const STORY_CHARACTER_SPEED = 100;

// Secret cheat code.
const CHEAT_CODE = 'PENGUIN';
const CHEAT_NOTIFICATION_DURATION = 3.5;

// Time to wait after the opening story finishes typing
// before the player can click to continue.
const OPENING_STORY_CLICK_DELAY = 0.8;

// Opening story displayed the first time Start is pressed
// after the browser tab has been loaded or reloaded.
const OPENING_STORY =
  "The King's castle has mysteriously fallen a dark force from the Northern Wildlands...\n\n" +
  "Rumors have it spirits have taken the castle. The king's elite soldiers, the Vanguard, have disappeared in the castle's collapse, but one warrior remains.\n\n" +
  "Still in training, young knight Kyle is left alone to retake the castle from the inside and defeat the leading creature holding the king and his men captive...";

// Ending story displayed after completing Level 3.
const ENDING_STORY =
  "Congratulations! The Dark Mage of the North was defeated, and his spell of spirits fell away from the castle. You rescue the king and men from his dungeons, and all returns to the peace as it was before... Only now, you are now Lord Kyle, commander of an army. ;)";

const FUTURE_UPDATES_TEXT =
  '*Future updates will add more levels and enemies, and expand the storyline';

// Formats elapsed seconds as MM:SS.HH.
function formatElapsedTime(seconds) {
  const totalHundredths = Math.floor(
    Math.max(0, seconds) * 100
  );

  const minutes = Math.floor(totalHundredths / 6000);
  const remainingSeconds = Math.floor(
    (totalHundredths % 6000) / 100
  );
  const hundredths = totalHundredths % 100;

  return (
    `${String(minutes).padStart(2, '0')}:` +
    `${String(remainingSeconds).padStart(2, '0')}.` +
    `${String(hundredths).padStart(2, '0')}`
  );
}

// Defeated screen button positions.
const DEFEATED_BUTTONS = [
  {
    label: 'RETRY',
    x: CANVAS_WIDTH / 2 - 120,
    y: 260,
    width: 240,
    height: 48,
    action: 'RETRY',
  },
  {
    label: 'RETURN TO MAIN MENU',
    x: CANVAS_WIDTH / 2 - 120,
    y: 318,
    width: 240,
    height: 48,
    action: 'MENU',
  },
];

// Victory screen buttons.
const VICTORY_BUTTONS = [
  {
    label: 'CONTINUE',
    x: CANVAS_WIDTH / 2 - 120,
    y: 275,
    width: 240,
    height: 48,
    action: 'CONTINUE',
  },
  {
    label: 'LEVEL MAP',
    x: CANVAS_WIDTH / 2 - 120,
    y: 333,
    width: 240,
    height: 48,
    action: 'MAP',
  },
];

// Buttons displayed after completing the final level.
const FINAL_VICTORY_BUTTONS = [
  {
    label: 'LEVEL MAP',
    x: 90,
    y: 380,
    width: 280,
    height: 46,
    action: 'MAP',
  },
  {
    label: 'RETURN TO MAIN MENU',
    x: 430,
    y: 380,
    width: 280,
    height: 46,
    action: 'MENU',
  },
];

// Buttons displayed in the pause menu.
const PAUSE_BUTTONS = [
  {
    label: 'RESUME',
    x: CANVAS_WIDTH / 2 - 130,
    y: 185,
    width: 260,
    height: 38,
    action: 'RESUME',
  },
  {
    label: 'RESTART LEVEL',
    x: CANVAS_WIDTH / 2 - 130,
    y: 231,
    width: 260,
    height: 38,
    action: 'RESTART',
  },
  {
    label: 'OPTIONS',
    x: CANVAS_WIDTH / 2 - 130,
    y: 277,
    width: 260,
    height: 38,
    action: 'OPTIONS',
  },
  {
    label: 'MAIN MENU',
    x: CANVAS_WIDTH / 2 - 130,
    y: 323,
    width: 260,
    height: 38,
    action: 'MENU',
  },
];

// Buttons displayed when confirming a return to the main menu.
const QUIT_CONFIRM_BUTTONS = [
  {
    label: 'CANCEL',
    x: CANVAS_WIDTH / 2 - 130,
    y: 270,
    width: 120,
    height: 42,
    action: 'CANCEL',
  },
  {
    label: 'QUIT TO MENU',
    x: CANVAS_WIDTH / 2 + 10,
    y: 270,
    width: 160,
    height: 42,
    action: 'CONFIRM',
  },
];

async function init() {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  ctx.imageSmoothingEnabled = false;

  let currentState = 'menu';

  const input = new InputHandler({
    // P is reserved for the PENGUIN cheat code on the main menu
    // and level-selection screen. It must not register as pause.
    shouldIgnoreKey: (event) => (
      (
        currentState === 'menu' ||
        currentState === 'levelSelect'
      ) &&
      event.code === 'KeyP'
    ),
  });

  await loadFont(TIMER_FONT_NAME, TIMER_FONT_PATH);

  const menu = new MainMenu();
  const levelSelect = new LevelSelect();

  // Central audio manager. OptionsMenu uses this same instance
  // so changes to the sound settings affect actual playback.
  const audio = new AudioManager();
  const options = new OptionsMenu(audio);
  const credits = new CreditsScreen();
  const howToPlay = new HowToPlayScreen();

  // -----------------------------------------------------------
  // CAMPAIGN STATISTICS
  // -----------------------------------------------------------

  // Statistics persist while progressing between levels.
  //
  // Each completed level stores its own successful completion
  // time and coin total. Replaying a level replaces that result.
  //
  // Deaths accumulate across the entire campaign.
  const campaignStats = {
    levelTimes: {},
    levelCoins: {},
    deaths: 0,
  };

  function resetCampaignStats() {
    campaignStats.levelTimes = {};
    campaignStats.levelCoins = {};
    campaignStats.deaths = 0;
  }

  function getCampaignTotalTime() {
    return Object.values(campaignStats.levelTimes)
      .reduce((total, time) => total + time, 0);
  }

  function getCampaignTotalCoins() {
    return Object.values(campaignStats.levelCoins)
      .reduce((total, coins) => total + coins, 0);
  }

  // -----------------------------------------------------------
  // CHEAT CODE STATE
  // -----------------------------------------------------------

  // The cheat remains active until the browser tab is reloaded.
  let cheatEnabled = false;
  let cheatCodeBuffer = '';
  let cheatNotificationTimer = 0;

  // -----------------------------------------------------------
  // STORY STATE
  // -----------------------------------------------------------

  // This variable resets naturally whenever the tab is reloaded.
  // It prevents the opening story from appearing more than once
  // during the current page session.
  let openingStoryHasPlayed = false;

  let openingCharactersShown = 0;
  let endingCharactersShown = 0;

  let openingStoryClick = false;
  let storyCharacterAccumulator = 0;

  // Counts down after the opening story finishes typing.
  let openingStoryClickDelayRemaining = 0;

  // Remembers which screen opened the Options menu.
  let optionsReturnState = 'menu';

  // Tracks clicks in the pause and confirmation menus.
  let pauseMouseClicked = false;

  // Tracks clicks on the level-selection screen.
  let levelSelectMouseClicked = false;

  // Tracks clicks on the defeated and victory screens.
  let defeatedMouseClicked = false;

  // Currently selected level.
  let currentLevelNumber = 1;

  function handleMenuAudio() {
    if (
      currentState === 'menu' ||
      currentState === 'credits' ||
      currentState === 'howToPlay' ||
      (
        currentState === 'options' &&
        optionsReturnState === 'menu'
      )
    ) {
      audio.playTrack('menu');
    }
  }

  // Start menu music after the first keyboard interaction.
  window.addEventListener('keydown', handleMenuAudio);

  // -----------------------------------------------------------
  // SECRET CHEAT CODE INPUT
  // -----------------------------------------------------------

  // Type PENGUIN on either the main menu or level-selection screen:
  // - Enable infinite lives.
  // - Unlock every level immediately.
  // - Display a temporary activation notification.
  //
  // The code must be typed as consecutive letter keys.
  // It is only accepted on the main menu and level-selection screen.
  window.addEventListener('keydown', (event) => {
    const validScreen =
      currentState === 'menu' ||
      currentState === 'levelSelect';

    if (!validScreen) {
      cheatCodeBuffer = '';
      return;
    }

    if (event.repeat) return;

    // Only accept ordinary letter keys.
    if (!/^Key[A-Z]$/.test(event.code)) {
      cheatCodeBuffer = '';
      return;
    }

    cheatCodeBuffer += event.code.slice(3);

    // Keep only the most recent characters needed for the code.
    cheatCodeBuffer = cheatCodeBuffer.slice(
      -CHEAT_CODE.length
    );

    if (
      cheatCodeBuffer === CHEAT_CODE &&
      !cheatEnabled
    ) {
      cheatEnabled = true;
      cheatCodeBuffer = '';

      // Unlock every level immediately.
      unlockAllLevels();

      // Show the activation notification.
      cheatNotificationTimer = CHEAT_NOTIFICATION_DURATION;
    }
  });

  // Mouse position and click handling.
  let mouseX = 0;
  let mouseY = 0;

  window.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();

    mouseX =
      (event.clientX - rect.left) *
      (CANVAS_WIDTH / rect.width);

    mouseY =
      (event.clientY - rect.top) *
      (CANVAS_HEIGHT / rect.height);
  });

  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;

    // Start or resume menu music from mouse interaction.
    handleMenuAudio();

    if (currentState === 'intro') {
      // Ignore clicks until the story has completely finished
      // typing and the additional delay has elapsed.
      if (
        openingCharactersShown >= OPENING_STORY.length &&
        openingStoryClickDelayRemaining <= 0
      ) {
        openingStoryClick = true;
      }

      event.preventDefault();
      return;
    }

    if (currentState === 'game') {
      input.triggerJustPressed('attack');
      event.preventDefault();
      return;
    }

    if (
      currentState === 'paused' ||
      currentState === 'quitConfirm'
    ) {
      pauseMouseClicked = true;
      event.preventDefault();
      return;
    }

    if (currentState === 'levelSelect') {
      levelSelectMouseClicked = true;
      event.preventDefault();
      return;
    }

    if (
      currentState === 'defeated' ||
      currentState === 'won'
    ) {
      defeatedMouseClicked = true;
      event.preventDefault();
    }
  });

  let images;
  let levelData;
  let tilemap;
  let player;
  let enemyManager;
  let collectibleManager;
  let worldTextManager;
  let bossEncounterManager;
  let camera;
  let timer;

  // Loads the selected level and creates its gameplay systems.
  // Images are loaded only once and reused between levels.
  async function startGame(levelNumber = 1) {
    currentLevelNumber = levelNumber;

    if (!images) {
      images = await loadImages({
        kyle: 'assets/sprites/Kyle_Asset_Set.png',
        basicBlade: 'assets/sprites/basicBlade.png',
        tileset: 'assets/tiles/outpost.png',
        darkKnight: 'assets/sprites/Dark_Knight_Asset_Set.png',
        coin: 'assets/sprites/Coin.png',
        heart: 'assets/sprites/heart.png',
        darkenedHeart: 'assets/sprites/darkenedHeart.png',
        skeleton: 'assets/sprites/Skeleton_Asset_Set.png',
        darkMage: 'assets/sprites/dark_mage_asset_set.png',
        fireball: 'assets/sprites/fireball.png',
      });
    }

    // Load the requested Tiled map.
    levelData = await loadLevel(
      `levels/level${levelNumber}.json`
    );

    tilemap = new TileMap(levelData, images.tileset);

    // Find the Dark Mage marker.
    //
    // The intended marker is in the enemies layer. The fallbacks
    // also support maps loaded by an older version of level.js.
    const bossSpawn =
      levelData.bossSpawn ||
      levelData.enemySpawns.find(
        (spawn) => spawn.tileId === BOSS_TRIGGER_TILE_ID
      ) ||
      levelData.collectibleSpawns.find(
        (spawn) => spawn.tileId === BOSS_TRIGGER_TILE_ID
      ) ||
      null;

    // Remove the boss marker from ordinary enemy and coin spawning.
    const ordinaryEnemySpawns =
      levelData.enemySpawns.filter(
        (spawn) => spawn.tileId !== BOSS_TRIGGER_TILE_ID
      );

    const ordinaryCollectibleSpawns =
      levelData.collectibleSpawns.filter(
        (spawn) => spawn.tileId !== BOSS_TRIGGER_TILE_ID
      );

    // Create the boss manager only for a level containing its trigger.
    // The Mage and fireball sprite sheets are passed separately.
    bossEncounterManager = bossSpawn
      ? new BossEncounterManager(
          {
            ...levelData,
            bossSpawn,
          },
          images.darkMage,
          images.fireball,
          audio
        )
      : null;

    // Create the player at the starting position.
    // All levels currently use the same starting coordinates.
    const spawnX = 64;
    const spawnY = 19 * tilemap.tileHeight - PLAYER_HEIGHT;

    player = new Player(spawnX, spawnY, audio);

    // Apply the PENGUIN cheat to every newly created player.
    if (cheatEnabled) {
      player.infiniteLives = true;
      player.lives = Infinity;
    }

    // Create enemies from the Tiled enemy spawn objects.
    enemyManager = new EnemyManager(
      ordinaryEnemySpawns,
      images,
      audio
    );

    // Create collectibles from the Tiled Collectibles object layer.
    collectibleManager = new CollectibleManager(
      ordinaryCollectibleSpawns,
      images.coin,
      audio
    );

    // Create instructional text and the level title.
    worldTextManager = new WorldTextManager(
      levelData.commentSpawns,
      levelData.levelNumber
    );

    camera = new Camera(
      CANVAS_WIDTH,
      CANVAS_HEIGHT,
      WORLD_ZOOM
    );

    timer = new LevelTimer();

    defeatedMouseClicked = false;
    pauseMouseClicked = false;
    levelSelectMouseClicked = false;

    menu.clearInput();
    credits.clearInput();
    options.clearInput();
    howToPlay.clearInput();
    input.clearInput();

    // Play the music belonging to the selected level.
    audio.playTrack(`level${currentLevelNumber}`);

    currentState = 'game';
  }

  // Shared reset behavior for retrying and restarting.
  function resetLevelState({ restartCoins = false } = {}) {
    // Restore the player to the original starting position and health.
    // Lives are intentionally preserved by Player.respawn().
    player.respawn();

    // Reapply infinite lives in case the player was recreated
    // or the cheat was activated before this level began.
    if (cheatEnabled) {
      player.infiniteLives = true;
      player.lives = Infinity;
    }

    // Reset the boss encounter and remove any remaining cage tiles.
    bossEncounterManager?.reset(player, tilemap);

    // Show the level title again after retrying or restarting.
    worldTextManager.showLevelTitle(levelData.levelNumber);

    // Recreate every enemy from its original Tiled spawn marker.
    enemyManager.reset();

    if (restartCoins) {
      // Restarting restores every coin and removes only the coins
      // collected during the current life from the total.
      collectibleManager.restartLevel();
    } else {
      // A retry after death preserves all collected coins.
      // Collections from the previous life become carried progress.
      collectibleManager.beginNewLife();
    }

    // Reset the level timer.
    // Only the final successful attempt will be recorded.
    timer.reset();

    defeatedMouseClicked = false;
    pauseMouseClicked = false;

    menu.clearInput();
    credits.clearInput();
    howToPlay.clearInput();
    input.clearInput();

    // Resume the music belonging to the current level.
    audio.playTrack(`level${currentLevelNumber}`);
    currentState = 'game';

    // Reposition the camera around the player immediately.
    camera.follow(
      player,
      tilemap.widthPx,
      tilemap.heightPx
    );
  }

  function respawnPlayer() {
    // Retry after defeat:
    // - Restore the player and enemies.
    // - Restore every coin while preserving the total count.
    // - Reset the timer and camera.
    // - Reset the boss encounter.
    // - Return to active gameplay.
    resetLevelState();
  }

  function restartLevel() {
    // Pause-menu restart: restore all coins and remove only
    // the coins collected during the current life from the total.
    resetLevelState({
      restartCoins: true,
    });
  }

  function getButtonAtMouse(buttons) {
    return buttons.find((button) => (
      mouseX >= button.x &&
      mouseX <= button.x + button.width &&
      mouseY >= button.y &&
      mouseY <= button.y + button.height
    ));
  }

  // Only show Retry while the player has lives remaining.
  // Infinite lives are represented by Infinity.
  function getAvailableDefeatedButtons() {
    if (player && player.lives <= 0) {
      return DEFEATED_BUTTONS.filter(
        (button) => button.action !== 'RETRY'
      );
    }

    return DEFEATED_BUTTONS;
  }

  function getDefeatedButtonAtMouse() {
    return getButtonAtMouse(
      getAvailableDefeatedButtons()
    );
  }

  // Advances a typewriter sequence using elapsed game-loop time.
  // Plays one click sound for every newly revealed non-whitespace character.
  function updateStoryText(dt, story, currentCharacters) {
    if (currentCharacters >= story.length) {
      return story.length;
    }

    storyCharacterAccumulator += dt * STORY_CHARACTER_SPEED;

    const charactersToReveal = Math.floor(
      storyCharacterAccumulator
    );

    if (charactersToReveal > 0) {
      storyCharacterAccumulator -= charactersToReveal;

      const nextCharacters = Math.min(
        story.length,
        currentCharacters + charactersToReveal
      );

      // Play a separate click for every newly revealed character.
      // Spaces and line breaks do not produce typing sounds.
      for (
        let i = currentCharacters;
        i < nextCharacters;
        i++
      ) {
        if (!/\s/.test(story[i])) {
          audio.playSfx('assets/audio/click.wav');
        }
      }

      return nextCharacters;
    }

    return currentCharacters;
  }

  async function update(dt) {
    // ---------------------------------------------------------
    // GLOBAL TIMERS
    // ---------------------------------------------------------

    // Keep the cheat notification visible for its configured duration.
    if (cheatNotificationTimer > 0) {
      cheatNotificationTimer = Math.max(
        0,
        cheatNotificationTimer - dt
      );
    }

    // ---------------------------------------------------------
    // MAIN MENU
    // ---------------------------------------------------------

    if (currentState === 'menu') {
      const selection = menu.update();

      if (selection === 'START GAME') {
        // Starting a new campaign resets its statistics.
        // This happens here rather than inside startGame(), so
        // returning to the Level Map and selecting a level does
        // not accidentally erase the existing campaign results.
        resetCampaignStats();

        levelSelectMouseClicked = false;

        if (!openingStoryHasPlayed) {
          openingStoryHasPlayed = true;
          openingCharactersShown = 0;
          storyCharacterAccumulator = 0;
          openingStoryClick = false;
          openingStoryClickDelayRemaining = 0;
          currentState = 'intro';
        } else {
          currentState = 'levelSelect';
        }
      } else if (selection === 'OPTIONS') {
        optionsReturnState = 'menu';
        options.setTransparentBackground(false);
        options.clearInput();
        currentState = 'options';
      } else if (selection === 'HOW TO PLAY') {
        howToPlay.clearInput();
        currentState = 'howToPlay';
      } else if (selection === 'CREDITS') {
        credits.clearInput();
        currentState = 'credits';
      }

      return;
    }

    // ---------------------------------------------------------
    // OPENING STORY
    // ---------------------------------------------------------

    if (currentState === 'intro') {
      openingCharactersShown = updateStoryText(
        dt,
        OPENING_STORY,
        openingCharactersShown
      );

      // Begin the extra click delay only after the final character
      // of the opening story has appeared.
      if (openingCharactersShown >= OPENING_STORY.length) {
        openingStoryClickDelayRemaining = Math.max(
          0,
          openingStoryClickDelayRemaining - dt
        );
      }

      if (
        openingCharactersShown >= OPENING_STORY.length &&
        openingStoryClick &&
        openingStoryClickDelayRemaining <= 0
      ) {
        openingStoryClick = false;
        storyCharacterAccumulator = 0;

        currentState = 'levelSelect';
        levelSelectMouseClicked = false;
      }

      return;
    }

    // ---------------------------------------------------------
    // LEVEL SELECT
    // ---------------------------------------------------------

    if (currentState === 'levelSelect') {
      const selection = levelSelect.update(
        mouseX,
        mouseY,
        levelSelectMouseClicked,
        getHighestUnlockedLevel()
      );

      levelSelectMouseClicked = false;

      if (selection === 'MENU') {
        currentState = 'menu';

        audio.playTrack('menu');

        // Prevent the selection click from activating a menu option.
        menu.clearInput();
      } else if (typeof selection === 'number') {
        await startGame(selection);
      }

      return;
    }

    // ---------------------------------------------------------
    // OPTIONS
    // ---------------------------------------------------------

    if (currentState === 'options') {
      const selection = options.update();

      if (selection === 'BACK') {
        currentState = optionsReturnState;

        if (currentState === 'menu') {
          menu.clearInput();
        }

        pauseMouseClicked = false;
      }

      return;
    }

    // ---------------------------------------------------------
    // HOW TO PLAY
    // ---------------------------------------------------------

    if (currentState === 'howToPlay') {
      const selection = howToPlay.update();

      if (selection === 'BACK') {
        currentState = 'menu';

        // Prevent the Back click from activating a menu option.
        menu.clearInput();
      }

      return;
    }

    // ---------------------------------------------------------
    // CREDITS
    // ---------------------------------------------------------

    if (currentState === 'credits') {
      const selection = credits.update();

      if (selection === 'BACK') {
        currentState = 'menu';

        // Prevent the Back click from activating a menu option.
        menu.clearInput();
      }

      return;
    }

    // ---------------------------------------------------------
    // DEFEATED AND VICTORY SCREENS
    // ---------------------------------------------------------

    if (
      currentState === 'defeated' ||
      currentState === 'won'
    ) {
      // Reveal the Level 3 ending story while its screen is displayed.
      if (
        currentState === 'won' &&
        currentLevelNumber === 3
      ) {
        endingCharactersShown = updateStoryText(
          dt,
          ENDING_STORY,
          endingCharactersShown
        );
      }

      if (!defeatedMouseClicked) {
        return;
      }

      defeatedMouseClicked = false;

      // Defeated screen.
      if (currentState === 'defeated') {
        const selectedButton = getDefeatedButtonAtMouse();

        if (!selectedButton) return;

        if (selectedButton.action === 'RETRY') {
          respawnPlayer();
        } else if (selectedButton.action === 'MENU') {
          currentState = 'menu';

          audio.playTrack('menu');

          // Prevent the click used to leave this screen from
          // activating a main-menu button on the next update.
          menu.clearInput();
        }

        return;
      }

      // Victory screen.
      const victoryButtons = currentLevelNumber === 3
        ? FINAL_VICTORY_BUTTONS
        : VICTORY_BUTTONS;

      const selectedButton = getButtonAtMouse(
        victoryButtons
      );

      if (!selectedButton) return;

      // Do not allow the Level Map or Main Menu buttons to be
      // activated until the Level 3 ending text has finished.
      if (
        currentLevelNumber === 3 &&
        endingCharactersShown < ENDING_STORY.length
      ) {
        return;
      }

      if (selectedButton.action === 'CONTINUE') {
        await startGame(currentLevelNumber + 1);
      } else if (selectedButton.action === 'MAP') {
        currentState = 'levelSelect';
        levelSelectMouseClicked = false;
      } else if (selectedButton.action === 'MENU') {
        currentState = 'menu';

        audio.playTrack('menu');

        // Prevent the victory-screen click from selecting a menu option.
        menu.clearInput();
      }

      return;
    }

    // ---------------------------------------------------------
    // PAUSE AND GAMEPLAY INPUT
    // ---------------------------------------------------------

    if (
      currentState === 'game' ||
      currentState === 'paused'
    ) {
      if (input.consumeJustPressed('pause')) {
        const wasPaused = currentState === 'paused';

        currentState = wasPaused ? 'game' : 'paused';

        if (currentState === 'paused') {
          // Freeze currently playing sound effects.
          // Background music continues uninterrupted.
          audio.pauseSfx();
        } else {
          // Resume sound effects that were playing before the pause.
          audio.resumeSfx();
        }

        pauseMouseClicked = false;
      }

      if (currentState === 'paused') {
        if (pauseMouseClicked) {
          pauseMouseClicked = false;

          const selectedButton = getButtonAtMouse(
            PAUSE_BUTTONS
          );

          if (selectedButton) {
            if (selectedButton.action === 'RESUME') {
              currentState = 'game';
              audio.resumeSfx();
            } else if (selectedButton.action === 'RESTART') {
              // Restart the level from its original starting state.
              audio.resumeSfx();
              restartLevel();
            } else if (selectedButton.action === 'OPTIONS') {
              optionsReturnState = 'paused';
              options.setTransparentBackground(true);
              options.clearInput();
              currentState = 'options';
            } else if (selectedButton.action === 'MENU') {
              currentState = 'quitConfirm';
            }
          }
        }

        // Freeze all gameplay systems while paused.
        return;
      }
    }

    // ---------------------------------------------------------
    // QUIT CONFIRMATION
    // ---------------------------------------------------------

    if (currentState === 'quitConfirm') {
      if (pauseMouseClicked) {
        pauseMouseClicked = false;

        const selectedButton = getButtonAtMouse(
          QUIT_CONFIRM_BUTTONS
        );

        if (selectedButton?.action === 'CANCEL') {
          currentState = 'paused';
        } else if (selectedButton?.action === 'CONFIRM') {
          currentState = 'menu';

          // Switch back to menu music.
          audio.playTrack('menu');

          // Prevent the confirmation click from selecting
          // a main-menu option.
          menu.clearInput();
          pauseMouseClicked = false;
        }
      }

      return;
    }

    if (currentState !== 'game') return;

    // ---------------------------------------------------------
    // GAMEPLAY UPDATE
    // ---------------------------------------------------------

    // Update the floating instructional text.
    worldTextManager.update(dt);

    const wasAlive = player.state === 'alive';

    // Update player input, movement, and animation.
    player.update(dt, input);

    // The player only collides with terrain while alive.
    // During the death animation, he falls through the ground.
    if (player.state === 'alive') {
      moveAndCollide(player, dt, tilemap);

      // Invisible wall at the left edge of the map.
      // The player's hitbox cannot cross x = 0.
      if (player.x < 0) {
        player.x = 0;
        player.vx = 0;
      }

      // Check whether the player has completely passed the
      // level's right boundary. Level 3 requires the boss to
      // be defeated before the exit can complete the level.
      const bossAllowsExit =
        currentLevelNumber !== 3 ||
        !bossEncounterManager ||
        bossEncounterManager.isDefeated;

      if (
        player.x >= tilemap.widthPx &&
        bossAllowsExit
      ) {
        // Save the successful completion result for this level.
        // Failed attempts and retries do not contribute to the time.
        //
        // Replaying a level replaces its previous successful result.
        campaignStats.levelTimes[currentLevelNumber] =
          timer.elapsed;

        campaignStats.levelCoins[currentLevelNumber] =
          collectibleManager.coinCount;

        // Completing a level unlocks the next one.
        unlockNextLevel(currentLevelNumber);

        currentState = 'won';
        defeatedMouseClicked = false;

        // Start the Level 3 ending typewriter from its first character.
        if (currentLevelNumber === 3) {
          endingCharactersShown = 0;
          storyCharacterAccumulator = 0;
        }

        menu.clearInput();
        return;
      }

      // Falling off the level is still fatal.
      if (player.checkFallDeath(tilemap)) {
        // Play the player hit sound once when fall death begins.
        audio.playSfx('assets/audio/playerHit.wav');

        player.die();
      }
    }

    // Update the boss encounter before normal enemy combat.
    // This allows the boss trigger to freeze the player immediately.
    // The manager also updates and checks its fireball projectiles.
    bossEncounterManager?.update(
      dt,
      player,
      tilemap,
      camera,
      enemyManager
    );

    // Update coin collection, staggered sounds, and animations.
    collectibleManager.update(dt, player);

    // Update enemies and resolve combat.
    enemyManager.update(dt, tilemap, player);

    // Record a death exactly once when the player enters the dying state.
    // The timer resets so failed attempts do not contribute to the
    // eventual successful completion time.
    if (wasAlive && player.state === 'dying') {
      campaignStats.deaths += 1;
      timer.reset();
    }

    // Keep the camera following the player during gameplay and
    // the death animation. During the boss encounter, the camera
    // is constrained to the arena's horizontal bounds.
    if (
      player.state === 'alive' ||
      player.state === 'dying'
    ) {
      camera.follow(
        player,
        tilemap.widthPx,
        tilemap.heightPx,
        bossEncounterManager?.getCameraBounds() ?? null
      );
    }

    // The death animation has finished. Stop gameplay and show
    // the Defeated screen until the player makes a selection.
    if (player.state === 'defeated') {
      currentState = 'defeated';
      defeatedMouseClicked = false;
      menu.clearInput();
      return;
    }

    if (
      player.state === 'alive' &&
      !player.frozen
    ) {
      timer.update(dt);
    }
  }

  // -----------------------------------------------------------
  // STORY TEXT DRAWING
  // -----------------------------------------------------------

  // Draws a block of text with automatic line wrapping.
  // Newline pairs create paragraph spacing.
  function drawWrappedText(
    text,
    x,
    y,
    maxWidth,
    lineHeight
  ) {
    const paragraphs = text.split('\n\n');

    let currentY = y;

    for (const paragraph of paragraphs) {
      const words = paragraph.split(/\s+/);
      let line = '';

      for (const word of words) {
        const testLine = line
          ? `${line} ${word}`
          : word;

        if (
          line &&
          ctx.measureText(testLine).width > maxWidth
        ) {
          ctx.fillText(line, x, currentY);
          currentY += lineHeight;
          line = word;
        } else {
          line = testLine;
        }
      }

      if (line) {
        ctx.fillText(line, x, currentY);
        currentY += lineHeight;
      }

      currentY += lineHeight * 0.55;
    }

    return currentY;
  }

  // -----------------------------------------------------------
  // CHEAT NOTIFICATION
  // -----------------------------------------------------------

  // Displays a temporary confirmation after PENGUIN is entered.
  function drawCheatNotification() {
    if (cheatNotificationTimer <= 0) return;

    const boxWidth = 390;
    const boxHeight = 54;
    const boxX = (CANVAS_WIDTH - boxWidth) / 2;
    const boxY = 24;

    ctx.save();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
    ctx.fillRect(
      boxX,
      boxY,
      boxWidth,
      boxHeight
    );

    ctx.strokeStyle = '#aaaaaa';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      boxX,
      boxY,
      boxWidth,
      boxHeight
    );

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `22px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#ffffff';

    ctx.fillText(
      'SECRET CODE ACTIVATED!',
      CANVAS_WIDTH / 2,
      boxY + 18
    );

    ctx.font = `14px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#bbbbbb';

    ctx.fillText(
      'ALL LEVELS UNLOCKED  |  INFINITE LIVES',
      CANVAS_WIDTH / 2,
      boxY + 40
    );

    ctx.restore();
  }

  // -----------------------------------------------------------
  // OPENING STORY SCREEN
  // -----------------------------------------------------------

  function drawOpeningStoryScreen() {
    ctx.fillStyle = '#000000';
    ctx.fillRect(
      0,
      0,
      CANVAS_WIDTH,
      CANVAS_HEIGHT
    );

    ctx.save();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    ctx.font = `42px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#ffffff';

    ctx.fillText(
      'THE LAST OF THE VANGUARD',
      CANVAS_WIDTH / 2,
      65
    );

    ctx.font = `19px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#cccccc';

    const visibleText = OPENING_STORY.slice(
      0,
      openingCharactersShown
    );

    drawWrappedText(
      visibleText,
      CANVAS_WIDTH / 2,
      145,
      700,
      25
    );

    // Only display the continuation prompt after the complete
    // story has appeared and the additional delay has elapsed.
    if (
      openingCharactersShown >= OPENING_STORY.length &&
      openingStoryClickDelayRemaining <= 0
    ) {
      ctx.font = `14px "${TIMER_FONT_NAME}"`;
      ctx.fillStyle = '#777777';

      ctx.textBaseline = 'middle';

      ctx.fillText(
        'CLICK TO CONTINUE',
        CANVAS_WIDTH / 2,
        CANVAS_HEIGHT - 35
      );
    }

    ctx.restore();
  }

  // -----------------------------------------------------------
  // DEFEATED SCREEN
  // -----------------------------------------------------------

  function drawDefeatedScreen() {
    // Solid black background.
    ctx.fillStyle = '#000000';
    ctx.fillRect(
      0,
      0,
      CANVAS_WIDTH,
      CANVAS_HEIGHT
    );

    ctx.save();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Main heading.
    ctx.font = `52px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#ffffff';

    ctx.fillText(
      'DEFEATED',
      CANVAS_WIDTH / 2,
      155
    );

    // Supporting text changes when all lives are exhausted.
    ctx.font = `18px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#888888';

    ctx.fillText(
      player.lives <= 0
        ? 'YOU HAVE RUN OUT OF LIVES.'
        : 'YOUR JOURNEY IS NOT OVER.',
      CANVAS_WIDTH / 2,
      205
    );

    // Draw only the buttons the player can currently use.
    ctx.font = `22px "${TIMER_FONT_NAME}"`;

    const availableButtons = getAvailableDefeatedButtons();

    for (const button of availableButtons) {
      const hovered =
        mouseX >= button.x &&
        mouseX <= button.x + button.width &&
        mouseY >= button.y &&
        mouseY <= button.y + button.height;

      ctx.fillStyle = hovered
        ? '#ffffff'
        : '#888888';

      if (hovered) {
        ctx.fillText(
          '>',
          CANVAS_WIDTH / 2 - 105,
          button.y + button.height / 2
        );
      }

      ctx.fillText(
        button.label,
        CANVAS_WIDTH / 2,
        button.y + button.height / 2
      );
    }

    // Footer hint.
    ctx.font = `12px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#555555';

    ctx.fillText(
      'CLICK TO SELECT',
      CANVAS_WIDTH / 2,
      CANVAS_HEIGHT - 35
    );

    ctx.restore();
  }

  // -----------------------------------------------------------
  // PAUSE SCREEN
  // -----------------------------------------------------------

  // Draws the translucent pause tint over the frozen gameplay.
  // This is also used behind Options when opened from the pause menu.
  function drawPauseOverlay() {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(
      0,
      0,
      CANVAS_WIDTH,
      CANVAS_HEIGHT
    );
  }

  function drawPauseScreen() {
    drawPauseOverlay();

    ctx.save();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `56px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#ffffff';

    ctx.fillText(
      'PAUSED',
      CANVAS_WIDTH / 2,
      135
    );

    ctx.font = `22px "${TIMER_FONT_NAME}"`;

    for (const button of PAUSE_BUTTONS) {
      const hovered =
        mouseX >= button.x &&
        mouseX <= button.x + button.width &&
        mouseY >= button.y &&
        mouseY <= button.y + button.height;

      ctx.fillStyle = hovered ? '#ffffff' : '#888888';

      if (hovered) {
        ctx.fillText(
          '>',
          button.x + 18,
          button.y + button.height / 2
        );
      }

      ctx.fillText(
        button.label,
        button.x + button.width / 2,
        button.y + button.height / 2
      );
    }

    ctx.restore();
  }

  // -----------------------------------------------------------
  // QUIT CONFIRMATION
  // -----------------------------------------------------------

  function drawQuitConfirmation() {
    // Keep the frozen game visible behind the confirmation.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.fillRect(
      0,
      0,
      CANVAS_WIDTH,
      CANVAS_HEIGHT
    );

    ctx.save();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `38px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#ffffff';

    ctx.fillText(
      'RETURN TO MAIN MENU?',
      CANVAS_WIDTH / 2,
      175
    );

    ctx.font = `18px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#aaaaaa';

    ctx.fillText(
      'YOUR CURRENT LEVEL PROGRESS WILL BE LOST.',
      CANVAS_WIDTH / 2,
      220
    );

    ctx.font = `20px "${TIMER_FONT_NAME}"`;

    for (const button of QUIT_CONFIRM_BUTTONS) {
      const hovered =
        mouseX >= button.x &&
        mouseX <= button.x + button.width &&
        mouseY >= button.y &&
        mouseY <= button.y + button.height;

      ctx.fillStyle = hovered ? '#ffffff' : '#888888';

      if (hovered) {
        ctx.fillText(
          '>',
          button.x + 12,
          button.y + button.height / 2
        );
      }

      ctx.fillText(
        button.label,
        button.x + button.width / 2,
        button.y + button.height / 2
      );
    }

    ctx.restore();
  }

  // -----------------------------------------------------------
  // VICTORY AND ENDING SCREEN
  // -----------------------------------------------------------

  function drawVictoryScreen() {
    // Solid black background.
    ctx.fillStyle = '#000000';
    ctx.fillRect(
      0,
      0,
      CANVAS_WIDTH,
      CANVAS_HEIGHT
    );

    ctx.save();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const isFinalLevel = currentLevelNumber === 3;

    ctx.font = `56px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#ffffff';

    ctx.fillText(
      isFinalLevel
        ? 'JOURNEY COMPLETE!'
        : 'LEVEL COMPLETE!',
      CANVAS_WIDTH / 2,
      isFinalLevel ? 95 : 135
    );

    if (isFinalLevel) {
      // -------------------------------------------------------
      // ENDING STORY
      // -------------------------------------------------------

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';

      ctx.font = `17px "${TIMER_FONT_NAME}"`;
      ctx.fillStyle = '#cccccc';

      const visibleEnding = ENDING_STORY.slice(
        0,
        endingCharactersShown
      );

      drawWrappedText(
        visibleEnding,
        55,
        145,
        CANVAS_WIDTH - 110,
        22
      );

      // -------------------------------------------------------
      // CAMPAIGN STATISTICS
      // -------------------------------------------------------

      const missingTime = '--:--.--';

      const level1Time =
        campaignStats.levelTimes[1] !== undefined
          ? formatElapsedTime(campaignStats.levelTimes[1])
          : missingTime;

      const level2Time =
        campaignStats.levelTimes[2] !== undefined
          ? formatElapsedTime(campaignStats.levelTimes[2])
          : missingTime;

      const level3Time =
        campaignStats.levelTimes[3] !== undefined
          ? formatElapsedTime(campaignStats.levelTimes[3])
          : missingTime;

      const statistics = [
        `TOTAL COINS: ${getCampaignTotalCoins()}`,
        `LEVEL TIMES:  L1 ${level1Time}   L2 ${level2Time}   L3 ${level3Time}`,
        `TOTAL TIME: ${formatElapsedTime(getCampaignTotalTime())}`,
        `DEATHS: ${campaignStats.deaths}`,
      ];

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = `17px "${TIMER_FONT_NAME}"`;
      ctx.fillStyle = '#aaaaaa';

      statistics.forEach((statistic, index) => {
        ctx.fillText(
          statistic,
          CANVAS_WIDTH / 2,
          275 + index * 23
        );
      });

      // -------------------------------------------------------
      // FINAL VICTORY BUTTONS
      // -------------------------------------------------------

      if (endingCharactersShown >= ENDING_STORY.length) {
        ctx.font = `20px "${TIMER_FONT_NAME}"`;

        for (const button of FINAL_VICTORY_BUTTONS) {
          const hovered =
            mouseX >= button.x &&
            mouseX <= button.x + button.width &&
            mouseY >= button.y &&
            mouseY <= button.y + button.height;

          ctx.fillStyle = hovered
            ? '#ffffff'
            : '#888888';

          if (hovered) {
            ctx.fillText(
              '>',
              button.x + 16,
              button.y + button.height / 2
            );
          }

          ctx.fillText(
            button.label,
            button.x + button.width / 2,
            button.y + button.height / 2
          );
        }
      }

      // Future updates note, always visible at the bottom.
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = `12px "${TIMER_FONT_NAME}"`;
      ctx.fillStyle = '#777777';

      ctx.fillText(
        FUTURE_UPDATES_TEXT,
        CANVAS_WIDTH / 2,
        CANVAS_HEIGHT - 15
      );
    } else {
      // Ordinary level completion screen.
      ctx.font = `18px "${TIMER_FONT_NAME}"`;
      ctx.fillStyle = '#888888';

      ctx.fillText(
        `LEVEL ${currentLevelNumber} CLEARED.`,
        CANVAS_WIDTH / 2,
        190
      );

      ctx.font = `22px "${TIMER_FONT_NAME}"`;

      for (const button of VICTORY_BUTTONS) {
        const hovered =
          mouseX >= button.x &&
          mouseX <= button.x + button.width &&
          mouseY >= button.y &&
          mouseY <= button.y + button.height;

        ctx.fillStyle = hovered
          ? '#ffffff'
          : '#888888';

        if (hovered) {
          ctx.fillText(
            '>',
            button.x + 25,
            button.y + button.height / 2
          );
        }

        ctx.fillText(
          button.label,
          button.x + button.width / 2,
          button.y + button.height / 2
        );
      }

      ctx.font = `12px "${TIMER_FONT_NAME}"`;
      ctx.fillStyle = '#555555';

      ctx.fillText(
        'CLICK TO SELECT',
        CANVAS_WIDTH / 2,
        CANVAS_HEIGHT - 35
      );
    }

    ctx.restore();
  }

  // -----------------------------------------------------------
  // GAMEPLAY RENDERING
  // -----------------------------------------------------------

  // Draws the complete frozen gameplay scene, without a menu overlay.
  // This is reused by the pause screen, confirmation prompt, and
  // transparent Options screen.
  function drawGameplayScene() {
    // The secret passage should only become transparent when
    // the living player is actually inside it.
    const playerIsDead =
      player.state === 'dying' ||
      player.state === 'defeated';

    const playerInsideOverlay =
      !playerIsDead &&
      tilemap.isPlayerInOverlay(player, 0.5);

    // STEP 1: Draw the background.
    tilemap.drawBackground(ctx, camera);

    // STEP 2: Draw all normal terrain.
    tilemap.drawTerrain(ctx, camera);

    // STEP 3: Draw the currently activated boss-block rows.
    // These tiles are both visible and solid while activated.
    tilemap.drawBossBlocks(ctx, camera);

    // STEP 4: Draw uncollected coins and collection animations.
    collectibleManager.draw(ctx, camera);

    // STEP 5: Draw instructional text BEFORE all characters.
    worldTextManager.draw(ctx, camera);

    // STEP 6: Draw the Overlay behind the player only when
    // the living player is inside the passage.
    if (playerInsideOverlay) {
      tilemap.drawOverlay(ctx, camera, 0.35);
    }

    // STEP 7: Draw enemies over the instructional text.
    enemyManager.draw(ctx, camera);

    // STEP 8: Draw the Dark Mage, its projectiles, and health bar.
    bossEncounterManager?.draw(ctx, camera);

    // STEP 9: Draw the player over the instructional text.
    player.draw(ctx, camera, images);

    // STEP 10: Draw the Overlay in front when the player is
    // outside the passage, dying, or defeated.
    if (!playerInsideOverlay) {
      tilemap.drawOverlay(ctx, camera, 1);
    }

    // STEP 11: Draw the HUD.
    drawHUD(
      ctx,
      player,
      collectibleManager.coinCount,
      images.coin,
      images.heart,
      images.darkenedHeart
    );

    drawTimer(ctx, CANVAS_WIDTH, timer.toString());
  }

  // -----------------------------------------------------------
  // MAIN RENDER FUNCTION
  // -----------------------------------------------------------

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (currentState === 'menu') {
      menu.draw(ctx);
      drawCheatNotification();
      return;
    }

    if (currentState === 'intro') {
      drawOpeningStoryScreen();
      return;
    }

    if (currentState === 'levelSelect') {
      levelSelect.draw(
        ctx,
        getHighestUnlockedLevel(),
        mouseX,
        mouseY
      );

      drawCheatNotification();
      return;
    }

    if (currentState === 'options') {
      // When Options was opened from pause, draw the frozen game
      // and its translucent pause tint before drawing the Options UI.
      if (optionsReturnState === 'paused') {
        drawGameplayScene();
        drawPauseOverlay();
      }

      options.draw(ctx);
      return;
    }

    if (currentState === 'howToPlay') {
      howToPlay.draw(ctx);
      return;
    }

    if (currentState === 'credits') {
      credits.draw(ctx);
      return;
    }

    if (currentState === 'defeated') {
      drawDefeatedScreen();
      return;
    }

    if (currentState === 'won') {
      drawVictoryScreen();
      return;
    }

    // Render the game whenever it is active, paused, or awaiting
    // confirmation to return to the main menu.
    if (
      currentState !== 'game' &&
      currentState !== 'paused' &&
      currentState !== 'quitConfirm'
    ) {
      return;
    }

    drawGameplayScene();

    if (currentState === 'paused') {
      drawPauseScreen();
    } else if (currentState === 'quitConfirm') {
      drawQuitConfirmation();
    }
  }

  startLoop(update, render);
}

init();
