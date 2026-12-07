// loop.js
// Wraps requestAnimationFrame and computes delta time (in seconds) between
// frames, passing it to the provided update/render callbacks. Keeping this
// separate from main.js means we can later add things like pause handling
// or a fixed-timestep mode without touching game setup code.

export function startLoop(update, render) {
  let lastTime = performance.now();

  function frame(now) {
    let dt = (now - lastTime) / 1000; // convert ms -> seconds
    lastTime = now;

    // Clamp dt to avoid huge jumps (e.g. if the tab was backgrounded).
    dt = Math.min(dt, 1 / 30);

    update(dt);
    render();

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}