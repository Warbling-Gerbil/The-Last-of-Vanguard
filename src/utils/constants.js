// constants.js
// Central home for tunable numbers. Nothing else in the codebase should
// hardcode these values directly -- import them from here instead, so we
// only ever have one place to tweak feel/balance.

// --- Screen / canvas ---
export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 480;

// --- Tile grid ---
export const TILE_SIZE = 32;

// --- Player dimensions ---
// This is the HITBOX size only. The rendered sprite/animation is allowed
// to visually extend beyond this (e.g. an arm swing overlapping a wall) --
// collision code should only ever reference these values, never the art.
export const PLAYER_WIDTH = 24;
export const PLAYER_HEIGHT = 88;

// Visual sprite height, independent of the collision hitbox.
export const PLAYER_SPRITE_HEIGHT = 92;

// --- Movement feel ---
export const MOVE_SPEED = 220;       // pixels per second, horizontal
export const GRAVITY = 1800;         // pixels per second^2
export const JUMP_VELOCITY = -560;   // initial upward velocity on jump
export const MAX_FALL_SPEED = 900;   // terminal velocity cap

// At these values, jump apex height ~= 87px (~2.7 tiles).
// This keeps the jump relatively low and grounded rather than giving the
// player a floaty "moon jump" feel. The double jump provides additional
// vertical reach when needed.

// How long after walking off a ledge the player can still jump, as if
// still grounded. Deliberately short/subtle -- this should feel forgiving
// without the player consciously noticing it exists.
export const COYOTE_TIME = 0.1; // seconds

// Total jumps available before landing resets the count (2 = one ground
// jump + one extra mid-air jump, i.e. a double jump). Both jumps use the
// same JUMP_VELOCITY -- no separate/weaker air-jump height for now.
export const MAX_JUMPS = 1;

// --- Death / respawn ---
export const STARTING_LIVES = 3;

// How far below the map's bottom edge the player's hitbox TOP must fall
// before death triggers. This is intentionally not 0 -- a small buffer
// means death fires once the player has essentially fully dropped through
// (not merely touching/dipping into the pit), while still leaving a little
// slack for a future sprite overlay that may render a few pixels above the
// hitbox itself.
export const FALL_DEATH_MARGIN = 16;

// Short pause after death before the player respawns -- placeholder until
// we build a real death animation/restart menu.
export const RESPAWN_DELAY = 0.6; // seconds

// --- HUD / timer ---
export const TIMER_FONT_NAME = 'Silver';
export const TIMER_FONT_PATH = 'assets/fonts/Silver.ttf';

// Silver is a small native pixel font -- rendered at this size on an
// offscreen canvas, then scaled up with image smoothing disabled, so it
// stays crisp instead of blurring the way fillText's built-in
// anti-aliasing would at larger sizes.
export const TIMER_NATIVE_FONT_SIZE = 16; // px
export const TIMER_SCALE = 2;             // integer scale drawn to screen
export const TIMER_MARGIN = 12;           // px from the canvas edge
export const TIMER_COLOR = '#ffffff';