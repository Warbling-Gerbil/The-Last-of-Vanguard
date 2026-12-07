
// options.js
// Options screen for The Last of the Vanguard.
//
// The options screen is mouse-driven. Settings highlight when the mouse
// hovers over them and change when clicked.
//
// Music and SFX settings are connected to the central AudioManager.
// Each volume slider appears only while its corresponding setting is
// enabled. Hidden sliders cause the remaining settings to move upward.
//
// Fullscreen behavior remains handled by this menu.
//
// The background can be made transparent when Options is opened
// from the pause menu, allowing the frozen and dimmed game to remain visible.

import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  TIMER_FONT_NAME,
} from '../utils/constants.js';

const OPTIONS = [
  'MUSIC',
  'SFX',
  'FULLSCREEN',
];

export class OptionsMenu {
  constructor(audioManager) {
    this.audioManager = audioManager;

    // Mouse position in canvas coordinates.
    this.mouseX = 0;
    this.mouseY = 0;

    // Tracks whether a setting was clicked since the previous update.
    this.mouseClicked = false;

    // Identifies which slider is currently being dragged.
    // Possible values: null, 'music', or 'sfx'.
    this.sliderDragging = null;

    // Controls whether the normal dark background is drawn.
    // The main menu uses an opaque background.
    // The pause menu uses a transparent background.
    this.transparentBackground = false;

    // Read the existing settings from AudioManager.
    this.musicEnabled = audioManager.musicEnabled;
    this.sfxEnabled = audioManager.sfxEnabled;

    this.musicVolume = audioManager.musicVolume;
    this.sfxVolume = audioManager.sfxVolume;

    this.fullscreenEnabled = !!document.fullscreenElement;

    // Clickable setting rows.
    // Their vertical positions are updated dynamically depending on
    // which volume sliders are currently visible.
    this.rows = [
      {
        x: CANVAS_WIDTH / 2 - 180,
        y: 132,
        width: 360,
        height: 42,
      },
      {
        x: CANVAS_WIDTH / 2 - 180,
        y: 232,
        width: 360,
        height: 42,
      },
      {
        x: CANVAS_WIDTH / 2 - 180,
        y: 332,
        width: 360,
        height: 42,
      },
    ];

    // Music volume slider dimensions.
    this.musicSlider = {
      x: CANVAS_WIDTH / 2 - 50,
      y: 190,
      width: 130,
      height: 24,
    };

    // SFX volume slider dimensions.
    this.sfxSlider = {
      x: CANVAS_WIDTH / 2 - 50,
      y: 290,
      width: 130,
      height: 24,
    };

    // Back option is centered beneath the settings.
    // Its vertical position adjusts with the settings layout.
    this.backButton = {
      x: CANVAS_WIDTH / 2 - 90,
      y: 390,
      width: 180,
      height: 36,
    };

    // Convert browser mouse coordinates into canvas coordinates.
    const updateMousePosition = (event) => {
      const canvas = document.getElementById('game-canvas');
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();

      this.mouseX =
        (event.clientX - rect.left) *
        (CANVAS_WIDTH / rect.width);

      this.mouseY =
        (event.clientY - rect.top) *
        (CANVAS_HEIGHT / rect.height);
    };

    window.addEventListener('mousemove', (event) => {
      updateMousePosition(event);

      // Continuously adjust whichever slider is being dragged.
      if (this.sliderDragging === 'music' && this.musicEnabled) {
        this.updateMusicVolumeFromMouse();
      } else if (
        this.sliderDragging === 'sfx' &&
        this.sfxEnabled
      ) {
        this.updateSfxVolumeFromMouse();
      }
    });

    window.addEventListener('mousedown', (event) => {
      if (event.button !== 0) return;

      updateMousePosition(event);

      // Clicking the music slider begins music volume adjustment.
      if (this.musicEnabled && this.isMouseOverMusicSlider()) {
        this.sliderDragging = 'music';
        this.updateMusicVolumeFromMouse();
        return;
      }

      // Clicking the SFX slider begins SFX volume adjustment.
      if (this.sfxEnabled && this.isMouseOverSfxSlider()) {
        this.sliderDragging = 'sfx';
        this.updateSfxVolumeFromMouse();
        return;
      }

      this.mouseClicked = true;
    });

    window.addEventListener('mouseup', (event) => {
      if (event.button === 0) {
        this.sliderDragging = null;
      }
    });
  }

  // Selects whether the Options screen draws its own background.
  setTransparentBackground(enabled) {
    this.transparentBackground = !!enabled;
  }

  // Clears pending input when entering or leaving the Options screen.
  clearInput() {
    this.mouseClicked = false;
    this.sliderDragging = null;
  }

  // Updates the setting positions based on slider visibility.
  // Each hidden slider saves 50 pixels of vertical space.
  updateRowPositions() {
    const hiddenMusicSlider = this.musicEnabled ? 0 : 50;
    const hiddenSfxSlider = this.sfxEnabled ? 0 : 50;

    this.rows[0].y = 132;

    this.rows[1].y = 232 - hiddenMusicSlider;

    this.rows[2].y =
      332 -
      hiddenMusicSlider -
      hiddenSfxSlider;

    // Keep the SFX slider directly below its setting row.
    this.sfxSlider.y = this.rows[1].y + 58;

    // Keep Back centered beneath the final setting.
    this.backButton.y = this.rows[2].y + 58;
  }

  update() {
    // Ensure hitboxes match the current layout.
    this.updateRowPositions();

    const hoveredIndex = this.getHoveredRow();

    if (this.mouseClicked) {
      this.mouseClicked = false;

      // Check Back first so it always takes priority.
      if (this.isMouseOverBackButton()) {
        return 'BACK';
      }

      // Setting clicked.
      if (hoveredIndex !== -1) {
        this.toggleOption(hoveredIndex);
        return null;
      }
    }

    return null;
  }

  toggleOption(index) {
    switch (index) {
      case 0:
        this.musicEnabled = !this.musicEnabled;
        this.audioManager.setMusicEnabled(this.musicEnabled);
        break;

      case 1:
        this.sfxEnabled = !this.sfxEnabled;
        this.audioManager.setSfxEnabled(this.sfxEnabled);
        break;

      case 2:
        this.setFullscreen(!this.fullscreenEnabled);
        break;
    }

    // Immediately reposition rows after changing slider visibility.
    this.updateRowPositions();
  }

  // Returns true when the mouse is inside a slider's clickable area.
  isMouseOverSlider(slider) {
    return (
      this.mouseX >= slider.x - 10 &&
      this.mouseX <= slider.x + slider.width + 10 &&
      this.mouseY >= slider.y - slider.height / 2 &&
      this.mouseY <= slider.y + slider.height / 2
    );
  }

  isMouseOverMusicSlider() {
    return (
      this.musicEnabled &&
      this.isMouseOverSlider(this.musicSlider)
    );
  }

  isMouseOverSfxSlider() {
    return (
      this.sfxEnabled &&
      this.isMouseOverSlider(this.sfxSlider)
    );
  }

  // Converts the mouse's horizontal position into a volume percentage.
  updateMusicVolumeFromMouse() {
    const slider = this.musicSlider;

    const position = Math.max(
      0,
      Math.min(
        1,
        (this.mouseX - slider.x) / slider.width
      )
    );

    this.musicVolume = position;
    this.audioManager.setMusicVolume(this.musicVolume);
  }

  updateSfxVolumeFromMouse() {
    const slider = this.sfxSlider;

    const position = Math.max(
      0,
      Math.min(
        1,
        (this.mouseX - slider.x) / slider.width
      )
    );

    this.sfxVolume = position;
    this.audioManager.setSfxVolume(this.sfxVolume);
  }

  async setFullscreen(enabled) {
    if (enabled) {
      try {
        await document.documentElement.requestFullscreen();
        this.fullscreenEnabled = true;
      } catch (error) {
        this.fullscreenEnabled = false;
      }
    } else {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }

      this.fullscreenEnabled = false;
    }
  }

  getHoveredRow() {
    for (let i = 0; i < this.rows.length; i++) {
      const row = this.rows[i];

      if (
        this.mouseX >= row.x &&
        this.mouseX <= row.x + row.width &&
        this.mouseY >= row.y &&
        this.mouseY <= row.y + row.height
      ) {
        return i;
      }
    }

    return -1;
  }

  isMouseOverBackButton() {
    return (
      this.mouseX >= this.backButton.x &&
      this.mouseX <= this.backButton.x + this.backButton.width &&
      this.mouseY >= this.backButton.y &&
      this.mouseY <= this.backButton.y + this.backButton.height
    );
  }

  getOptionValue(index) {
    switch (index) {
      case 0:
        return this.musicEnabled ? 'ON' : 'OFF';

      case 1:
        return this.sfxEnabled ? 'ON' : 'OFF';

      case 2:
        return this.fullscreenEnabled ? 'ON' : 'OFF';

      default:
        return '';
    }
  }

  // Draws a volume slider with its label, track, knob, and percentage.
  drawVolumeSlider(ctx, slider, volume, label) {
    const trackY = slider.y;

    // Slider label.
    ctx.font = `14px "${TIMER_FONT_NAME}"`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#888888';

    ctx.fillText(
      label,
      slider.x - 18,
      trackY
    );

    // Slider background track.
    ctx.strokeStyle = '#444444';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(slider.x, trackY);
    ctx.lineTo(slider.x + slider.width, trackY);
    ctx.stroke();

    // Filled portion of the track.
    const filledWidth = slider.width * volume;

    ctx.strokeStyle = '#ffffff';

    ctx.beginPath();
    ctx.moveTo(slider.x, trackY);
    ctx.lineTo(slider.x + filledWidth, trackY);
    ctx.stroke();

    // Slider knob.
    ctx.fillStyle = '#ffffff';

    ctx.beginPath();
    ctx.arc(
      slider.x + filledWidth,
      trackY,
      7,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Percentage display.
    ctx.font = `14px "${TIMER_FONT_NAME}"`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#888888';

    ctx.fillText(
      `${Math.round(volume * 100)}%`,
      slider.x + slider.width + 18,
      trackY
    );
  }

  draw(ctx) {
    // Keep the clickable rows synchronized with the visible layout.
    this.updateRowPositions();

    // --- Background ---
    // Skip the background when opened from the pause menu.
    if (!this.transparentBackground) {
      ctx.fillStyle = '#0a0a12';
      ctx.fillRect(
        0,
        0,
        CANVAS_WIDTH,
        CANVAS_HEIGHT
      );
    }

    // --- Title ---

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `32px "${TIMER_FONT_NAME}"`;
    ctx.fillStyle = '#ffffff';

    ctx.fillText(
      'OPTIONS',
      CANVAS_WIDTH / 2,
      85
    );

    // --- Settings ---

    ctx.font = `20px "${TIMER_FONT_NAME}"`;

    const hoveredIndex = this.getHoveredRow();

    for (let i = 0; i < OPTIONS.length; i++) {
      const row = this.rows[i];
      const hovered = i === hoveredIndex;

      ctx.fillStyle = hovered
        ? '#ffffff'
        : '#888888';

      if (hovered) {
        ctx.fillText(
          '>',
          CANVAS_WIDTH / 2 - 170,
          row.y + row.height / 2
        );
      }

      ctx.fillText(
        OPTIONS[i],
        CANVAS_WIDTH / 2 - 40,
        row.y + row.height / 2
      );

      ctx.fillText(
        `[ ${this.getOptionValue(i)} ]`,
        CANVAS_WIDTH / 2 + 105,
        row.y + row.height / 2
      );
    }

    // --- Volume sliders ---

    if (this.musicEnabled) {
      this.drawVolumeSlider(
        ctx,
        this.musicSlider,
        this.musicVolume,
        'VOLUME'
      );
    }

    if (this.sfxEnabled) {
      this.drawVolumeSlider(
        ctx,
        this.sfxSlider,
        this.sfxVolume,
        'VOLUME'
      );
    }

    // --- Back option ---

    const backHovered = this.isMouseOverBackButton();

    // Simple centered text, without a surrounding box.
    ctx.font = `22px "${TIMER_FONT_NAME}"`;
    ctx.textAlign = 'center';
    ctx.fillStyle = backHovered ? '#ffffff' : '#888888';

    ctx.fillText(
      backHovered ? '> BACK' : 'BACK',
      CANVAS_WIDTH / 2,
      this.backButton.y + this.backButton.height / 2
    );

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
}
