// timer.js
// Tracks elapsed level time. Counts up in real seconds; formatting into
// minutes/seconds/hundredths is handled here so callers (the HUD) just
// need the final display string. Pausing and resetting are driven from
// main.js based on player state -- this class doesn't know about the
// player at all, just time.

export class LevelTimer {
  constructor() {
    this.elapsed = 0; // seconds
    this.running = true;
  }

  update(dt) {
    if (this.running) {
      this.elapsed += dt;
    }
  }

  pause() {
    this.running = false;
  }

  resume() {
    this.running = true;
  }

  reset() {
    this.elapsed = 0;
  }

  // Returns "MM:SS.HH" -- hundredths derived by flooring (not rounding)
  // so the display never reads a value the clock hasn't actually reached.
  toString() {
    const totalHundredths = Math.floor(this.elapsed * 100);
    const minutes = Math.floor(totalHundredths / 6000);
    const seconds = Math.floor((totalHundredths % 6000) / 100);
    const hundredths = totalHundredths % 100;

    const mm = String(minutes).padStart(2, '0');
    const ss = String(seconds).padStart(2, '0');
    const hh = String(hundredths).padStart(2, '0');
    return `${mm}:${ss}.${hh}`;
  }
}