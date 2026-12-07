
// camera.js
// Smooth-scrolling camera with optional horizontal arena boundaries.
// Camera dimensions are world dimensions; zoom affects rendering only.

export class Camera {
  constructor(viewWidth, viewHeight, zoom = 1) {
    this.zoom = zoom;
    this.width = viewWidth / zoom;
    this.height = viewHeight / zoom;

    this.x = 0;
    this.y = 0;
  }

  follow(target, mapWidthPx, mapHeightPx, horizontalBounds = null) {
    this.x = (target.x + target.width / 2) - this.width / 2;

    let minX = 0;
    let maxX = Math.max(0, mapWidthPx - this.width);

    if (horizontalBounds) {
      minX = Math.max(0, horizontalBounds.left);
      maxX = Math.min(
        mapWidthPx - this.width,
        horizontalBounds.right - this.width
      );

      // If the arena is narrower than the viewport, center the
      // camera on the arena rather than allowing it outside.
      if (maxX < minX) {
        minX = (horizontalBounds.left + horizontalBounds.right) / 2
          - this.width / 2;
        maxX = minX;
      }
    }

    this.x = Math.max(minX, Math.min(this.x, maxX));

    this.y = (target.y + target.height / 2) - this.height / 2;
    this.y = Math.max(
      0,
      Math.min(this.y, Math.max(0, mapHeightPx - this.height))
    );
  }
}
