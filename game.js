/**
 * PAC-PULSE — Moteur de jeu Arcade 60 FPS (Canvas HiDPI, IA Fantômes authentique, FX Néon)
 */
(() => {
  'use strict';

  const COLS = 19;
  const ROWS = 21;
  const TILE = 28; // Taille logique d'une tuile (532 x 588 logique, mis à l'échelle HiDPI)
  const LOGICAL_W = COLS * TILE;
  const LOGICAL_H = ROWS * TILE;

  const DIRS = {
    NONE:  { x: 0,  y: 0,  name: 'NONE' },
    UP:    { x: 0,  y: -1, name: 'UP' },
    DOWN:  { x: 0,  y: 1,  name: 'DOWN' },
    LEFT:  { x: -1, y: 0,  name: 'LEFT' },
    RIGHT: { x: 1,  y: 0,  name: 'RIGHT' }
  };

  const ALL_DIRS = [DIRS.UP, DIRS.LEFT, DIRS.DOWN, DIRS.RIGHT];

  const GHOST_DEFS = [
    { id: 'blinky', name: 'Blinky', color: '#FF2E54', glow: 'rgba(255,46,84,0.65)', scatter: { x: 17, y: 1 },  start: { x: 9.5,  y: 7.5 }, inHouse: false, delayMult: 0 },
    { id: 'pinky',  name: 'Pinky',  color: '#FF66B2', glow: 'rgba(255,102,178,0.65)', scatter: { x: 1,  y: 1 },  start: { x: 9.5,  y: 9.5 }, inHouse: true,  delayMult: 0.45 },
    { id: 'inky',   name: 'Inky',   color: '#00E5FF', glow: 'rgba(0,229,255,0.65)',  scatter: { x: 17, y: 19 }, start: { x: 8.5,  y: 9.5 }, inHouse: true,  delayMult: 1.0 },
    { id: 'clyde',  name: 'Clyde',  color: '#FF9100', glow: 'rgba(255,145,0,0.65)',  scatter: { x: 1,  y: 19 }, start: { x: 10.5, y: 9.5 }, inHouse: true,  delayMult: 1.65 }
  ];

  class PacPulseGame {
    constructor() {
      this.canvas = document.getElementById('gameCanvas');
      this.ctx = this.canvas.getContext('2d');
      this.sound = new window.SoundEngine();

      // Éléments HUD & Overlays
      this.elScore = document.getElementById('hudScore');
      this.elBest = document.getElementById('hudBest');
      this.elLevel = document.getElementById('hudLevel');
      this.elTheme = document.getElementById('hudTheme');
      this.elLives = document.getElementById('hudLives');
      this.elProgress = document.getElementById('levelProgressFill');
      this.elPowerWrap = document.getElementById('powerBarWrap');
      this.elPowerFill = document.getElementById('powerBarFill');
      this.elStage = document.getElementById('stageCard');

      this.overlay = document.getElementById('gameOverlay');
      this.ovBadge = document.getElementById('ovBadge');
      this.ovTitle = document.getElementById('ovTitle');
      this.ovDesc = document.getElementById('ovDesc');
      this.ovStats = document.getElementById('ovStats');
      this.ovPrimaryBtn = document.getElementById('ovPrimaryBtn');
      this.ovSecondaryBtn = document.getElementById('ovSecondaryBtn');

      this.btnPause = document.getElementById('btnPause');
      this.btnMute = document.getElementById('btnMute');
      this.btnMusic = document.getElementById('btnMusic');
      this.btnInstall = document.getElementById('btnInstall');

      // État global
      this.state = 'title'; // 'title' | 'ready' | 'playing' | 'paused' | 'dying' | 'levelclear' | 'gameover'
      this.score = 0;
      this.highScore = this._loadNumber('pacpulse_best', 0);
      this.maxLevel = this._loadNumber('pacpulse_maxlvl', 1);
      this.lives = 3;
      this.extraLifeAwarded = false;
      this.levelNumber = 1;
      this.levelCfg = window.getLevelConfig(1);

      // Grille et entités
      this.grid = [];
      this.totalPellets = 0;
      this.eatenPellets = 0;
      this.ghostsEatenLevel = 0;
      this.ghostsEatenTotal = 0;
      this.pelletStreak = 0;
      this.streakTimer = 0;

      this.pac = null;
      this.ghosts = [];
      this.fruit = null;
      this.fruitSpawnsDone = 0;

      // Timers & Modes
      this.stateTimer = 0;
      this.frightTimer = 0;
      this.frightCombo = 0;
      this.waveTimer = 0;
      this.waveIndex = 0;
      this.isScatter = true;
      this.hitStop = 0;
      this.shakeTime = 0;
      this.shakeMag = 0;
      this.clock = 0;

      // Effets visuels
      this.particles = [];
      this.rings = [];
      this.popups = [];
      this.trail = [];
      this.mazeCache = null;

      // Tactile
      this.touchStart = null;
      this.deferredInstall = null;

      this._setupCanvas();
      this._bindEvents();
      this._loadLevel(1, true);
      this._updateAudioButtons();
      this._showOverlay('title');

      this.lastTs = performance.now();
      requestAnimationFrame((ts) => this._loop(ts));
    }

    _loadNumber(key, fallback) {
      try {
        const v = Number(localStorage.getItem(key));
        return Number.isFinite(v) && v > 0 ? v : fallback;
      } catch (_) {
        return fallback;
      }
    }

    _saveNumber(key, val) {
      try { localStorage.setItem(key, String(val)); } catch (_) {}
    }

    _setupCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.dpr = dpr;
      this.canvas.width = Math.round(LOGICAL_W * dpr);
      this.canvas.height = Math.round(LOGICAL_H * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    _bindEvents() {
      window.addEventListener('resize', () => {
        this._setupCanvas();
        this._buildMazeCache();
      });

      // Clavier (Flèches + WASD + ZQSD AZERTY)
      window.addEventListener('keydown', (e) => {
        const code = e.code;
        const key = e.key.toLowerCase();

        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
          e.preventDefault();
        }

        if (code === 'ArrowUp' || key === 'w' || key === 'z') this._queueDirection(DIRS.UP);
        else if (code === 'ArrowDown' || key === 's') this._queueDirection(DIRS.DOWN);
        else if (code === 'ArrowLeft' || key === 'a' || key === 'q') this._queueDirection(DIRS.LEFT);
        else if (code === 'ArrowRight' || key === 'd') this._queueDirection(DIRS.RIGHT);
        else if (code === 'Space' || key === 'p') {
          if (this.state === 'playing' || this.state === 'paused') {
            this.togglePause();
          } else if (this.state === 'title' || this.state === 'gameover') {
            this.startNewGame();
          } else if (this.state === 'levelclear') {
            this.advanceNextLevel();
          }
        } else if (code === 'Enter') {
          if (this.state === 'title' || this.state === 'gameover') this.startNewGame();
          else if (this.state === 'paused') this.togglePause();
          else if (this.state === 'levelclear') this.advanceNextLevel();
        } else if (key === 'm') {
          this.sound.toggleMute();
          this._updateAudioButtons();
        }
      });

      // Swipe tactile ultra-réactif sur le plateau
      const stageTarget = this.canvas;
      stageTarget.addEventListener('touchstart', (e) => {
        if (!e.touches.length) return;
        e.preventDefault();
        const t = e.touches[0];
        this.touchStart = { x: t.clientX, y: t.clientY };
        this.sound.init();
      }, { passive: false });

      stageTarget.addEventListener('touchmove', (e) => {
        if (!this.touchStart || !e.touches.length) return;
        e.preventDefault();
        const t = e.touches[0];
        const dx = t.clientX - this.touchStart.x;
        const dy = t.clientY - this.touchStart.y;
        const threshold = 10;
        if (Math.hypot(dx, dy) >= threshold) {
          if (Math.abs(dx) > Math.abs(dy)) {
            this._queueDirection(dx > 0 ? DIRS.RIGHT : DIRS.LEFT);
          } else {
            this._queueDirection(dy > 0 ? DIRS.DOWN : DIRS.UP);
          }
          // Réinitialise le point d'ancrage pour enchaîner les virages instantanément
          this.touchStart = { x: t.clientX, y: t.clientY };
        }
      }, { passive: false });

      stageTarget.addEventListener('touchend', () => {
        this.touchStart = null;
      }, { passive: true });

      // D-Pad tactile
      document.querySelectorAll('[data-dir]').forEach((btn) => {
        const dirName = btn.getAttribute('data-dir');
        const dir = DIRS[dirName];
        const trigger = (ev) => {
          ev.preventDefault();
          this.sound.init();
          this._queueDirection(dir);
          btn.classList.add('is-pressed');
          setTimeout(() => btn.classList.remove('is-pressed'), 120);
        };
        btn.addEventListener('pointerdown', trigger);
      });

      // Boutons HUD
      this.btnPause.addEventListener('click', () => {
        this.sound.init();
        if (this.state === 'playing' || this.state === 'paused') {
          this.togglePause();
        }
      });

      this.btnMute.addEventListener('click', () => {
        this.sound.toggleMute();
        this._updateAudioButtons();
      });

      this.btnMusic.addEventListener('click', () => {
        this.sound.toggleMusic();
        this._updateAudioButtons();
      });

      // Boutons Overlay
      this.ovPrimaryBtn.addEventListener('click', () => {
        this.sound.init();
        this.sound.playUiClick();
        if (this.state === 'title' || this.state === 'gameover') {
          this.startNewGame();
        } else if (this.state === 'paused') {
          this.togglePause();
        } else if (this.state === 'levelclear') {
          this.advanceNextLevel();
        }
      });

      this.ovSecondaryBtn.addEventListener('click', () => {
        this.sound.init();
        this.sound.playUiClick();
        this.startNewGame();
      });

      // Gestion installation PWA
      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        this.deferredInstall = e;
        if (this.btnInstall) this.btnInstall.hidden = false;
      });

      window.addEventListener('appinstalled', () => {
        this.deferredInstall = null;
        if (this.btnInstall) this.btnInstall.hidden = true;
      });

      if (this.btnInstall) {
        // Afficher aussi sur iOS Safari si pas encore en mode standalone
        const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
        const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
        if (isIos && !isStandalone) {
          this.btnInstall.hidden = false;
        }
        this.btnInstall.addEventListener('click', async () => {
          this.sound.init();
          this.sound.playUiClick();
          if (this.deferredInstall) {
            this.deferredInstall.prompt();
            await this.deferredInstall.userChoice;
            this.deferredInstall = null;
            this.btnInstall.hidden = true;
          } else {
            this._showInstallTip();
          }
        });
      }
    }

    _showInstallTip() {
      const tip = document.getElementById('installToast');
      if (!tip) return;
      tip.classList.add('visible');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => tip.classList.remove('visible'), 5200);
    }

    _updateAudioButtons() {
      if (this.btnMute) {
        this.btnMute.classList.toggle('is-off', this.sound.muted);
        this.btnMute.setAttribute('aria-label', this.sound.muted ? 'Activer le son' : 'Couper le son');
        this.btnMute.title = this.sound.muted ? 'Son coupé (M)' : 'Son actif (M)';
      }
      if (this.btnMusic) {
        this.btnMusic.classList.toggle('is-off', !this.sound.musicEnabled || this.sound.muted);
        this.btnMusic.title = this.sound.musicEnabled ? 'Ambiance active' : 'Ambiance coupée';
      }
    }

    _queueDirection(dir) {
      if (!dir || dir === DIRS.NONE) return;
      if (this.state === 'title') {
        this.startNewGame();
        this.pac.nextDir = dir;
        return;
      }
      if (this.pac) {
        this.pac.nextDir = dir;
        if (this.state === 'ready' && this.stateTimer < 0.45) {
          this.state = 'playing';
        }
      }
    }

    startNewGame() {
      this.sound.init();
      this.score = 0;
      this.lives = 3;
      this.extraLifeAwarded = false;
      this.ghostsEatenTotal = 0;
      this.particles = [];
      this.rings = [];
      this.popups = [];
      this.trail = [];
      this._loadLevel(1, false);
      this._hideOverlay();
      this.state = 'ready';
      this.stateTimer = 0.55;
      this.sound.playLevelStart();
      this._updateHUD();
    }

    advanceNextLevel() {
      this.sound.init();
      this.levelNumber += 1;
      if (this.levelNumber > this.maxLevel) {
        this.maxLevel = this.levelNumber;
        this._saveNumber('pacpulse_maxlvl', this.maxLevel);
      }
      this._loadLevel(this.levelNumber, false);
      this._hideOverlay();
      this.state = 'ready';
      this.stateTimer = 0.55;
      this.sound.playLevelStart();
      this._updateHUD();
    }

    togglePause() {
      if (this.state === 'playing') {
        this.state = 'paused';
        this.sound.playUiClick();
        this._showOverlay('paused');
      } else if (this.state === 'paused') {
        this.state = 'playing';
        this.sound.playUiClick();
        this._hideOverlay();
      }
    }

    _loadLevel(num, isPreview) {
      this.levelNumber = num;
      this.levelCfg = window.getLevelConfig(num);
      const rawMap = this.levelCfg.theme.map;

      this.grid = [];
      this.totalPellets = 0;
      this.eatenPellets = 0;
      this.ghostsEatenLevel = 0;
      this.pelletStreak = 0;
      this.fruit = null;
      this.fruitSpawnsDone = 0;
      this.pacSpawn = { x: 9.5, y: 15.5 };
      this.fruitPos = { x: 9.5, y: 11.5 };

      for (let r = 0; r < ROWS; r++) {
        const row = [];
        for (let c = 0; c < COLS; c++) {
          const ch = rawMap[r][c];
          if (ch === '.') this.totalPellets++;
          if (ch === 'o') this.totalPellets++;
          if (ch === 'P') this.pacSpawn = { x: c + 0.5, y: r + 0.5 };
          if (ch === 'F') this.fruitPos = { x: c + 0.5, y: r + 0.5 };
          row.push(ch === 'P' || ch === 'F' ? ' ' : ch);
        }
        this.grid.push(row);
      }

      // Mise à jour dynamique des variables CSS d'accentuation du niveau
      const t = this.levelCfg.theme;
      document.documentElement.style.setProperty('--level-accent', t.accent);
      document.documentElement.style.setProperty('--level-glow', t.bgGlow);
      document.documentElement.style.setProperty('--level-power', t.power);

      this._resetActors();
      this._buildMazeCache();
      if (!isPreview) this._updateHUD();
    }

    _resetActors() {
      this.pac = {
        x: this.pacSpawn.x,
        y: this.pacSpawn.y,
        dir: DIRS.LEFT,
        nextDir: DIRS.LEFT,
        angle: Math.PI,
        mouthPhase: 0,
        deathAnim: 0
      };

      this.frightTimer = 0;
      this.frightCombo = 0;
      this.waveTimer = 0;
      this.waveIndex = 0;
      this.isScatter = true;
      this.trail = [];

      const delayBase = this.levelCfg.releaseDelay;
      this.ghosts = GHOST_DEFS.map((def) => ({
        ...def,
        x: def.start.x,
        y: def.start.y,
        dir: def.inHouse ? DIRS.UP : DIRS.LEFT,
        mode: def.inHouse ? 'house' : 'normal', // 'house' | 'exiting' | 'normal' | 'frightened' | 'eaten'
        releaseTimer: def.delayMult * delayBase,
        bobPhase: Math.random() * Math.PI * 2,
        lastDecisionTile: ''
      }));
    }

    /**
     * Pré-rendu haute qualité du labyrinthe (murs néon doubles + lueur ambiante + porte laser)
     */
    _buildMazeCache() {
      const off = document.createElement('canvas');
      off.width = Math.round(LOGICAL_W * this.dpr);
      off.height = Math.round(LOGICAL_H * this.dpr);
      const ctx = off.getContext('2d');
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      const t = this.levelCfg.theme;

      // Fond nuit profonde avec halo radial subtil centré
      ctx.fillStyle = '#070B14';
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      const bgGrad = ctx.createRadialGradient(
        LOGICAL_W * 0.5, LOGICAL_H * 0.45, 24,
        LOGICAL_W * 0.5, LOGICAL_H * 0.45, LOGICAL_W * 0.72
      );
      bgGrad.addColorStop(0, t.bgGlow);
      bgGrad.addColorStop(1, 'rgba(7, 11, 20, 0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      const isWall = (r, c) => {
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
        return this.grid[r][c] === '#';
      };

      // 1. Remplissage vitré doux à l'intérieur des murs
      ctx.fillStyle = t.wallFill;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (!isWall(r, c)) continue;
          const x = c * TILE;
          const y = r * TILE;
          const pad = 2.5;
          const l = isWall(r, c - 1) ? 0 : pad;
          const ri = isWall(r, c + 1) ? 0 : pad;
          const u = isWall(r - 1, c) ? 0 : pad;
          const d = isWall(r + 1, c) ? 0 : pad;
          this._roundRect(ctx, x + l, y + u, TILE - l - ri, TILE - u - d, 5);
          ctx.fill();
        }
      }

      // 2. Contours néon continus (uniquement sur les bords exposés aux couloirs)
      const strokeWalls = (color, width, blur) => {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (blur > 0) {
          ctx.shadowColor = t.wallGlow;
          ctx.shadowBlur = blur;
        }
        ctx.beginPath();

        const inset = 3.2;
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (!isWall(r, c)) continue;
            const x0 = c * TILE;
            const y0 = r * TILE;
            const x1 = x0 + TILE;
            const y1 = y0 + TILE;

            const up = isWall(r - 1, c);
            const dn = isWall(r + 1, c);
            const lt = isWall(r, c - 1);
            const rt = isWall(r, c + 1);

            if (!up) {
              ctx.moveTo(lt ? x0 : x0 + inset, y0 + inset);
              ctx.lineTo(rt ? x1 : x1 - inset, y0 + inset);
            }
            if (!dn) {
              ctx.moveTo(lt ? x0 : x0 + inset, y1 - inset);
              ctx.lineTo(rt ? x1 : x1 - inset, y1 - inset);
            }
            if (!lt) {
              ctx.moveTo(x0 + inset, up ? y0 : y0 + inset);
              ctx.lineTo(x0 + inset, dn ? y1 : y1 - inset);
            }
            if (!rt) {
              ctx.moveTo(x1 - inset, up ? y0 : y0 + inset);
              ctx.lineTo(x1 - inset, dn ? y1 : y1 - inset);
            }
          }
        }
        ctx.stroke();
        ctx.restore();
      };

      // Halo externe + tube principal + cœur brillant
      strokeWalls(t.wallStroke, 3.6, 12);
      strokeWalls(t.wallCore, 1.35, 0);

      // 3. Porte laser de la maison des fantômes
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (this.grid[r][c] === '=') {
            const x = c * TILE;
            const y = r * TILE + TILE * 0.5;
            ctx.save();
            ctx.strokeStyle = '#FF66B2';
            ctx.shadowColor = '#FF66B2';
            ctx.shadowBlur = 10;
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(x + 2, y);
            ctx.lineTo(x + TILE - 2, y);
            ctx.stroke();
            ctx.strokeStyle = '#FFE3F1';
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // 4. Indicateurs subtils des portails latéraux (ligne 9)
      const py = 9.5 * TILE;
      [4, LOGICAL_W - 4].forEach((px, idx) => {
        const g = ctx.createRadialGradient(px, py, 1, px, py, 20);
        g.addColorStop(0, t.accent);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.globalAlpha = 0.25;
        ctx.fillRect(idx === 0 ? 0 : LOGICAL_W - 22, py - 18, 22, 36);
        ctx.globalAlpha = 1;
      });

      this.mazeCache = off;
    }

    _roundRect(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    }

    _isWalkableForPac(col, row) {
      if (row === 9 && (col < 0 || col >= COLS)) return true;
      if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return false;
      const ch = this.grid[row][col];
      return ch !== '#' && ch !== '=' && ch !== 'G';
    }

    _isWalkableForGhost(col, row, allowGate = false) {
      if (row === 9 && (col < 0 || col >= COLS)) return true;
      if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return false;
      const ch = this.grid[row][col];
      if (ch === '#') return false;
      if (ch === '=' || ch === 'G') return allowGate;
      return true;
    }

    _addScore(pts, x, y, color = '#FFFFFF', label = null) {
      this.score += pts;
      if (this.score > this.highScore) {
        this.highScore = this.score;
        this._saveNumber('pacpulse_best', this.highScore);
      }
      if (!this.extraLifeAwarded && this.score >= 10000) {
        this.extraLifeAwarded = true;
        this.lives = Math.min(5, this.lives + 1);
        this.sound.playExtraLife();
        this._spawnPopup(this.pac.x * TILE, (this.pac.y - 0.8) * TILE, '+1 VIE !', '#00E676', 17);
        this._spawnRing(this.pac.x * TILE, this.pac.y * TILE, '#00E676', 58);
      }
      if (x !== undefined && y !== undefined) {
        this._spawnPopup(x, y, label || `+${pts}`, color, pts >= 400 ? 17 : 13);
      }
      this._updateHUD();
    }

    _spawnParticles(x, y, color, count = 12, speed = 115, size = 3.2) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.35 + Math.random() * 0.85);
        this.particles.push({
          x, y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          life: 0.32 + Math.random() * 0.34,
          maxLife: 0.66,
          size: size * (0.6 + Math.random() * 0.7),
          color
        });
      }
    }

    _spawnRing(x, y, color, maxR = 46) {
      this.rings.push({ x, y, r: 4, maxR, life: 0.42, maxLife: 0.42, color });
    }

    _spawnPopup(x, y, text, color = '#FFD400', size = 14) {
      this.popups.push({ x, y, text, color, size, life: 0.95, maxLife: 0.95 });
    }

    _triggerShake(mag = 5, duration = 0.22) {
      this.shakeMag = Math.max(this.shakeMag, mag);
      this.shakeTime = Math.max(this.shakeTime, duration);
    }

    _loop(ts) {
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = Math.min(rawDt, 0.05);
      this.clock += dt;

      this._update(dt);
      this._render();

      requestAnimationFrame((t) => this._loop(t));
    }

    _update(dt) {
      this._updateFX(dt);

      if (this.hitStop > 0) {
        this.hitStop = Math.max(0, this.hitStop - dt);
        return;
      }

      if (this.state === 'ready') {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.state = 'playing';
        }
        return;
      }

      if (this.state === 'dying') {
        this.pac.deathAnim += dt * 1.75;
        if (this.pac.deathAnim >= 1.15) {
          this.lives -= 1;
          this._updateHUD();
          if (this.lives <= 0) {
            this.state = 'gameover';
            this._showOverlay('gameover');
          } else {
            this._resetActors();
            this.state = 'ready';
            this.stateTimer = 0.5;
          }
        }
        return;
      }

      if (this.state !== 'playing') return;

      // Ambiance dynamique
      const remainingRatio = Math.max(0, (this.totalPellets - this.eatenPellets) / Math.max(1, this.totalPellets));
      this.sound.updateAmbience(dt, {
        playing: true,
        frightened: this.frightTimer > 0,
        remainingRatio
      });

      // Timers streak & vagues scatter/chase
      if (this.streakTimer > 0) {
        this.streakTimer -= dt;
        if (this.streakTimer <= 0) this.pelletStreak = 0;
      }

      if (this.frightTimer > 0) {
        this.frightTimer = Math.max(0, this.frightTimer - dt);
        if (this.frightTimer === 0) {
          this.ghosts.forEach((g) => {
            if (g.mode === 'frightened') g.mode = 'normal';
          });
        }
        this._updatePowerBar();
      } else {
        if (this.elPowerWrap && !this.elPowerWrap.hidden) {
          this.elPowerWrap.hidden = true;
        }
        const waveDurations = [
          7 * this.levelCfg.scatterScale, 20,
          7 * this.levelCfg.scatterScale, 20,
          5 * this.levelCfg.scatterScale, 20,
          5 * this.levelCfg.scatterScale, 9999
        ];
        this.waveTimer += dt;
        if (this.waveTimer >= waveDurations[this.waveIndex]) {
          this.waveTimer = 0;
          this.waveIndex = Math.min(waveDurations.length - 1, this.waveIndex + 1);
          this.isScatter = this.waveIndex % 2 === 0;
          // Inversion subtile des fantômes lors du changement de vague
          this.ghosts.forEach((g) => {
            if (g.mode === 'normal') {
              g.dir = { x: -g.dir.x, y: -g.dir.y, name: 'REV' };
              g.lastDecisionTile = '';
            }
          });
        }
      }

      // Fruit bonus
      if (this.fruit) {
        this.fruit.timer -= dt;
        if (this.fruit.timer <= 0) this.fruit = null;
      }

      this._updatePac(dt);
      this._updateGhosts(dt);
      this._checkCollisions();
    }

    _updatePac(dt) {
      const p = this.pac;
      const speed = this.levelCfg.pacSpeed * (this.frightTimer > 0 ? 1.09 : 1.0);
      const step = speed * dt;

      // Inversion instantanée autorisée à tout moment
      if (p.nextDir !== DIRS.NONE && p.nextDir.x === -p.dir.x && p.nextDir.y === -p.dir.y) {
        p.dir = p.nextDir;
      }

      const col = Math.floor(p.x);
      const row = Math.floor(p.y);
      const cx = col + 0.5;
      const cy = row + 0.5;
      const distToCenter = Math.hypot(p.x - cx, p.y - cy);

      // Virage arcade ultra-réactif (large fenêtre corner-cutting de 0.40 tuile)
      if (p.nextDir !== DIRS.NONE && (p.nextDir.x !== p.dir.x || p.nextDir.y !== p.dir.y)) {
        if (distToCenter <= Math.max(0.40, step * 1.8)) {
          if (this._isWalkableForPac(col + p.nextDir.x, row + p.nextDir.y)) {
            p.x = cx;
            p.y = cy;
            p.dir = p.nextDir;
          }
        }
      }

      // Déplacement sur l'axe actuel (recalcule la tuile si virage effectué)
      if (p.dir !== DIRS.NONE) {
        const curCol = Math.floor(p.x);
        const curRow = Math.floor(p.y);
        const curCx = curCol + 0.5;
        const curCy = curRow + 0.5;
        const nextX = p.x + p.dir.x * step;
        const nextY = p.y + p.dir.y * step;

        const targetCol = curCol + p.dir.x;
        const targetRow = curRow + p.dir.y;
        const blockedAhead = !this._isWalkableForPac(targetCol, targetRow);

        let moved = false;
        if (blockedAhead) {
          if (p.dir.x > 0 && nextX >= curCx) { p.x = curCx; }
          else if (p.dir.x < 0 && nextX <= curCx) { p.x = curCx; }
          else if (p.dir.y > 0 && nextY >= curCy) { p.y = curCy; }
          else if (p.dir.y < 0 && nextY <= curCy) { p.y = curCy; }
          else { p.x = nextX; p.y = nextY; moved = true; }
        } else {
          p.x = nextX;
          p.y = nextY;
          moved = true;
          // Auto-alignement vif sur le rail du couloir
          if (p.dir.x !== 0) p.y += (curCy - p.y) * Math.min(1, dt * 28);
          if (p.dir.y !== 0) p.x += (curCx - p.x) * Math.min(1, dt * 28);
        }

        // Portail horizontal (ligne 9)
        if (p.x < 0) p.x += COLS;
        else if (p.x >= COLS) p.x -= COLS;

        if (moved) {
          p.mouthPhase += dt * 24;
          p.angle = Math.atan2(p.dir.y, p.dir.x);
          // Traînée lumineuse moderne
          if (Math.random() < (this.frightTimer > 0 ? 0.72 : 0.34)) {
            this.trail.push({
              x: p.x * TILE,
              y: p.y * TILE,
              r: this.frightTimer > 0 ? 7.5 : 5.2,
              life: 0.2,
              maxLife: 0.2,
              color: this.frightTimer > 0 ? this.levelCfg.theme.power : '#FFD400'
            });
          }
        }
      }

      // Collecte des pastilles
      const pc = Math.floor(p.x);
      const pr = Math.floor(p.y);
      if (pr >= 0 && pr < ROWS && pc >= 0 && pc < COLS) {
        const cell = this.grid[pr][pc];
        if (cell === '.' || cell === 'o') {
          this.grid[pr][pc] = ' ';
          this.eatenPellets += 1;
          this.pelletStreak += 1;
          this.streakTimer = 0.55;

          const px = (pc + 0.5) * TILE;
          const py = (pr + 0.5) * TILE;
          const pan = ((pc / (COLS - 1)) * 2 - 1) * 0.45;

          if (cell === '.') {
            this.sound.playPellet(this.pelletStreak, pan);
            this._addScore(10);
            this._spawnParticles(px, py, this.levelCfg.theme.pellet, 5, 72, 2.2);
          } else {
            // Super-pastille !
            this.sound.playPowerPellet();
            this._addScore(50, px, py - 8, this.levelCfg.theme.power, 'POWER !');
            this._spawnParticles(px, py, this.levelCfg.theme.power, 22, 165, 3.8);
            this._spawnRing(px, py, this.levelCfg.theme.power, 68);
            this._triggerShake(4.5, 0.18);
            this._activatePowerMode();
          }

          // Apparition du fruit bonus à 32% et 70% du niveau
          const ratio = this.eatenPellets / Math.max(1, this.totalPellets);
          if ((this.fruitSpawnsDone === 0 && ratio >= 0.32) || (this.fruitSpawnsDone === 1 && ratio >= 0.70)) {
            this.fruitSpawnsDone += 1;
            this.fruit = {
              x: this.fruitPos.x,
              y: this.fruitPos.y,
              timer: 10.5,
              ...this.levelCfg.theme.fruit,
              points: this.levelCfg.fruitBonus
            };
            this._spawnRing(this.fruit.x * TILE, this.fruit.y * TILE, this.fruit.color, 44);
          }

          // Niveau terminé ?
          if (this.eatenPellets >= this.totalPellets) {
            this._completeLevel();
          }
        }
      }
    }

    _activatePowerMode() {
      this.frightTimer = this.levelCfg.frightDuration;
      this.frightCombo = 0;
      this._updatePowerBar();

      this.ghosts.forEach((g) => {
        if (g.mode === 'normal' || g.mode === 'frightened') {
          g.mode = 'frightened';
          g.dir = { x: -g.dir.x, y: -g.dir.y, name: 'REV' };
          g.lastDecisionTile = '';
        }
      });
    }

    _updatePowerBar() {
      if (!this.elPowerWrap || !this.elPowerFill) return;
      this.elPowerWrap.hidden = false;
      const pct = Math.max(0, Math.min(100, (this.frightTimer / this.levelCfg.frightDuration) * 100));
      this.elPowerFill.style.width = `${pct}%`;
      this.elPowerWrap.classList.toggle('is-warning', this.frightTimer < 2.0);
    }

    _getGhostTarget(g) {
      if (g.mode === 'eaten') return { x: 9, y: 7 };
      if (this.isScatter) return g.scatter;

      const px = Math.floor(this.pac.x);
      const py = Math.floor(this.pac.y);

      if (g.id === 'blinky') {
        return { x: px, y: py };
      }
      if (g.id === 'pinky') {
        return { x: px + this.pac.dir.x * 4, y: py + this.pac.dir.y * 4 };
      }
      if (g.id === 'inky') {
        const blinky = this.ghosts[0];
        const aheadX = px + this.pac.dir.x * 2;
        const aheadY = py + this.pac.dir.y * 2;
        return {
          x: aheadX + (aheadX - Math.floor(blinky.x)),
          y: aheadY + (aheadY - Math.floor(blinky.y))
        };
      }
      // Clyde
      const d = Math.hypot(g.x - this.pac.x, g.y - this.pac.y);
      return d > 7 ? { x: px, y: py } : g.scatter;
    }

    _updateGhosts(dt) {
      this.ghosts.forEach((g) => {
        g.bobPhase += dt * 7;

        // 1. Dans la maison : léger flottement en attendant la sortie
        if (g.mode === 'house') {
          g.releaseTimer -= dt;
          g.y = g.start.y + Math.sin(g.bobPhase) * 0.14;
          if (g.releaseTimer <= 0) {
            g.mode = 'exiting';
          }
          return;
        }

        // 2. Sortie propre vers (9.5, 7.5)
        if (g.mode === 'exiting') {
          const exitSpeed = 5.8 * dt;
          if (Math.abs(g.x - 9.5) > 0.06) {
            g.x += Math.sign(9.5 - g.x) * Math.min(exitSpeed, Math.abs(9.5 - g.x));
            g.dir = 9.5 > g.x ? DIRS.RIGHT : DIRS.LEFT;
          } else {
            g.x = 9.5;
            g.dir = DIRS.UP;
            g.y -= exitSpeed;
            if (g.y <= 7.5) {
              g.y = 7.5;
              g.mode = this.frightTimer > 0 ? 'frightened' : 'normal';
              g.dir = Math.random() < 0.5 ? DIRS.LEFT : DIRS.RIGHT;
              g.lastDecisionTile = '';
            }
          }
          return;
        }

        // 3. Calcul de la vitesse selon le mode & tunnel
        let speed = this.levelCfg.ghostSpeed;
        if (g.mode === 'frightened') speed = this.levelCfg.frightSpeed;
        else if (g.mode === 'eaten') speed = this.levelCfg.eatenSpeed;
        else if (Math.floor(g.y) === 9 && (g.x < 3.5 || g.x > COLS - 3.5)) speed *= 0.65;

        const step = speed * dt;
        const col = Math.floor(g.x);
        const row = Math.floor(g.y);
        const cx = col + 0.5;
        const cy = row + 0.5;

        // Retour à la maison en mode yeux ('eaten')
        if (g.mode === 'eaten' && col === 9 && row === 7 && Math.hypot(g.x - 9.5, g.y - 7.5) <= 0.38) {
          g.x = 9.5;
          g.y = 9.5;
          g.mode = 'exiting';
          g.lastDecisionTile = '';
          this._spawnRing(9.5 * TILE, 8.5 * TILE, g.color, 30);
          return;
        }

        // Prise de décision au centre d'une tuile
        const tileKey = `${col},${row}`;
        const distCenter = Math.hypot(g.x - cx, g.y - cy);

        if (distCenter <= Math.max(0.14, step * 1.15) && g.lastDecisionTile !== tileKey) {
          g.x = cx;
          g.y = cy;
          g.lastDecisionTile = tileKey;

          const valid = ALL_DIRS.filter((d) => {
            // Pas de demi-tour brutal sauf impasse
            if (d.x === -g.dir.x && d.y === -g.dir.y) return false;
            return this._isWalkableForGhost(col + d.x, row + d.y, false);
          });

          const choices = valid.length ? valid : ALL_DIRS.filter((d) => this._isWalkableForGhost(col + d.x, row + d.y, false));

          if (choices.length > 0) {
            if (g.mode === 'frightened') {
              // Fuit préférentiellement loin de Pac-Man avec une touche d'aléa
              if (Math.random() < 0.45) {
                g.dir = choices[Math.floor(Math.random() * choices.length)];
              } else {
                let best = choices[0];
                let maxD = -1;
                choices.forEach((d) => {
                  const dist = Math.hypot(col + d.x + 0.5 - this.pac.x, row + d.y + 0.5 - this.pac.y);
                  if (dist > maxD) { maxD = dist; best = d; }
                });
                g.dir = best;
              }
            } else {
              const target = this._getGhostTarget(g);
              let best = choices[0];
              let minD = Infinity;
              choices.forEach((d) => {
                const dist = Math.hypot(col + d.x - target.x, row + d.y - target.y);
                if (dist < minD) { minD = dist; best = d; }
              });
              g.dir = best;
            }
          }
        }

        // Avance le fantôme
        const nx = g.x + g.dir.x * step;
        const ny = g.y + g.dir.y * step;
        const nextC = Math.floor(nx + Math.sign(g.dir.x) * 0.42);
        const nextR = Math.floor(ny + Math.sign(g.dir.y) * 0.42);

        if (this._isWalkableForGhost(nextC, nextR, false)) {
          g.x = nx;
          g.y = ny;
        } else {
          g.x = cx;
          g.y = cy;
          g.lastDecisionTile = '';
        }

        // Tunnel wrap
        if (g.x < 0) { g.x += COLS; g.lastDecisionTile = ''; }
        else if (g.x >= COLS) { g.x -= COLS; g.lastDecisionTile = ''; }
      });
    }

    _checkCollisions() {
      const px = this.pac.x;
      const py = this.pac.y;

      // Fruit bonus
      if (this.fruit && Math.hypot(px - this.fruit.x, py - this.fruit.y) < 0.65) {
        const fx = this.fruit.x * TILE;
        const fy = this.fruit.y * TILE;
        this.sound.playFruit();
        this._addScore(this.fruit.points, fx, fy - 10, this.fruit.color, `${this.fruit.label} +${this.fruit.points}`);
        this._spawnParticles(fx, fy, this.fruit.color, 20, 150, 3.6);
        this._spawnRing(fx, fy, this.fruit.color, 54);
        this.fruit = null;
      }

      // Fantômes
      for (const g of this.ghosts) {
        if (g.mode === 'house' || g.mode === 'exiting' || g.mode === 'eaten') continue;
        const d = Math.hypot(px - g.x, py - g.y);
        if (d < 0.62) {
          if (g.mode === 'frightened') {
            g.mode = 'eaten';
            g.lastDecisionTile = '';
            this.frightCombo += 1;
            this.ghostsEatenLevel += 1;
            this.ghostsEatenTotal += 1;
            const pts = 200 * Math.pow(2, Math.min(3, this.frightCombo - 1));
            const gx = g.x * TILE;
            const gy = g.y * TILE;

            this.sound.playGhostEat(this.frightCombo);
            this._addScore(pts, gx, gy - 12, '#00E5FF', this.frightCombo > 1 ? `COMBO x${this.frightCombo}  +${pts}` : `+${pts}`);
            this._spawnParticles(gx, gy, g.color, 26, 190, 4.0);
            this._spawnParticles(gx, gy, '#00E5FF', 14, 140, 3.0);
            this._spawnRing(gx, gy, '#00E5FF', 64);
            this._triggerShake(6.5, 0.22);
            this.hitStop = 0.06; // Freeze-frame arcade ultra satisfaisant !
          } else {
            // Pac-Man touché !
            this.state = 'dying';
            this.pac.deathAnim = 0;
            this.frightTimer = 0;
            if (this.elPowerWrap) this.elPowerWrap.hidden = true;
            this.sound.playDeath();
            this._spawnParticles(px * TILE, py * TILE, '#FFD400', 24, 150, 3.6);
            this._spawnRing(px * TILE, py * TILE, '#FF3D68', 62);
            this._triggerShake(8, 0.34);
            return;
          }
        }
      }
    }

    _completeLevel() {
      this.state = 'levelclear';
      this.frightTimer = 0;
      if (this.elPowerWrap) this.elPowerWrap.hidden = true;
      this.sound.playLevelClear();
      this._addScore(this.levelCfg.levelClearBonus);
      this._spawnParticles(LOGICAL_W * 0.5, LOGICAL_H * 0.5, this.levelCfg.theme.accent, 42, 220, 4.2);
      this._spawnParticles(LOGICAL_W * 0.5, LOGICAL_H * 0.5, '#FFD400', 28, 180, 3.5);
      this._spawnRing(LOGICAL_W * 0.5, LOGICAL_H * 0.5, this.levelCfg.theme.accent, 220);

      setTimeout(() => {
        if (this.state === 'levelclear') {
          this._showOverlay('levelclear');
        }
      }, 350);
    }

    _updateFX(dt) {
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        if (this.shakeTime === 0) this.shakeMag = 0;
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.08, dt);
        pt.vy *= Math.pow(0.08, dt);
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const rg = this.rings[i];
        rg.life -= dt;
        const p = 1 - rg.life / rg.maxLife;
        rg.r = 4 + (rg.maxR - 4) * (1 - Math.pow(1 - p, 3));
        if (rg.life <= 0) this.rings.splice(i, 1);
      }

      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pp = this.popups[i];
        pp.y -= 32 * dt;
        pp.life -= dt;
        if (pp.life <= 0) this.popups.splice(i, 1);
      }

      for (let i = this.trail.length - 1; i >= 0; i--) {
        const tr = this.trail[i];
        tr.life -= dt;
        if (tr.life <= 0) this.trail.splice(i, 1);
      }
    }

    _updateHUD() {
      if (this.elScore) this.elScore.textContent = this.score.toLocaleString('fr-FR');
      if (this.elBest) this.elBest.textContent = this.highScore.toLocaleString('fr-FR');
      if (this.elLevel) this.elLevel.textContent = `NIV. ${this.levelNumber}`;
      if (this.elTheme) this.elTheme.textContent = this.levelCfg.name;

      if (this.elProgress) {
        const pct = Math.round((this.eatenPellets / Math.max(1, this.totalPellets)) * 100);
        this.elProgress.style.width = `${pct}%`;
      }

      if (this.elLives) {
        this.elLives.innerHTML = '';
        for (let i = 0; i < this.lives; i++) {
          const dot = document.createElement('span');
          dot.className = 'life-icon';
          dot.setAttribute('aria-hidden', 'true');
          this.elLives.appendChild(dot);
        }
      }
    }

    _showOverlay(mode) {
      if (!this.overlay) return;
      this.overlay.classList.add('is-visible');
      this.ovSecondaryBtn.hidden = true;
      this.ovStats.innerHTML = '';

      if (mode === 'title') {
        this.ovBadge.textContent = 'ARCADE PWA • SON & VISUEL HD';
        this.ovTitle.textContent = 'PAC-PULSE';
        this.ovDesc.textContent = 'Enchaîne les pastilles, déclenche le mode Power et franchis des labyrinthes aux couleurs vives de plus en plus rapides.';
        this.ovStats.innerHTML = `
          <div class="stat-pill"><span>Record</span><strong>${this.highScore.toLocaleString('fr-FR')}</strong></div>
          <div class="stat-pill"><span>Niveau max</span><strong>NIV. ${this.maxLevel}</strong></div>
        `;
        this.ovPrimaryBtn.textContent = 'Lancer la partie';
      } else if (mode === 'paused') {
        this.ovBadge.textContent = `NIVEAU ${this.levelNumber} — ${this.levelCfg.name.toUpperCase()}`;
        this.ovTitle.textContent = 'PAUSE';
        this.ovDesc.textContent = 'Reprends ton souffle avant de replonger dans le labyrinthe.';
        this.ovPrimaryBtn.textContent = 'Reprendre';
        this.ovSecondaryBtn.hidden = false;
        this.ovSecondaryBtn.textContent = 'Recommencer';
      } else if (mode === 'levelclear') {
        const nextCfg = window.getLevelConfig(this.levelNumber + 1);
        this.ovBadge.textContent = `NIVEAU ${this.levelNumber} TERMINÉ !`;
        this.ovTitle.textContent = this.levelCfg.name;
        this.ovDesc.textContent = `Prochain défi : Niveau ${nextCfg.levelNumber} — ${nextCfg.name} (fantômes plus rapides et nouveau labyrinthe).`;
        this.ovStats.innerHTML = `
          <div class="stat-pill"><span>Bonus niveau</span><strong>+${this.levelCfg.levelClearBonus}</strong></div>
          <div class="stat-pill"><span>Fantômes</span><strong>${this.ghostsEatenLevel}</strong></div>
          <div class="stat-pill"><span>Score</span><strong>${this.score.toLocaleString('fr-FR')}</strong></div>
        `;
        this.ovPrimaryBtn.textContent = `Niveau ${nextCfg.levelNumber} →`;
      } else if (mode === 'gameover') {
        this.ovBadge.textContent = 'PARTIE TERMINÉE';
        this.ovTitle.textContent = 'GAME OVER';
        this.ovDesc.textContent = `Tu as atteint le niveau ${this.levelNumber} (${this.levelCfg.name}). Prêt à battre ton record ?`;
        this.ovStats.innerHTML = `
          <div class="stat-pill"><span>Score final</span><strong>${this.score.toLocaleString('fr-FR')}</strong></div>
          <div class="stat-pill"><span>Record</span><strong>${this.highScore.toLocaleString('fr-FR')}</strong></div>
          <div class="stat-pill"><span>Fantômes</span><strong>${this.ghostsEatenTotal}</strong></div>
        `;
        this.ovPrimaryBtn.textContent = 'Rejouer';
      }
    }

    _hideOverlay() {
      if (this.overlay) this.overlay.classList.remove('is-visible');
    }

    /* ===================== RENDU VISUEL HAUT DE GAMME ===================== */

    _render() {
      const ctx = this.ctx;
      ctx.save();

      // Micro screen-shake sur impacts
      if (this.shakeTime > 0) {
        const sx = (Math.random() - 0.5) * 2 * this.shakeMag;
        const sy = (Math.random() - 0.5) * 2 * this.shakeMag;
        ctx.translate(sx, sy);
      }

      // 1. Labyrinthe pré-rendu
      if (this.mazeCache) {
        ctx.drawImage(this.mazeCache, 0, 0, LOGICAL_W, LOGICAL_H);
      }

      // 2. Pastilles & Super-pastilles
      this._renderPellets(ctx);

      // 3. Fruit bonus
      if (this.fruit) this._renderFruit(ctx);

      // 4. Traînée néon de Pac-Man
      this._renderTrail(ctx);

      // 5. Pac-Man
      if (this.pac) this._renderPac(ctx);

      // 6. Fantômes
      if (this.state !== 'dying' || this.pac.deathAnim < 0.25) {
        this.ghosts.forEach((g) => this._renderGhost(ctx, g));
      }

      // 7. Ondes de choc, particules et popups de score
      this._renderFX(ctx);

      // 8. Bandeau "PRÊT !"
      if (this.state === 'ready') {
        this._renderReadyBanner(ctx);
      }

      ctx.restore();
    }

    _renderPellets(ctx) {
      const t = this.levelCfg.theme;
      const pulse = 0.5 + 0.5 * Math.sin(this.clock * 7.5);

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const ch = this.grid[r][c];
          if (ch !== '.' && ch !== 'o') continue;

          const cx = (c + 0.5) * TILE;
          const cy = (r + 0.5) * TILE;

          if (ch === '.') {
            const shimmer = 0.82 + 0.18 * Math.sin(this.clock * 3.5 + (r + c) * 0.4);
            ctx.fillStyle = t.pellet;
            ctx.globalAlpha = shimmer;
            ctx.beginPath();
            ctx.arc(cx, cy, 3.0, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          } else {
            // Super-pastille lumineuse avec halo pulsant
            const rad = 6.2 + pulse * 1.9;
            ctx.save();
            ctx.strokeStyle = t.power;
            ctx.globalAlpha = 0.35 + pulse * 0.35;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(cx, cy, rad + 3.5, 0, Math.PI * 2);
            ctx.stroke();

            ctx.globalAlpha = 1;
            ctx.shadowColor = t.power;
            ctx.shadowBlur = 16;
            ctx.fillStyle = t.power;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(cx - 1.4, cy - 1.4, rad * 0.36, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
    }

    _renderFruit(ctx) {
      const f = this.fruit;
      const x = f.x * TILE;
      const y = f.y * TILE + Math.sin(this.clock * 5.5) * 2.5;
      const blink = f.timer < 2.2 && Math.floor(this.clock * 12) % 2 === 0;
      if (blink) return;

      ctx.save();
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 14;

      if (f.icon === 'cherry') {
        ctx.strokeStyle = '#00E676';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 4, y + 1);
        ctx.quadraticCurveTo(x, y - 9, x + 5, y - 7);
        ctx.moveTo(x + 4, y + 2);
        ctx.quadraticCurveTo(x + 2, y - 6, x + 5, y - 7);
        ctx.stroke();
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(x - 4.5, y + 3.5, 4.5, 0, Math.PI * 2);
        ctx.arc(x + 4.5, y + 4.5, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.icon === 'star') {
        ctx.fillStyle = f.color;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const rad = i % 2 === 0 ? 9.5 : 4.2;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const sx = x + Math.cos(a) * rad;
          const sy = y + Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        // Fraise, Mandarine, Melon stylisés néon
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(x, y + 1, 7.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#00E676';
        ctx.beginPath();
        ctx.ellipse(x, y - 6.5, 4.5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(x - 2.5, y - 1.5, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderTrail(ctx) {
      for (const tr of this.trail) {
        const a = (tr.life / tr.maxLife) * 0.34;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = tr.color;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, tr.r * (tr.life / tr.maxLife), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _renderPac(ctx) {
      const p = this.pac;
      const x = p.x * TILE;
      const y = p.y * TILE;
      const radius = TILE * 0.44;

      ctx.save();
      ctx.translate(x, y);

      if (this.state === 'dying') {
        const t = Math.min(1, p.deathAnim);
        const gap = 0.25 + t * (Math.PI - 0.25);
        ctx.rotate(-Math.PI / 2);
        ctx.globalAlpha = Math.max(0, 1 - t * 0.9);
        ctx.shadowColor = '#FFD400';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#FFD400';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius * (1 - t * 0.35), gap, Math.PI * 2 - gap);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        return;
      }

      ctx.rotate(p.angle);
      const mouth = 0.08 + Math.abs(Math.sin(p.mouthPhase)) * 0.62;
      const isPowered = this.frightTimer > 0;

      // Halo doré ou électrique
      ctx.shadowColor = isPowered ? this.levelCfg.theme.power : '#FFB800';
      ctx.shadowBlur = isPowered ? 22 : 16;

      // Dégradé 3D moderne sur Pac-Man
      const grad = ctx.createRadialGradient(-3, -3, 1.5, 0, 0, radius);
      grad.addColorStop(0, '#FFF8A6');
      grad.addColorStop(0.55, '#FFD400');
      grad.addColorStop(1, '#FF9500');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, mouth, Math.PI * 2 - mouth);
      ctx.closePath();
      ctx.fill();

      // Œil net (orienté vers le haut quel que soit le sens horizontal)
      ctx.shadowBlur = 0;
      const eyeY = Math.cos(p.angle) < -0.5 ? radius * 0.42 : -radius * 0.42;
      ctx.fillStyle = '#070B14';
      ctx.beginPath();
      ctx.arc(radius * 0.14, eyeY, 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    _renderGhost(ctx, g) {
      const x = g.x * TILE;
      const y = g.y * TILE;
      const r = TILE * 0.43;
      const isFright = g.mode === 'frightened';
      const isEaten = g.mode === 'eaten';
      const warningFlash = isFright && this.frightTimer < 2.1 && Math.floor(this.clock * 11) % 2 === 0;

      ctx.save();
      ctx.translate(x, y);

      if (!isEaten) {
        const bodyColor = isFright ? (warningFlash ? '#F8FAFC' : '#1D6BFF') : g.color;
        const glowColor = isFright ? (warningFlash ? 'rgba(248,250,252,0.75)' : 'rgba(29,107,255,0.7)') : g.glow;

        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 15;
        ctx.fillStyle = bodyColor;

        // Silhouette arrondie + jupe ondulée fluide
        const wave = Math.sin(this.clock * 12 + g.bobPhase) * 1.4;
        ctx.beginPath();
        ctx.arc(0, -1.5, r, Math.PI, 0, false);
        ctx.lineTo(r, r - 1);
        const segs = 3;
        const segW = (r * 2) / segs;
        for (let i = 0; i < segs; i++) {
          const rx = r - i * segW;
          const midX = rx - segW * 0.5;
          const endX = rx - segW;
          const dip = (i % 2 === 0 ? wave : -wave);
          ctx.quadraticCurveTo(midX, r + 3.2 + dip, endX, r - 1.2);
        }
        ctx.closePath();
        ctx.fill();

        // Reflet vitré supérieur pour un look moderne
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.32, -r * 0.42, r * 0.34, r * 0.2, -0.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Yeux expressifs
      ctx.shadowBlur = 0;
      if (isFright) {
        const faceColor = warningFlash ? '#FF2E54' : '#E2F1FF';
        ctx.fillStyle = faceColor;
        ctx.beginPath();
        ctx.arc(-4.2, -2.5, 2.1, 0, Math.PI * 2);
        ctx.arc(4.2, -2.5, 2.1, 0, Math.PI * 2);
        ctx.fill();
        // Bouche ondulée apeurée
        ctx.strokeStyle = faceColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-6, 4.2);
        ctx.lineTo(-3, 2.2);
        ctx.lineTo(0, 4.2);
        ctx.lineTo(3, 2.2);
        ctx.lineTo(6, 4.2);
        ctx.stroke();
      } else {
        const lx = g.dir.x * 2.0;
        const ly = g.dir.y * 2.0;
        [-4.2, 4.2].forEach((ex) => {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.ellipse(ex, -2.2, 3.6, 4.4, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#07142B';
          ctx.beginPath();
          ctx.arc(ex + lx, -2.2 + ly, 1.95, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      ctx.restore();
    }

    _renderFX(ctx) {
      // Ondes de choc
      for (const rg of this.rings) {
        const alpha = (rg.life / rg.maxLife) * 0.85;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 2.4 * (rg.life / rg.maxLife) + 0.6;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Particules
      for (const pt of this.particles) {
        const alpha = Math.max(0, pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * alpha + 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Popups score
      for (const pp of this.popups) {
        const alpha = Math.min(1, (pp.life / pp.maxLife) * 1.6);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `800 ${pp.size}px 'Outfit', system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = 8;
        ctx.fillStyle = pp.color;
        ctx.fillText(pp.text, pp.x, pp.y);
        ctx.restore();
      }
    }

    _renderReadyBanner(ctx) {
      const y = 11.5 * TILE;
      ctx.save();
      ctx.font = `800 18px 'Outfit', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = this.levelCfg.theme.accent;
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#FFD400';
      ctx.fillText(`NIVEAU ${this.levelNumber} — PRÊT !`, LOGICAL_W * 0.5, y);
      ctx.restore();
    }
  }

  // Enregistrement Service Worker PWA
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.pacPulse = new PacPulseGame();
  });
})();
