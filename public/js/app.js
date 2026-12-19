/* ==========================================================================
   Typing Car Racing — Core Game Engine, Monkeytype Input & Persistence
   ========================================================================== */

(function (global) {
  'use strict';

  const TCR = global.TCR;
  const STORAGE_KEY_PREFS = 'tcr_prefs_v1';
  const STORAGE_KEY_STATS = 'tcr_stats_v1';
  const STORAGE_KEY_GHOSTS = 'tcr_ghosts_v1';

  const NITRO_THRESHOLD = 12; // 12 clean words in a row -> auto nitro
  const NITRO_DURATION = 3.5; // seconds

  const BOT_WPM_BASE = {
    easy: 30,
    medium: 50,
    hard: 80
  };

  /* ------------------------------------------------------------------------
     Lightweight Web Audio Synthesizer (zero external assets)
     ------------------------------------------------------------------------ */
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    _ensure() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    keyClick() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520 + Math.random() * 90, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.025);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.03);
    }

    errorThud() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(85, now + 0.07);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    launchGo() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(990, now + 0.14);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    }

    nitroBoost() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.35);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.85);
      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.92);
    }

    finishChime() {
      const ctx = this._ensure();
      if (!ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const now = ctx.currentTime + idx * 0.075;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.26);
      });
    }
  }

  /* ------------------------------------------------------------------------
     Storage Helpers
     ------------------------------------------------------------------------ */
  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  const STORAGE_KEY_PLAYER_NAME = 'tcr_player_name';
  function cleanPlayerName(v) {
    return String(v || '').replace(/[<>&"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
  }

  function saveJson(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }

  /* ------------------------------------------------------------------------
     Main Application Controller
     ------------------------------------------------------------------------ */
  class TypingCarRacingApp {
    constructor() {
      this.prefs = Object.assign(
        {
          theme: 'dark',
          sound: true,
          mode: 'bots',        // bots | ghost | time | practice
          difficulty: 'medium', // easy | medium | hard
          duration: 30,        // 30 | 60
          level: 'sentences',  // words | sentences | stories | symbols
          topic: 'stories'     // stories | quotes | movies | coding
        },
        loadJson(STORAGE_KEY_PREFS, {})
      );

      this.stats = Object.assign(
        { bestWpm: 0, totalRaces: 0, wins: 0 },
        loadJson(STORAGE_KEY_STATS, {})
      );

      this.ghosts = loadJson(STORAGE_KEY_GHOSTS, {});
      this.sound = new SoundFX();
      this.sound.enabled = !!this.prefs.sound;

      // Multiplayer room race (set by multiplayer.js): { passage, players, youId }
      this.roomRace = null;
      this.roomHooks = null;

      this.playerName = '';
      try { this.playerName = cleanPlayerName(localStorage.getItem(STORAGE_KEY_PLAYER_NAME)); } catch { /* ignore */ }

      this._cacheDom();
      this.renderer = new TCR.RaceRenderer(this.dom.raceCanvas);

      // Game runtime state
      this.phase = 'ready'; // ready | racing | finished
      this.words = [];
      this.wordEls = [];
      this.wordIdx = 0;
      this.typedInWord = '';
      this.currentWordMistake = false;
      this.totalExpectedChars = 1;
      this.completedChars = 0;
      this.correctKeystrokes = 0;
      this.totalKeystrokes = 0;
      this.completedWords = 0;
      this.wordHistory = []; // per-word record so Backspace can return to a previous wrong word

      // Timing & telemetry
      this.startTimeMs = 0;
      this.elapsedSec = 0;
      this.liveWpm = 0;
      this.goFlashTimer = 0;
      this.wpmHistory = [];
      this.lastHistorySample = 0;

      // Ghost recording & replay
      this.ghostSamples = [];
      this.lastGhostSample = 0;
      this.activeGhostRecord = null;

      // Nitro state
      this.nitroStreak = 0;
      this.nitroActive = false;
      this.nitroTimer = 0;
      this.nitroUsedCount = 0;
      this.nitroVisualSurge = 0;

      // Cars array
      this.cars = [];
      this.playerCar = null;
      this.playerRank = 1;
      this.trackLengthPx = 3200;

      // Caret / scroll state
      this.caretIdleTimer = null;
      this.scrollOffsetY = 0;

      this._applyTheme();
      this._applySoundUi();
      this._syncToolbarUi();
      this._updatePbDisplay();
      this._bindEvents();
      this._setupResponsiveViewport();

      this._setupNameEntry();
      this.resetRace();
      if (!this.playerName) this._openNameModal();

      this.lastFrameTime = performance.now();
      requestAnimationFrame((t) => this._loop(t));
    }

    _cacheDom() {
      const $ = (id) => document.getElementById(id);
      this.dom = {
        raceFrame: $('raceFrame'),
        raceCanvas: $('raceCanvas'),
        hudWpm: $('hudWpm'),
        hudRank: $('hudRank'),
        hudAcc: $('hudAcc'),
        hudAccBox: $('hudAccBox'),
        hudTimer: $('hudTimer'),
        hudProgressWrap: $('hudProgressWrap'),
        hudProgressFill: $('hudProgressFill'),
        hudNitroPill: $('hudNitroPill'),
        hudNitroFill: $('hudNitroFill'),
        hudNitroText: $('hudNitroText'),
        nitroToast: $('nitroToast'),
        startHintPill: $('startHintPill'),

        metaModeLabel: $('metaModeLabel'),
        metaTopicLabel: $('metaTopicLabel'),
        metaGhostLabel: $('metaGhostLabel'),
        mtLive: $('mtLive'),
        btnRestartBelow: $('btnRestartBelow'),

        typingBox: $('typingBox'),
        hiddenInput: $('hiddenInput'),
        wordsViewport: $('wordsViewport'),
        wordsContainer: $('wordsContainer'),
        caret: $('caret'),
        focusOverlay: $('focusOverlay'),

        subSep: $('subSep'),
        subGroupBots: $('subGroupBots'),
        subGroupTime: $('subGroupTime'),
        mobileDiffSection: $('mobileDiffSection'),
        mobileTimeSection: $('mobileTimeSection'),

        pbValue: $('pbValue'),
        btnHome: $('btnHome'),
        btnTheme: $('btnTheme'),
        themeSunIcon: $('themeSunIcon'),
        themeMoonIcon: $('themeMoonIcon'),
        btnSound: $('btnSound'),
        soundOnIcon: $('soundOnIcon'),
        soundOffIcon: $('soundOffIcon'),
        btnRestart: $('btnRestart'),
        btnSettingsMobile: $('btnSettingsMobile'),
        mobileDrawerBackdrop: $('mobileDrawerBackdrop'),
        btnCloseDrawer: $('btnCloseDrawer'),

        resultsBackdrop: $('resultsBackdrop'),
        btnRaceAgain: $('btnRaceAgain'),
        resPlaced: $('resPlaced'),
        resTime: $('resTime'),
        resWpm: $('resWpm'),
        resAcc: $('resAcc'),
        resNitroUsed: $('resNitroUsed'),
        resWordsTyped: $('resWordsTyped'),
        resNewPb: $('resNewPb'),
        resGhostSaved: $('resGhostSaved'),
        standingsList: $('standingsList'),
        wpmChartCanvas: $('wpmChartCanvas')
      };
    }

    _setupResponsiveViewport() {
      const updateVh = () => {
        const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        document.documentElement.style.setProperty('--app-vh', `${Math.round(vh)}px`);
        this.renderer.resize();
        this._updateCaretPosition(false);
      };

      updateVh();
      window.addEventListener('resize', updateVh);
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', updateVh);
        window.visualViewport.addEventListener('scroll', updateVh);
      }

      if (window.ResizeObserver && this.dom.raceFrame) {
        const ro = new ResizeObserver(() => {
          this.renderer.resize();
          this._updateCaretPosition(false);
        });
        ro.observe(this.dom.raceFrame);
      }
    }

    _bindEvents() {
      // Toolbar buttons (desktop + mobile drawer)
      document.querySelectorAll('[data-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.prefs.mode = btn.dataset.mode;
          this._onPrefsChanged();
        });
      });

      document.querySelectorAll('[data-difficulty]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.prefs.difficulty = btn.dataset.difficulty;
          this._onPrefsChanged();
        });
      });

      document.querySelectorAll('[data-duration]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.prefs.duration = Number(btn.dataset.duration);
          this._onPrefsChanged();
        });
      });

      document.querySelectorAll('[data-level]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.prefs.level = btn.dataset.level;
          this._onPrefsChanged();
        });
      });

      document.querySelectorAll('[data-topic]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.prefs.topic = btn.dataset.topic;
          this._onPrefsChanged();
        });
      });

      // Utility buttons
      this.dom.btnTheme.addEventListener('click', () => {
        this.prefs.theme = this.prefs.theme === 'dark' ? 'light' : 'dark';
        saveJson(STORAGE_KEY_PREFS, this.prefs);
        this._applyTheme();
        this._focusInput();
      });

      this.dom.btnSound.addEventListener('click', () => {
        this.prefs.sound = !this.prefs.sound;
        this.sound.enabled = this.prefs.sound;
        saveJson(STORAGE_KEY_PREFS, this.prefs);
        this._applySoundUi();
        this._focusInput();
      });

      this.dom.btnRestart.addEventListener('click', () => this.resetRace());
      this.dom.btnRestartBelow.addEventListener('click', () => this.resetRace());
      this.dom.btnHome.addEventListener('click', () => this.resetRace());
      this.dom.btnRaceAgain.addEventListener('click', () => this.resetRace());

      // Mobile drawer
      this.dom.btnSettingsMobile.addEventListener('click', () => {
        this.dom.mobileDrawerBackdrop.classList.remove('hidden');
      });
      this.dom.btnCloseDrawer.addEventListener('click', () => {
        this.dom.mobileDrawerBackdrop.classList.add('hidden');
        this._focusInput();
      });
      this.dom.mobileDrawerBackdrop.addEventListener('click', (e) => {
        if (e.target === this.dom.mobileDrawerBackdrop) {
          this.dom.mobileDrawerBackdrop.classList.add('hidden');
          this._focusInput();
        }
      });

      // Focus handling for Monkeytype borderless box & mobile virtual keyboard
      const focusAction = () => {
        if (this.phase === 'finished') return;
        this._focusInput();
      };
      this.dom.typingBox.addEventListener('pointerdown', focusAction);
      this.dom.focusOverlay.addEventListener('pointerdown', focusAction);

      this.dom.hiddenInput.addEventListener('focus', () => {
        this.dom.focusOverlay.classList.add('hidden');
      });

      this.dom.hiddenInput.addEventListener('blur', () => {
        if (this.phase !== 'finished' && this.dom.mobileDrawerBackdrop.classList.contains('hidden')) {
          this.dom.focusOverlay.classList.remove('hidden');
        }
      });

      // Unified desktop + mobile input via sentinel character in #hiddenInput
      this.dom.hiddenInput.addEventListener('input', (e) => {
        this._handleHiddenInputEvent(e);
      });

      // Global keyboard shortcuts (Tab to restart, Enter on results, auto-focus on desktop typing)
      window.addEventListener('keydown', (e) => {
        if (this._isRoomModalOpen()) return;
        if (this._isNameModalOpen()) {
          if (e.key === 'Escape' && this.playerName) this._closeNameModal();
          return;
        }
        if (!this.dom.mobileDrawerBackdrop.classList.contains('hidden')) {
          if (e.key === 'Escape') {
            this.dom.mobileDrawerBackdrop.classList.add('hidden');
            this._focusInput();
          }
          return;
        }

        // Monkeytype-style restart: Tab selects the restart button, then Enter restarts
        if (e.key === 'Tab') {
          e.preventDefault();
          this._setRestartArmed(!this.restartArmed);
          return;
        }
        if (this.restartArmed) {
          if (e.key === 'Enter') {
            e.preventDefault();
            this._setRestartArmed(false);
            this.resetRace();
            return;
          }
          if (e.key !== 'Shift') this._setRestartArmed(false);
        }

        if (this.phase === 'finished') {
          if (e.key === 'Enter') {
            e.preventDefault();
            this.resetRace();
          }
          return;
        }

        // Ctrl/Alt+Backspace deletes current word
        if (e.key === 'Backspace' && (e.ctrlKey || e.metaKey || e.altKey)) {
          e.preventDefault();
          this._handleDeleteWord();
          this._resetHiddenSentinel();
          return;
        }

        // If user starts typing on desktop while input isn't focused, focus immediately
        if (document.activeElement !== this.dom.hiddenInput) {
          if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key.length === 1 || e.key === 'Backspace')) {
            this._focusInput();
            if (e.key === 'Backspace') {
              e.preventDefault();
              this._handleBackspace();
            } else if (e.key.length === 1) {
              e.preventDefault();
              this._processTypedChar(e.key);
            }
          }
        }
      });
    }

    // The mode used while racing: a room race always plays like a normal race
    _raceMode() {
      return this.roomRace ? 'room' : this.prefs.mode;
    }

    _setRestartArmed(on) {
      this.restartArmed = !!on;
      if (this.dom.btnRestartBelow) this.dom.btnRestartBelow.classList.toggle('armed', this.restartArmed);
    }

    _updateLiveCounter() {
      const el = this.dom.mtLive;
      if (!el) return;
      if (this.phase !== 'racing') {
        el.classList.remove('show');
        return;
      }
      let txt;
      if (this._raceMode() === 'time') {
        txt = String(Math.max(0, Math.ceil(this.prefs.duration - this.elapsedSec)));
      } else if (this._raceMode() === 'practice') {
        txt = String(this.completedWords);
      } else {
        txt = `${this.completedWords}/${this.words.length}`;
      }
      if (el.textContent !== txt) el.textContent = txt;
      el.classList.add('show');
    }

    _onPrefsChanged() {
      saveJson(STORAGE_KEY_PREFS, this.prefs);
      this._syncToolbarUi();
      this.resetRace();
    }

    _applyTheme() {
      document.documentElement.setAttribute('data-theme', this.prefs.theme);
      const isDark = this.prefs.theme === 'dark';
      this.dom.themeSunIcon.classList.toggle('hidden', !isDark);
      this.dom.themeMoonIcon.classList.toggle('hidden', isDark);
    }

    _applySoundUi() {
      this.dom.soundOnIcon.classList.toggle('hidden', !this.prefs.sound);
      this.dom.soundOffIcon.classList.toggle('hidden', this.prefs.sound);
    }

    _syncToolbarUi() {
      const setActive = (attr, val) => {
        document.querySelectorAll(`[data-${attr}]`).forEach((btn) => {
          btn.classList.toggle('active', String(btn.dataset[attr]) === String(val));
        });
      };

      setActive('mode', this.prefs.mode);
      setActive('difficulty', this.prefs.difficulty);
      setActive('duration', this.prefs.duration);
      setActive('level', this.prefs.level);
      setActive('topic', this.prefs.topic);

      const isBots = this.prefs.mode === 'bots';
      const isTime = this.prefs.mode === 'time';

      this.dom.subGroupBots.classList.toggle('hidden', !isBots);
      this.dom.subGroupTime.classList.toggle('hidden', !isTime);
      this.dom.subSep.classList.toggle('hidden', !isBots && !isTime);

      this.dom.mobileDiffSection.classList.toggle('hidden', !isBots);
      this.dom.mobileTimeSection.classList.toggle('hidden', !isTime);

      // Update meta labels above typing area
      let modeTxt = this.prefs.mode;
      if (isBots) {
        modeTxt = `bots · ${this.prefs.difficulty} (${BOT_WPM_BASE[this.prefs.difficulty]} wpm)`;
      } else if (isTime) {
        modeTxt = `time · ${this.prefs.duration}s sprint`;
      } else if (this.prefs.mode === 'ghost') {
        modeTxt = 'ghost race';
      } else {
        modeTxt = 'practice · no timer';
      }
      this.dom.metaModeLabel.textContent = modeTxt;
      this.dom.metaTopicLabel.textContent = `${this.prefs.topic} · ${this.prefs.level}`;
    }

    _updatePbDisplay() {
      this.dom.pbValue.textContent = this.stats.bestWpm > 0
        ? `${Math.round(this.stats.bestWpm)} WPM`
        : '--';
    }

    _getGhostKey() {
      return `${this.prefs.topic}:${this.prefs.level}`;
    }

    _getSavedGhost() {
      const exact = this.ghosts[this._getGhostKey()];
      if (exact && Array.isArray(exact.samples) && exact.samples.length > 2) return exact;
      if (this.ghosts._overall && Array.isArray(this.ghosts._overall.samples) && this.ghosts._overall.samples.length > 2) {
        return this.ghosts._overall;
      }
      return null;
    }

    _resetHiddenSentinel() {
      const inp = this.dom.hiddenInput;
      inp.value = '\u200B';
      try {
        inp.setSelectionRange(1, 1);
      } catch {
        // Ignore on unsupported mobile inputs
      }
    }

    _isNameModalOpen() {
      const m = document.getElementById('nameBackdrop');
      return !!m && !m.classList.contains('hidden');
    }

    _setupNameEntry() {
      const form = document.getElementById('nameForm');
      const input = document.getElementById('nameInput');
      const chip = document.getElementById('playerNameChip');
      this._updateNameChip();
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const name = cleanPlayerName(input.value);
          if (!name) {
            input.classList.add('invalid');
            input.focus();
            return;
          }
          input.classList.remove('invalid');
          this.playerName = name;
          try { localStorage.setItem(STORAGE_KEY_PLAYER_NAME, name); } catch { /* ignore */ }
          this._updateNameChip();
          this._closeNameModal();
          this.resetRace();
        });
        input.addEventListener('input', () => input.classList.remove('invalid'));
      }
      if (chip) {
        chip.addEventListener('click', () => {
          if (this.phase === 'racing') return;
          this._openNameModal();
        });
      }
    }

    _updateNameChip() {
      const label = document.getElementById('playerNameLabel');
      if (label) label.textContent = this.playerName || 'set name';
    }

    _openNameModal() {
      const m = document.getElementById('nameBackdrop');
      const input = document.getElementById('nameInput');
      if (!m) return;
      m.classList.remove('hidden');
      input.value = this.playerName || '';
      setTimeout(() => input.focus(), 30);
    }

    _closeNameModal() {
      const m = document.getElementById('nameBackdrop');
      if (m) m.classList.add('hidden');
      this._focusInput();
    }

    _isRoomModalOpen() {
      const m = document.getElementById('roomBackdrop');
      return !!m && !m.classList.contains('hidden');
    }

    _focusInput() {
      if (this._isNameModalOpen() || this._isRoomModalOpen()) return;
      this._resetHiddenSentinel();
      this.dom.hiddenInput.focus({ preventScroll: true });
      this.dom.focusOverlay.classList.add('hidden');
    }

    /* ----------------------------------------------------------------------
       Reset / Setup New Race (Idle on grid until first keystroke!)
       ---------------------------------------------------------------------- */
    resetRace(fromRoom) {
      // Restart / mode change during a room race goes back to the room lobby
      if (this.roomRace && !fromRoom) {
        if (this.roomHooks && this.roomHooks.onLeaveRace) this.roomHooks.onLeaveRace();
        return;
      }
      this.phase = 'ready';
      this._setRestartArmed(false);
      if (this.dom && this.dom.mtLive) { this.dom.mtLive.classList.remove('show'); this.dom.mtLive.textContent = ''; }
      this.dom.resultsBackdrop.classList.add('hidden');
      this.dom.nitroToast.classList.remove('show');
      this.dom.startHintPill.classList.remove('hidden-hint');

      // Generate non-repeating text
      const passage = this.roomRace
        ? this.roomRace.passage
        : TCR.TextLibrary.getRaceText(this.prefs.topic, this.prefs.level, this.prefs.mode);
      this.words = passage.split(' ');
      this.wordIdx = 0;
      this.typedInWord = '';
      this.currentWordMistake = false;
      this.completedChars = 0;
      this.correctKeystrokes = 0;
      this.totalKeystrokes = 0;
      this.completedWords = 0;
      this.wordHistory = [];
      this.totalExpectedChars = Math.max(20, passage.length);

      // Track length scales proportionally to passage length for realistic pacing
      this.trackLengthPx = Math.max(2600, Math.min(5400, this.totalExpectedChars * 14));

      // Timers & telemetry
      this.startTimeMs = 0;
      this.elapsedSec = 0;
      this.liveWpm = 0;
      this.goFlashTimer = 0;
      this.wpmHistory = [];
      this.lastHistorySample = 0;

      // Ghost
      this.ghostSamples = [[0, 0]];
      this.lastGhostSample = 0;
      this.activeGhostRecord = (this.prefs.mode === 'ghost' && !this.roomRace) ? this._getSavedGhost() : null;

      if (this.prefs.mode === 'ghost' && !this.roomRace) {
        this.dom.metaGhostLabel.classList.remove('hidden');
        this.dom.metaGhostLabel.textContent = this.activeGhostRecord
          ? `ghost pb: ${this.activeGhostRecord.wpm.toFixed(1)} wpm`
          : 'first run records your ghost';
      } else {
        this.dom.metaGhostLabel.classList.add('hidden');
      }

      // Nitro
      this.nitroStreak = 0;
      this.nitroActive = false;
      this.nitroTimer = 0;
      this.nitroUsedCount = 0;
      this.nitroVisualSurge = 0;

      // Build Cars for Selected Mode
      this._initCars();

      // Render Monkeytype Words DOM
      this._renderWordsDom();
      this.scrollOffsetY = 0;
      this.dom.wordsContainer.style.transform = 'translateY(0px)';

      // Reset HUD
      this.dom.hudWpm.textContent = '0';
      this.dom.hudAcc.textContent = '100%';
      this.dom.hudProgressFill.style.width = '0%';
      this._updateNitroHud();

      if (this.roomRace) {
        this.dom.hudTimer.textContent = '0:00.0';
        this.dom.hudRank.classList.remove('hidden');
        this.dom.hudRank.textContent = '1st';
        this.dom.hudProgressWrap.classList.remove('hidden');
      } else if (this.prefs.mode === 'time') {
        this.dom.hudTimer.textContent = this._formatTime(this.prefs.duration);
        this.dom.hudRank.classList.add('hidden');
        this.dom.hudProgressWrap.classList.add('hidden');
      } else if (this.prefs.mode === 'practice') {
        this.dom.hudTimer.textContent = 'FREE';
        this.dom.hudRank.classList.add('hidden');
        this.dom.hudProgressWrap.classList.remove('hidden');
      } else {
        this.dom.hudTimer.textContent = '0:00.0';
        this.dom.hudRank.classList.remove('hidden');
        this.dom.hudRank.textContent = '1st';
        this.dom.hudProgressWrap.classList.remove('hidden');
      }

      requestAnimationFrame(() => {
        this._updateCaretPosition(false);
      });

      this._focusInput();
    }

    _initCars() {
      this.cars = [];
      const playerTemplate = TCR.CAR_MODELS.find((c) => c.id === 'player');
      this.playerCar = Object.assign({}, playerTemplate, {
        name: this.playerName || 'You',
        progress: 0,
        targetProgress: 0,
        speed: 0,
        wheelAngle: 0,
        nitroActive: false,
        finished: false,
        finishTime: null,
        finalWpm: 0
      });

      if (this.roomRace) {
        // Real players: each one keeps the lane the server gave them
        const me = this.roomRace.players.find((p) => p.id === this.roomRace.youId);
        const myLane = me ? me.lane : 3;
        this.playerCar.laneIndex = myLane;
        this.playerCar.name = me ? me.name : this.playerCar.name;
        for (const p of this.roomRace.players) {
          if (p.id === this.roomRace.youId) {
            this.cars.push(this.playerCar);
            continue;
          }
          // The red flame car is yours; whoever has lane 4 gets the car of your lane instead
          let look = TCR.CAR_MODELS[p.lane] || TCR.CAR_MODELS[0];
          if (look.id === 'player') look = TCR.CAR_MODELS[myLane] || TCR.CAR_MODELS[0];
          this.cars.push(Object.assign({}, look, {
            id: 'remote_' + p.id,
            remoteId: p.id,
            isRemote: true,
            name: p.name,
            laneIndex: p.lane,
            progress: 0,
            targetProgress: 0,
            speed: 0,
            wheelAngle: 0,
            nitroActive: false,
            finished: false,
            finishTime: null,
            finalWpm: 0
          }));
        }
      } else if (this.prefs.mode === 'bots') {
        const baseWpm = BOT_WPM_BASE[this.prefs.difficulty] || 50;
        // Spread the 4 bots naturally around target difficulty WPM
        const multipliers = [0.88, 0.96, 1.04, 1.11];
        // Shuffle multipliers so top lane isn't always slowest
        for (let i = multipliers.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [multipliers[i], multipliers[j]] = [multipliers[j], multipliers[i]];
        }

        let mIdx = 0;
        for (const tpl of TCR.CAR_MODELS) {
          if (tpl.id === 'player') {
            this.cars.push(this.playerCar);
          } else {
            const wpm = baseWpm * multipliers[mIdx++];
            this.cars.push(Object.assign({}, tpl, {
              progress: 0,
              speed: 0,
              wheelAngle: 0,
              botBaseWpm: wpm,
              wavePhase: Math.random() * Math.PI * 2,
              waveFreq: 0.55 + Math.random() * 0.5,
              nitroActive: false,
              botNitroCooldown: 6 + Math.random() * 10,
              botNitroTimer: 0,
              finished: false,
              finishTime: null,
              finalWpm: wpm
            }));
          }
        }
      } else if (this.prefs.mode === 'ghost') {
        this.cars.push(this.playerCar);
        if (this.activeGhostRecord) {
          this.cars.push(Object.assign({}, TCR.GHOST_MODEL, {
            progress: 0,
            speed: 0,
            wheelAngle: 0,
            nitroActive: false,
            finished: false,
            finishTime: null,
            finalWpm: this.activeGhostRecord.wpm || 0
          }));
        }
      } else {
        // Time or Practice -> solo car on lane 2 (center)
        this.playerCar.laneIndex = 2;
        this.cars.push(this.playerCar);
      }

      this.playerRank = 1;
    }

    _renderWordsDom() {
      const frag = document.createDocumentFragment();
      this.wordEls = [];

      for (let i = 0; i < this.words.length; i++) {
        const wEl = this._createWordElement(this.words[i]);
        this.wordEls.push(wEl);
        frag.appendChild(wEl);
      }

      this.dom.wordsContainer.innerHTML = '';
      this.dom.wordsContainer.appendChild(frag);
    }

    _createWordElement(wordStr) {
      const wEl = document.createElement('div');
      wEl.className = 'word';
      for (let c = 0; c < wordStr.length; c++) {
        const span = document.createElement('span');
        span.className = 'letter';
        span.textContent = wordStr[c];
        wEl.appendChild(span);
      }
      return wEl;
    }

    _appendMoreWordsIfNeeded() {
      if (this._raceMode() !== 'time' && this._raceMode() !== 'practice') return;
      if (this.words.length - this.wordIdx > 28) return;

      const more = TCR.TextLibrary.getMoreWords(this.prefs.topic, this.prefs.level);
      const frag = document.createDocumentFragment();
      for (const w of more) {
        this.words.push(w);
        const wEl = this._createWordElement(w);
        this.wordEls.push(wEl);
        frag.appendChild(wEl);
      }
      this.dom.wordsContainer.appendChild(frag);
    }

    /* ----------------------------------------------------------------------
       Race Launch (Triggered Immediately on First Keystroke!)
       ---------------------------------------------------------------------- */
    _startRaceNow() {
      if (this.phase !== 'ready') return;
      this.phase = 'racing';
      this.startTimeMs = performance.now();
      this.goFlashTimer = 1.25;
      this.dom.startHintPill.classList.add('hidden-hint');
      this.sound.launchGo();
    }

    /* ----------------------------------------------------------------------
       Monkeytype Input Processing (Desktop + Mobile Virtual Keyboard)
       ---------------------------------------------------------------------- */
    _handleHiddenInputEvent(e) {
      if (this.phase === 'finished') {
        this._resetHiddenSentinel();
        return;
      }

      const val = this.dom.hiddenInput.value;

      // Backspace detected (sentinel removed)
      if (val.length === 0 || e.inputType === 'deleteContentBackward') {
        this._handleBackspace();
        this._resetHiddenSentinel();
        return;
      }

      // Extract newly typed character(s) stripping our zero-width sentinel
      const inserted = val.replace(/\u200B/g, '');
      this._resetHiddenSentinel();

      if (!inserted) return;
      for (let i = 0; i < inserted.length; i++) {
        this._processTypedChar(inserted[i]);
        if (this.phase === 'finished') break;
      }
    }

    _processTypedChar(ch) {
      if (this.phase === 'finished') return;
      if (ch === '\n' || ch === '\r') return;

      // Ignore leading space before race begins
      if (this.phase === 'ready' && ch === ' ') return;

      // In a room the race starts together after the countdown
      if (this.phase === 'ready' && this.roomRace) return;

      // START RACE ON FIRST KEYSTROKE!
      if (this.phase === 'ready') {
        this._startRaceNow();
      }

      const targetWord = this.words[this.wordIdx];
      if (!targetWord) return;

      // Keep caret solid while actively typing
      this.dom.caret.classList.add('typing');
      clearTimeout(this.caretIdleTimer);
      this.caretIdleTimer = setTimeout(() => {
        this.dom.caret.classList.remove('typing');
      }, 380);

      // Space advances to next word (only if at least 1 char typed in current word)
      if (ch === ' ') {
        if (this.typedInWord.length === 0) return;

        const isWordPerfect = this.typedInWord === targetWord && !this.currentWordMistake;
        const wEl = this.wordEls[this.wordIdx];

        this.totalKeystrokes++;
        if (this.typedInWord === targetWord) {
          this.correctKeystrokes++;
          wEl.classList.remove('error-word');
        } else {
          wEl.classList.add('error-word');
          this._resetNitroStreak();
        }

        // Count correctly matched characters + space toward progress
        let matched = 0;
        const minLen = Math.min(this.typedInWord.length, targetWord.length);
        for (let i = 0; i < minLen; i++) {
          if (this.typedInWord[i] === targetWord[i]) matched++;
        }
        this.wordHistory[this.wordIdx] = { typed: this.typedInWord, matched };
        this.completedChars += matched + 1;
        this.completedWords++;

        // Auto-Nitro clean word streak tracking
        if (isWordPerfect) {
          this._incrementNitroStreak();
          this.sound.keyClick();
        } else {
          this._resetNitroStreak();
          this.sound.errorThud();
        }

        this.wordIdx++;
        this.typedInWord = '';
        this.currentWordMistake = false;

        this._appendMoreWordsIfNeeded();

        // Check if player completed the entire passage
        if (this.wordIdx >= this.words.length) {
          this._finishRace();
          return;
        }

        this._updateCaretPosition(true);
        return;
      }

      // Normal character inside current word
      const wEl = this.wordEls[this.wordIdx];
      const pos = this.typedInWord.length;

      // Cap extra characters at +8 beyond word length to prevent overflow abuse
      if (pos >= targetWord.length + 8) return;

      this.typedInWord += ch;
      this.totalKeystrokes++;

      if (pos < targetWord.length) {
        const letterEl = wEl.children[pos];
        if (ch === targetWord[pos]) {
          letterEl.classList.add('correct');
          letterEl.classList.remove('incorrect');
          this.correctKeystrokes++;
          this.sound.keyClick();
        } else {
          letterEl.classList.add('incorrect');
          letterEl.classList.remove('correct');
          this.currentWordMistake = true;
          this._resetNitroStreak();
          this.sound.errorThud();
        }
      } else {
        // Extra wrong character (Monkeytype extra style #7E2A33)
        const extraSpan = document.createElement('span');
        extraSpan.className = 'letter extra';
        extraSpan.textContent = ch;
        wEl.appendChild(extraSpan);
        this.currentWordMistake = true;
        this._resetNitroStreak();
        this.sound.errorThud();
      }

      // Instant finish when the final letter of the final word is typed accurately!
      if (
        this._raceMode() !== 'time' &&
        this.wordIdx === this.words.length - 1 &&
        this.typedInWord === targetWord
      ) {
        this.completedChars += targetWord.length;
        this.completedWords++;
        if (!this.currentWordMistake) this._incrementNitroStreak();
        this._finishRace();
        return;
      }

      this._updateCaretPosition(true);
    }

    _handleBackspace() {
      if (this.phase !== 'racing') return;
      if (this.typedInWord.length === 0) {
        // Monkeytype behaviour: Backspace at the start of a word returns to the previous word
        this._goBackToPreviousWord();
        return;
      }

      const targetWord = this.words[this.wordIdx];
      const wEl = this.wordEls[this.wordIdx];
      const removeIdx = this.typedInWord.length - 1;
      this.typedInWord = this.typedInWord.slice(0, -1);

      if (removeIdx >= targetWord.length) {
        // Remove extra span
        if (wEl.lastChild && wEl.lastChild.classList.contains('extra')) {
          wEl.removeChild(wEl.lastChild);
        }
      } else {
        const letterEl = wEl.children[removeIdx];
        if (letterEl) {
          letterEl.classList.remove('correct', 'incorrect');
        }
      }

      this._updateCaretPosition(true);
    }

    _goBackToPreviousWord() {
      if (this.wordIdx === 0) return false;
      const prevIdx = this.wordIdx - 1;
      const rec = this.wordHistory[prevIdx];
      if (!rec) return false;

      // Like Monkeytype: only a word that has a mistake can be revisited
      if (rec.typed === this.words[prevIdx]) return false;

      this.wordIdx = prevIdx;
      this.typedInWord = rec.typed;
      this.currentWordMistake = true;

      // Undo the progress that was credited when space was pressed
      this.completedChars = Math.max(0, this.completedChars - (rec.matched + 1));
      this.completedWords = Math.max(0, this.completedWords - 1);
      this.wordHistory[prevIdx] = null;

      this.wordEls[prevIdx].classList.remove('error-word');
      this._updateCaretPosition(true);
      return true;
    }

    _handleDeleteWord() {
      if (this.phase !== 'racing') return;
      if (this.typedInWord.length === 0 && !this._goBackToPreviousWord()) return;
      while (this.typedInWord.length > 0) {
        this._handleBackspace();
      }
    }

    /* ----------------------------------------------------------------------
       Auto Nitro System (12 Mistake-Free Words -> Automatic Boost)
       ---------------------------------------------------------------------- */
    _incrementNitroStreak() {
      if (this.nitroActive) return;
      this.nitroStreak++;
      if (this.nitroStreak >= NITRO_THRESHOLD) {
        this._triggerNitro();
      }
      this._updateNitroHud();
    }

    _resetNitroStreak() {
      if (this.nitroStreak === 0) return;
      this.nitroStreak = 0;
      this._updateNitroHud();
    }

    _triggerNitro() {
      this.nitroActive = true;
      this.nitroTimer = NITRO_DURATION;
      this.nitroStreak = NITRO_THRESHOLD;
      this.nitroUsedCount++;
      this.playerCar.nitroActive = true;
      this.dom.nitroToast.classList.add('show');
      this.dom.hudNitroPill.classList.add('active');
      this.sound.nitroBoost();
    }

    _updateNitroHud() {
      const pct = this.nitroActive
        ? Math.max(0, (this.nitroTimer / NITRO_DURATION) * 100)
        : Math.min(100, (this.nitroStreak / NITRO_THRESHOLD) * 100);
      this.dom.hudNitroFill.style.width = `${pct.toFixed(1)}%`;
      this.dom.hudNitroText.textContent = this.nitroActive
        ? 'MAX!'
        : `${this.nitroStreak}/${NITRO_THRESHOLD}`;
      this.dom.hudNitroPill.classList.toggle('active', this.nitroActive);
    }

    /* ----------------------------------------------------------------------
       Smooth Monkeytype Caret & Auto Line-Scrolling
       ---------------------------------------------------------------------- */
    _updateCaretPosition(smoothScroll) {
      const wEl = this.wordEls[this.wordIdx];
      if (!wEl) return;

      const typedLen = this.typedInWord.length;
      const children = wEl.children;
      let left = wEl.offsetLeft;
      let top = wEl.offsetTop;

      if (typedLen === 0) {
        left = wEl.offsetLeft;
        top = wEl.offsetTop;
      } else if (typedLen < children.length) {
        const nextEl = children[typedLen];
        left = wEl.offsetLeft + nextEl.offsetLeft;
        top = wEl.offsetTop + nextEl.offsetTop;
      } else {
        const lastEl = children[children.length - 1];
        left = wEl.offsetLeft + lastEl.offsetLeft + lastEl.offsetWidth;
        top = wEl.offsetTop + lastEl.offsetTop;
      }

      // Compute line height & keep current typing line comfortably on line 1-2
      const wordH = wEl.offsetHeight || 42;
      const desiredOffset = top > wordH * 1.15 ? top - wordH : 0;

      if (Math.abs(desiredOffset - this.scrollOffsetY) > 2) {
        this.scrollOffsetY = desiredOffset;
        if (!smoothScroll) {
          this.dom.wordsContainer.style.transition = 'none';
          this.dom.wordsContainer.style.transform = `translateY(${-this.scrollOffsetY}px)`;
          void this.dom.wordsContainer.offsetHeight;
          this.dom.wordsContainer.style.transition = '';
        } else {
          this.dom.wordsContainer.style.transform = `translateY(${-this.scrollOffsetY}px)`;
        }
      }

      const caretY = top - this.scrollOffsetY + wordH * 0.12;
      this.dom.caret.style.transform = `translate3d(${left}px, ${caretY}px, 0)`;
    }

    /* ----------------------------------------------------------------------
       Main 60fps Simulation & Render Loop
       ---------------------------------------------------------------------- */
    _loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;

      this._updateSimulation(dt, now);
      this._renderFrame(dt);

      requestAnimationFrame((t) => this._loop(t));
    }

    _updateSimulation(dt, now) {
      if (this.phase === 'racing') {
        this.elapsedSec = (now - this.startTimeMs) / 1000;
        if (this.goFlashTimer > 0) this.goFlashTimer = Math.max(0, this.goFlashTimer - dt);

        // Live WPM & Accuracy
        const currentCorrectChars = this._getCurrentCorrectChars();
        const mins = Math.max(this.elapsedSec / 60, 0.008);
        const rawWpm = (currentCorrectChars / 5) / mins;
        this.liveWpm = this.elapsedSec > 0.25 ? rawWpm : 0;

        const acc = this.totalKeystrokes > 0
          ? Math.round((this.correctKeystrokes / this.totalKeystrokes) * 100)
          : 100;

        // Sample WPM history for Results sparkline every 0.5s
        if (this.elapsedSec - this.lastHistorySample >= 0.5) {
          this.lastHistorySample = this.elapsedSec;
          this.wpmHistory.push({ t: this.elapsedSec, wpm: Math.round(this.liveWpm) });
        }

        // Update Nitro timer & surge bonus
        if (this.nitroActive) {
          this.nitroTimer -= dt;
          // Smooth extra forward velocity while nitro fires
          this.nitroVisualSurge = Math.min(0.065, this.nitroVisualSurge + dt * 0.045);
          if (this.nitroTimer <= 0) {
            this.nitroActive = false;
            this.nitroTimer = 0;
            this.nitroStreak = 0;
            this.playerCar.nitroActive = false;
            this.dom.nitroToast.classList.remove('show');
          }
          this._updateNitroHud();
        } else if (this.nitroVisualSurge > 0) {
          this.nitroVisualSurge = Math.max(0, this.nitroVisualSurge - dt * 0.015);
        }

        // Player progress calculation
        const isEndless = this.prefs.mode === 'time' && !this.roomRace;
        if (isEndless) {
          // Endless smooth drive proportional to characters typed + nitro surge
          const targetProg = (currentCorrectChars / 220) + this.nitroVisualSurge * 1.4;
          const prevProg = this.playerCar.progress;
          this.playerCar.progress += (targetProg - this.playerCar.progress) * Math.min(1, dt * 8);
          this.playerCar.speed = Math.max(0, ((this.playerCar.progress - prevProg) * this.trackLengthPx) / dt);

          // Countdown timer check
          const remaining = Math.max(0, this.prefs.duration - this.elapsedSec);
          this.dom.hudTimer.textContent = this._formatTime(remaining);
          if (remaining <= 0) {
            this._finishRace();
            return;
          }
        } else {
          const baseProgress = Math.min(1, currentCorrectChars / this.totalExpectedChars);
          const boostedTarget = Math.min(1, baseProgress + this.nitroVisualSurge);
          const prevProg = this.playerCar.progress;
          this.playerCar.progress += (boostedTarget - this.playerCar.progress) * Math.min(1, dt * 9);
          this.playerCar.speed = Math.max(0, ((this.playerCar.progress - prevProg) * this.trackLengthPx) / dt);

          // Record exact Ghost curve every 0.2s
          if (this.elapsedSec - this.lastGhostSample >= 0.2) {
            this.lastGhostSample = this.elapsedSec;
            this.ghostSamples.push([
              Number(this.elapsedSec.toFixed(2)),
              Number(baseProgress.toFixed(4))
            ]);
          }

          if (this._raceMode() !== 'practice') {
            this.dom.hudTimer.textContent = this._formatTime(this.elapsedSec);
          }
          this.dom.hudProgressFill.style.width = `${(baseProgress * 100).toFixed(1)}%`;
        }

        // Spin player wheels based on forward speed
        this.playerCar.wheelAngle += (this.playerCar.speed * dt) / 14;

        // Update Opponent Bots or Ghost Car
        for (const car of this.cars) {
          if (car.id === 'player') continue;

          if (car.isRemote) {
            // Other players: glide smoothly toward the latest position from the server
            const prev = car.progress;
            const target = car.finished ? Math.max(1, car.progress) : car.targetProgress;
            car.progress += (target - car.progress) * Math.min(1, dt * 6);
            car.speed = Math.max(0, ((car.progress - prev) * this.trackLengthPx) / dt);
            car.wheelAngle += (car.speed * dt) / 14;
            continue;
          }

          if (car.isGhost && this.activeGhostRecord) {
            const gProg = this._sampleGhostProgress(this.activeGhostRecord.samples, this.elapsedSec);
            const prev = car.progress;
            car.progress = gProg;
            car.speed = Math.max(0, ((car.progress - prev) * this.trackLengthPx) / dt);
            car.wheelAngle += (car.speed * dt) / 14;
            if (car.progress >= 1 && !car.finished) {
              car.finished = true;
              car.finishTime = this.activeGhostRecord.time || this.elapsedSec;
            }
          } else {
            // AI Bot organic typing cadence
            if (!car.finished) {
              const wave = 1 + Math.sin(this.elapsedSec * car.waveFreq + car.wavePhase) * 0.14;
              // Occasional short bot nitro burst for competitive excitement
              car.botNitroCooldown -= dt;
              if (car.botNitroCooldown <= 0 && car.progress > 0.15 && car.progress < 0.86) {
                car.botNitroTimer = 2.0;
                car.botNitroCooldown = 14 + Math.random() * 12;
                car.nitroActive = true;
              }
              let boostMult = 1;
              if (car.botNitroTimer > 0) {
                car.botNitroTimer -= dt;
                boostMult = 1.28;
                if (car.botNitroTimer <= 0) car.nitroActive = false;
              }

              const charsPerSec = ((car.botBaseWpm * wave * boostMult) * 5) / 60;
              const deltaProg = (charsPerSec / this.totalExpectedChars) * dt;
              car.progress = Math.min(1, car.progress + deltaProg);
              car.speed = (deltaProg * this.trackLengthPx) / dt;
              car.wheelAngle += (car.speed * dt) / 14;

              if (car.progress >= 1) {
                car.finished = true;
                car.finishTime = this.elapsedSec;
                car.nitroActive = false;
                car.finalWpm = (this.totalExpectedChars / 5) / (this.elapsedSec / 60);
              }
            } else {
              // Coast gently after crossing finish line
              car.speed *= Math.max(0, 1 - dt * 3);
              car.progress += (car.speed * dt) / this.trackLengthPx;
              car.wheelAngle += (car.speed * dt) / 14;
            }
          }
        }

        // Compute live player rank
        this._computeRank();

        // Update HUD text
        this.dom.hudWpm.textContent = String(Math.round(this.liveWpm));
        this.dom.hudAcc.textContent = `${acc}%`;
        this.dom.hudRank.textContent = this._ordinal(this.playerRank);
        this._updateLiveCounter();
      } else if (this.phase === 'finished') {
        // Smooth coasting past the checkered line while viewing results
        for (const car of this.cars) {
          car.speed *= Math.max(0, 1 - dt * 2.4);
          car.progress += (car.speed * dt) / this.trackLengthPx;
          car.wheelAngle += (car.speed * dt) / 14;
        }
      }
    }

    _renderFrame(dt) {
      this.renderer.render(
        {
          phase: this.phase,
          cars: this.cars,
          playerProgress: this.playerCar ? this.playerCar.progress : 0,
          playerSpeed: this.playerCar ? this.playerCar.speed : 0,
          playerRank: this.playerRank,
          liveWpm: this.liveWpm,
          nitroStreak: this.nitroStreak,
          nitroThreshold: NITRO_THRESHOLD,
          nitroActive: this.nitroActive,
          nitroTimer: this.nitroTimer,
          nitroDuration: NITRO_DURATION,
          goFlashTimer: this.goFlashTimer,
          trackLengthPx: this.trackLengthPx,
          endless: this.prefs.mode === 'time' && !this.roomRace,
          roomWaiting: !!this.roomRace && this.phase === 'ready'
        },
        dt
      );
    }

    _getCurrentCorrectChars() {
      const targetWord = this.words[this.wordIdx] || '';
      let partial = 0;
      const len = Math.min(this.typedInWord.length, targetWord.length);
      for (let i = 0; i < len; i++) {
        if (this.typedInWord[i] === targetWord[i]) partial++;
      }
      return this.completedChars + partial;
    }

    _sampleGhostProgress(samples, t) {
      if (!samples || samples.length === 0) return 0;
      if (t <= samples[0][0]) return samples[0][1];
      const last = samples[samples.length - 1];
      if (t >= last[0]) return last[1];

      for (let i = 1; i < samples.length; i++) {
        if (samples[i][0] >= t) {
          const [t0, p0] = samples[i - 1];
          const [t1, p1] = samples[i];
          const frac = t1 > t0 ? (t - t0) / (t1 - t0) : 0;
          return p0 + (p1 - p0) * frac;
        }
      }
      return last[1];
    }

    _computeRank() {
      if (this.cars.length <= 1) {
        this.playerRank = 1;
        return;
      }
      let ahead = 0;
      for (const c of this.cars) {
        if (c.id === 'player') continue;
        if (c.finished && !this.playerCar.finished) {
          ahead++;
        } else if (c.finished && this.playerCar.finished) {
          if (c.finishTime < this.playerCar.finishTime) ahead++;
        } else if (c.progress > this.playerCar.progress + 0.0005) {
          ahead++;
        }
      }
      this.playerRank = ahead + 1;
    }

    /* ----------------------------------------------------------------------
       Finish Race & Populate Nitro Type Race Results Screen
       ---------------------------------------------------------------------- */
    _finishRace() {
      if (this.phase === 'finished') return;
      this.phase = 'finished';
      if (this.dom.mtLive) this.dom.mtLive.classList.remove('show');
      this.dom.hiddenInput.blur();
      this.dom.focusOverlay.classList.add('hidden');
      this.dom.nitroToast.classList.remove('show');
      this.sound.finishChime();

      const finalTime = (this.prefs.mode === 'time' && !this.roomRace)
        ? this.prefs.duration
        : Math.max(0.2, (performance.now() - this.startTimeMs) / 1000);

      const finalCorrectChars = this._getCurrentCorrectChars();
      const finalWpm = (finalCorrectChars / 5) / (finalTime / 60);
      const finalAcc = this.totalKeystrokes > 0
        ? (this.correctKeystrokes / this.totalKeystrokes) * 100
        : 100;

      this.liveWpm = finalWpm;
      this.wpmHistory.push({ t: finalTime, wpm: Math.round(finalWpm) });

      this.playerCar.finished = true;
      this.playerCar.finishTime = finalTime;
      this.playerCar.finalWpm = finalWpm;
      if (this.prefs.mode !== 'time' || this.roomRace) {
        this.playerCar.progress = 1;
      }

      // Compute final rank
      this._computeRank();

      // Estimate finish time for any bots still on track
      for (const c of this.cars) {
        if (c.id === 'player' || c.isRemote) continue;
        if (!c.finished) {
          if (c.isGhost && this.activeGhostRecord) {
            c.finishTime = this.activeGhostRecord.time;
            c.finalWpm = this.activeGhostRecord.wpm;
          } else {
            const remFrac = Math.max(0.01, 1 - c.progress);
            const charsPerSec = ((c.botBaseWpm || 50) * 5) / 60;
            c.finishTime = finalTime + (remFrac * this.totalExpectedChars) / charsPerSec;
            c.finalWpm = c.botBaseWpm || 50;
          }
        }
      }

      // Save career PB & Ghost record in localStorage
      this.stats.totalRaces++;
      if (this.playerRank === 1 && (this.roomRace || this.prefs.mode === 'bots' || this.prefs.mode === 'ghost')) {
        this.stats.wins++;
      }

      let isNewPb = false;
      if (finalWpm > this.stats.bestWpm && finalAcc >= 75) {
        this.stats.bestWpm = Number(finalWpm.toFixed(1));
        isNewPb = true;
      }
      saveJson(STORAGE_KEY_STATS, this.stats);
      this._updatePbDisplay();

      // Save ghost curve if non-endless mode and faster than previous ghost
      let ghostUpdated = false;
      if (this.prefs.mode !== 'time' && !this.roomRace) {
        this.ghostSamples.push([Number(finalTime.toFixed(2)), 1]);
        const key = this._getGhostKey();
        const prev = this.ghosts[key];
        if (!prev || finalWpm > prev.wpm) {
          this.ghosts[key] = {
            wpm: Number(finalWpm.toFixed(1)),
            time: Number(finalTime.toFixed(2)),
            samples: this.ghostSamples
          };
          ghostUpdated = true;
        }
        if (!this.ghosts._overall || finalWpm > this.ghosts._overall.wpm) {
          this.ghosts._overall = {
            wpm: Number(finalWpm.toFixed(1)),
            time: Number(finalTime.toFixed(2)),
            samples: this.ghostSamples
          };
        }
        saveJson(STORAGE_KEY_GHOSTS, this.ghosts);
      }

      // Populate Results Card
      const totalRacers = this.cars.length;
      this.dom.resPlaced.textContent = totalRacers > 1
        ? `${this.playerRank}/${totalRacers}`
        : (this._raceMode() === 'time' ? `${this.prefs.duration}s` : 'DONE');

      this.dom.resTime.textContent = this._formatTimeDetailed(finalTime);
      this.dom.resWpm.innerHTML = `${finalWpm.toFixed(1)} <small>WPM</small>`;
      this.dom.resAcc.textContent = `${finalAcc.toFixed(1)}%`;

      this.dom.resNitroUsed.textContent = `Nitro Boosts: ${this.nitroUsedCount}`;
      this.dom.resWordsTyped.textContent = `Words: ${this.completedWords}`;
      this.dom.resNewPb.classList.toggle('hidden', !isNewPb);
      this.dom.resGhostSaved.classList.toggle('hidden', !ghostUpdated);

      // Standings list sorted by finish time
      const ranked = [...this.cars].sort((a, b) => (a.finishTime || 999) - (b.finishTime || 999));
      this.dom.standingsList.innerHTML = ranked
        .map((car, idx) => {
          const isYou = car.id === 'player';
          return `
            <div class="standing-row ${isYou ? 'is-you' : ''}">
              <span class="st-rank">#${idx + 1}</span>
              <span class="st-car-swatch">${TCR.createMiniCarSvg(car)}</span>
              <span class="st-name">${isYou ? `${this.playerName || 'You'} (you)` : car.name}</span>
              <span class="st-wpm">${Math.round(car.finalWpm)} WPM</span>
              <span class="st-time">${this._formatTime(car.finishTime || finalTime)}</span>
            </div>
          `;
        })
        .join('');

      this.dom.resultsBackdrop.classList.remove('hidden');
      this._drawWpmChart();

      if (this.roomRace && this.roomHooks && this.roomHooks.onFinish) {
        this.roomHooks.onFinish({ wpm: finalWpm, acc: finalAcc, time: finalTime });
      }
    }

    _drawWpmChart() {
      const canvas = this.dom.wpmChartCanvas;
      const ctx = canvas.getContext('2d');
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const W = Math.max(240, rect.width || 320);
      const H = Math.max(120, rect.height || 145);

      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const pts = this.wpmHistory.length >= 2
        ? this.wpmHistory
        : [{ t: 0, wpm: 0 }, { t: 1, wpm: Math.round(this.liveWpm) }];

      const padL = 32, padR = 12, padT = 14, padB = 22;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;

      const maxT = Math.max(1, pts[pts.length - 1].t);
      const maxWpm = Math.max(40, Math.ceil((Math.max(...pts.map((p) => p.wpm)) + 10) / 20) * 20);

      // Grid lines
      ctx.strokeStyle = '#E0E6E5';
      ctx.lineWidth = 1;
      ctx.fillStyle = '#757F82';
      ctx.font = '600 10px "Roboto Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      for (let i = 0; i <= 3; i++) {
        const y = padT + (plotH * i) / 3;
        const val = Math.round(maxWpm * (1 - i / 3));
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(W - padR, y);
        ctx.stroke();
        ctx.fillText(String(val), padL - 6, y);
      }

      // Area gradient fill under WPM curve
      const areaGrad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
      areaGrad.addColorStop(0, 'rgba(31, 143, 138, 0.34)');
      areaGrad.addColorStop(1, 'rgba(31, 143, 138, 0.02)');

      ctx.beginPath();
      pts.forEach((p, idx) => {
        const x = padL + (p.t / maxT) * plotW;
        const y = padT + plotH - (p.wpm / maxWpm) * plotH;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.lineTo(padL + plotW, padT + plotH);
      ctx.lineTo(padL, padT + plotH);
      ctx.closePath();
      ctx.fillStyle = areaGrad;
      ctx.fill();

      // Main WPM line
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const x = padL + (p.t / maxT) * plotW;
        const y = padT + plotH - (p.wpm / maxWpm) * plotH;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = '#1B8FA0';
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // End point dot
      const last = pts[pts.length - 1];
      const lx = padL + (last.t / maxT) * plotW;
      const ly = padT + plotH - (last.wpm / maxWpm) * plotH;
      ctx.fillStyle = '#C8283A';
      ctx.beginPath();
      ctx.arc(lx, ly, 4, 0, Math.PI * 2);
      ctx.fill();

      // X-axis labels
      ctx.fillStyle = '#757F82';
      ctx.textAlign = 'left';
      ctx.fillText('0s', padL, H - 8);
      ctx.textAlign = 'right';
      ctx.fillText(`${maxT.toFixed(1)}s`, W - padR, H - 8);
    }

    _formatTime(sec) {
      const s = Math.max(0, sec);
      const mins = Math.floor(s / 60);
      const rem = s % 60;
      const whole = Math.floor(rem);
      const tenths = Math.floor((rem - whole) * 10);
      return `${mins}:${String(whole).padStart(2, '0')}.${tenths}`;
    }

    _formatTimeDetailed(sec) {
      const s = Math.max(0, sec);
      const mins = Math.floor(s / 60);
      const rem = s % 60;
      return `${mins}:${rem.toFixed(2).padStart(5, '0')}`;
    }

    _ordinal(n) {
      const s = ['th', 'st', 'nd', 'rd'];
      const v = n % 100;
      return n + (s[(v - 20) % 10] || s[v] || s[0]);
    }
  }

  // Visit counter in the top-right corner
  function loadVisitCount() {
    const totalEl = document.getElementById('visitTotal');
    const todayEl = document.getElementById('visitToday');
    if (!totalEl) return;
    fetch('api/visits', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(v => {
        totalEl.textContent = Number(v.total || 0).toLocaleString();
        const t = Number(v.today || 0).toLocaleString();
        if (todayEl) todayEl.textContent = '(' + t + ' today)';
        const chip = document.getElementById('visitChip');
        if (chip) chip.title = 'Total visits: ' + totalEl.textContent + ' · Today: ' + t;
      })
      .catch(() => {
        const chip = document.getElementById('visitChip');
        if (chip) chip.style.display = 'none';
      });
  }

  window.addEventListener('DOMContentLoaded', () => {
    loadVisitCount();
    global.tcrApp = new TypingCarRacingApp();
  });
})(window);
