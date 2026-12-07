
// audio.js
// Central audio manager for The Last of the Vanguard.
//
// Handles:
// - Menu and level background music.
// - Music enable/disable setting.
// - Sound effects enable/disable setting.
// - Separate music and sound-effect volume levels.
// - Multiple simultaneous sound effects.
// - Pausing and resuming active sound effects.
//
// Music uses one reusable Audio element.
// Sound effects use separate Audio elements so overlapping effects
// can play independently.
//
// Web Audio GainNodes allow SFX to exceed the normal HTML Audio
// volume limit of 100%.
//
// Menu music has a slightly higher gain than level music.

const MUSIC_TRACKS = {
  menu: 'assets/audio/themeSong.mp3',
  level1: 'assets/audio/level1.mp3',
  level2: 'assets/audio/level2.mp3',
  level3: 'assets/audio/level3.mp3',
};

export class AudioManager {
  constructor() {
    this.music = new Audio();
    this.music.loop = true;

    this.currentTrack = null;

    this.musicEnabled = true;
    this.sfxEnabled = true;

    // Slider values (0.0–1.0).
    this.musicVolume = 0.5;
    this.sfxVolume = 0.5;

    // Actual music gain multipliers.
    // Menu music is 25% louder than the previous setting.
    this.menuMusicGain = 0.75;
    this.levelMusicGain = 0.6;

    // SFX gain multiplier.
    // At 50% slider volume, actual gain is 70%.
    // At 100% slider volume, actual gain is 120%.
    this.sfxGain = 1.4;

    this.updateMusicVolume();

    // Web Audio context for sound effects.
    this.audioContext = null;

    // Currently playing sound effects.
    this.activeSfx = new Set();

    // Sound effects paused during gameplay.
    this.pausedSfx = new Set();

    this.sfxPaused = false;
  }

  // Creates the AudioContext only when sound effects are first played.
  getAudioContext() {
    if (!this.audioContext) {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

      if (!AudioContextClass) {
        return null;
      }

      this.audioContext = new AudioContextClass();
    }

    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch((error) => {
        console.warn('Audio context resume failed:', error);
      });
    }

    return this.audioContext;
  }

  playTrack(trackName) {
    const source = MUSIC_TRACKS[trackName];

    if (!source) {
      console.warn(`Unknown music track: ${trackName}`);
      return;
    }

    // Avoid restarting the same track unnecessarily.
    if (
      this.currentTrack === trackName &&
      this.music.src.endsWith(source)
    ) {
      this.updateMusicVolume();

      if (this.musicEnabled && this.music.paused) {
        this.music.play().catch((error) => {
          console.warn('Music playback failed:', error);
        });
      }

      return;
    }

    this.currentTrack = trackName;
    this.music.src = source;
    this.updateMusicVolume();

    if (this.musicEnabled) {
      this.music.play().catch((error) => {
        console.warn('Music playback failed:', error);
      });
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = Boolean(enabled);

    if (!this.musicEnabled) {
      this.music.pause();
      return;
    }

    if (this.currentTrack) {
      this.music.play().catch((error) => {
        console.warn('Music playback failed:', error);
      });
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = Boolean(enabled);

    if (!this.sfxEnabled) {
      for (const sound of this.activeSfx) {
        sound.audio.pause();
        sound.audio.currentTime = 0;
      }

      this.activeSfx.clear();
      this.pausedSfx.clear();
    }
  }

  updateMusicVolume() {
    const gain = this.currentTrack === 'menu'
      ? this.menuMusicGain
      : this.levelMusicGain;

    this.music.volume = Math.max(
      0,
      Math.min(1, this.musicVolume * gain)
    );
  }

  setMusicVolume(volume) {
    this.musicVolume = Math.max(
      0,
      Math.min(1, volume)
    );

    this.updateMusicVolume();
  }

  getActualSfxVolume() {
    return this.sfxVolume * this.sfxGain;
  }

  setSfxVolume(volume) {
    this.sfxVolume = Math.max(
      0,
      Math.min(1, volume)
    );

    const actualVolume = this.getActualSfxVolume();

    for (const sound of this.activeSfx) {
      sound.gainNode.gain.value = actualVolume;
    }

    for (const sound of this.pausedSfx) {
      sound.gainNode.gain.value = actualVolume;
    }
  }

  playSfx(source) {
    if (!this.sfxEnabled || this.sfxPaused) {
      return null;
    }

    const context = this.getAudioContext();

    // Fallback for browsers without Web Audio support.
    if (!context) {
      return this.playSfxFallback(source);
    }

    const sound = new Audio(source);
    const sourceNode = context.createMediaElementSource(sound);
    const gainNode = context.createGain();

    gainNode.gain.value = this.getActualSfxVolume();

    sourceNode.connect(gainNode);
    gainNode.connect(context.destination);

    const soundData = {
      audio: sound,
      sourceNode,
      gainNode,
    };

    this.activeSfx.add(soundData);

    const cleanup = () => {
      this.activeSfx.delete(soundData);
      this.pausedSfx.delete(soundData);

      sourceNode.disconnect();
      gainNode.disconnect();
    };

    sound.addEventListener('ended', cleanup, { once: true });
    sound.addEventListener('error', cleanup, { once: true });

    sound.play().catch((error) => {
      cleanup();
      console.warn(`Sound effect playback failed (${source}):`, error);
    });

    return sound;
  }

  // Basic fallback if Web Audio is unavailable.
  playSfxFallback(source) {
    const sound = new Audio(source);

    sound.volume = Math.min(
      1,
      this.getActualSfxVolume()
    );

    const soundData = {
      audio: sound,
      gainNode: null,
    };

    this.activeSfx.add(soundData);

    const cleanup = () => {
      this.activeSfx.delete(soundData);
      this.pausedSfx.delete(soundData);
    };

    sound.addEventListener('ended', cleanup, { once: true });
    sound.addEventListener('error', cleanup, { once: true });

    sound.play().catch((error) => {
      cleanup();
      console.warn(`Sound effect playback failed (${source}):`, error);
    });

    return sound;
  }

  pauseSfx() {
    if (this.sfxPaused) return;

    this.sfxPaused = true;
    this.pausedSfx.clear();

    for (const soundData of this.activeSfx) {
      const sound = soundData.audio;

      if (!sound.paused && !sound.ended) {
        this.pausedSfx.add(soundData);
        sound.pause();
      }
    }
  }

  resumeSfx() {
    if (!this.sfxPaused) return;

    this.sfxPaused = false;

    if (this.sfxEnabled) {
      for (const soundData of this.pausedSfx) {
        const sound = soundData.audio;

        if (sound.ended) {
          this.activeSfx.delete(soundData);
          continue;
        }

        if (soundData.gainNode) {
          soundData.gainNode.gain.value =
            this.getActualSfxVolume();
        } else {
          sound.volume = Math.min(
            1,
            this.getActualSfxVolume()
          );
        }

        sound.play().catch((error) => {
          this.activeSfx.delete(soundData);
          console.warn('Sound effect resume failed:', error);
        });
      }
    }

    this.pausedSfx.clear();
  }

  stopMusic() {
    this.music.pause();
    this.music.currentTime = 0;
    this.currentTrack = null;
  }
}
