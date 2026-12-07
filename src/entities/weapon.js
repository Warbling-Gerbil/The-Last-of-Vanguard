
// weapon.js
// Handles weapon positioning and rendering.
//
// Weapon artwork is independent of the player's collision hitbox.
// Positions are measured in the player's 64x64 logical sprite space.
// The 128x128 weapon image is scaled down to 64x64 when rendered.

const FRAME_SIZE = 64;

// Weapon position for each attack animation frame.
// Coordinates refer to the top-left corner of the weapon canvas.
const WEAPON_POSITIONS = {
  0: { x: 19, y: 9 },  // Attack frame 9
  1: { x: 40, y: 3 },  // Attack frame 10
};

// Draws the weapon during the player's attack animation.
export function drawWeapon(ctx, weaponImage, attackFrame, scale) {
  if (!weaponImage) return;

  const position = WEAPON_POSITIONS[attackFrame];

  if (!position) return;

  ctx.drawImage(
    weaponImage,
    position.x * scale,
    position.y * scale,
    FRAME_SIZE * scale,
    FRAME_SIZE * scale
  );
}
