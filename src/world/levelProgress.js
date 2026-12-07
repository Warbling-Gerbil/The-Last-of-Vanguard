
// levelProgress.js
// Tracks unlocked levels during the current page session.
//
// Progression rules:
// - Level 1 is always unlocked.
// - Completing a level unlocks the next level.
// - The PENGUIN cheat unlocks every level.
// - Progression resets to Level 1 when the page reloads.
// - No localStorage or sessionStorage is used.

const MAX_LEVEL = 3;

let highestUnlockedLevel = 1;

export function getHighestUnlockedLevel() {
  return highestUnlockedLevel;
}

export function unlockNextLevel(completedLevel) {
  const nextLevel = Math.min(
    MAX_LEVEL,
    completedLevel + 1
  );

  highestUnlockedLevel = Math.max(
    highestUnlockedLevel,
    nextLevel
  );

  return highestUnlockedLevel;
}

// Unlocks every available level.
export function unlockAllLevels() {
  highestUnlockedLevel = MAX_LEVEL;
  return highestUnlockedLevel;
}
