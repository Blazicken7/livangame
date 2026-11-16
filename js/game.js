/* global Phaser */
// БахМэн — catch shawarma, dodge TNT. Game scenes built with Phaser 3.

const W = 480;
const H = 800;
const FONT = "Rubik, Arial, sans-serif";
const COLORS = {
  olive: 0x475234,
  oliveDark: 0x2f3a22,
  red: 0xb31b12,
  brown: 0x8a4a1c,
  redDark: 0x6e0a07,
  tan: 0xe2a54b,
  cream: "#fff4dc",
  gold: 0xffc43d,
};

const SHIELD_MS = 10000;
const MUTE_KEY = "bahman.muted";

// ---------------------------------------------------------------------------
// Sound effects, generated in code (no audio files to download).
// ---------------------------------------------------------------------------
class Sfx {
  constructor() {
    this.ctx = null;
    try { this.muted = localStorage.getItem(MUTE_KEY) === "1"; } catch { this.muted = false; }
  }

  toggle() {
    this.muted = !this.muted;
    try { localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0"); } catch { /* ignore */ }
    return this.muted;
  }

  tone(freq, dur, { type = "sine", vol = 0.15, to = null, delay = 0 } = {}) {
    if (this.muted) return;
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === "suspended") this.ctx.resume();
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch { /* audio not available */ }
  }

  noise(dur, vol = 0.3) {
    if (this.muted) return;
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 900;
      gain.gain.value = vol;
      src.buffer = buf;
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start();
    } catch { /* audio not available */ }
  }

  click() { this.tone(660, 0.06, { type: "triangle", vol: 0.1 }); }
  catch(mult = 1) { this.tone(520 + mult * 80, 0.1, { type: "triangle", vol: 0.12, to: 900 + mult * 120 }); }
  gold() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.12, { type: "triangle", vol: 0.1, delay: i * 0.06 })); }
  combo() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.12, { type: "square", vol: 0.05, delay: i * 0.07 })); }
  shield() { this.tone(300, 0.4, { type: "sine", vol: 0.15, to: 1200 }); }
  block() { this.noise(0.25, 0.2); this.tone(900, 0.15, { type: "sine", vol: 0.08, to: 300 }); }
  boom() { this.noise(0.8, 0.5); this.tone(140, 0.6, { type: "sawtooth", vol: 0.15, to: 40 }); }
}

const sfx = new Sfx();

// ---------------------------------------------------------------------------
// UI helpers
// ---------------------------------------------------------------------------
function text(scene, x, y, str, size = 24, opts = {}) {
  return scene.add.text(x, y, str, {
    fontFamily: FONT,
    fontSize: `${size}px`,
    fontStyle: opts.weight || "700",
    color: opts.color || COLORS.cream,
    align: "center",
    stroke: opts.stroke || "#1c2314",
    strokeThickness: opts.strokeThickness ?? Math.max(2, Math.round(size / 8)),
    wordWrap: opts.wrap ? { width: opts.wrap } : undefined,
    lineSpacing: opts.lineSpacing || 0,
  }).setOrigin(0.5);
}

function button(scene, x, y, label, onClick, { width = 280, height = 64, color = COLORS.red, size = 26 } = {}) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const draw = (pressed) => {
    g.clear();
    const off = pressed ? 3 : 0;
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-width / 2, -height / 2 + 6, width, height, 16);
    g.fillStyle(Phaser.Display.Color.ValueToColor(color).darken(30).color, 1)
      .fillRoundedRect(-width / 2, -height / 2 + off + 4 - off, width, height, 16);
    g.fillStyle(color, 1).fillRoundedRect(-width / 2, -height / 2 + off, width, height - 4, 16);
    g.fillStyle(0xffffff, 0.15).fillRoundedRect(-width / 2 + 6, -height / 2 + off + 4, width - 12, height / 2 - 6, 10);
    label_.y = off - 2;
  };
  const label_ = text(scene, 0, 0, label, size, { weight: "900" });
  c.add([g, label_]);
  draw(false);
  c.setSize(width, height);
  c.setInteractive({ useHandCursor: true });
  c.on("pointerover", () => scene.tweens.add({ targets: c, scale: 1.04, duration: 100 }));
  c.on("pointerout", () => { draw(false); scene.tweens.add({ targets: c, scale: 1, duration: 100 }); });
  c.on("pointerdown", () => draw(true));
  c.on("pointerup", () => { draw(false); sfx.click(); onClick(); });
  c.label = label_;
  return c;
}

function iconButton(scene, x, y, glyph, onClick, size = 52) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.35).fillCircle(0, 3, size / 2);
  g.fillStyle(COLORS.oliveDark, 0.9).fillCircle(0, 0, size / 2);
  g.lineStyle(3, COLORS.tan, 0.9).strokeCircle(0, 0, size / 2 - 2);
  const t = text(scene, 0, 0, glyph, size * 0.42, { strokeThickness: 0 });
  c.add([g, t]);
  c.setSize(size, size).setInteractive({ useHandCursor: true });
  c.on("pointerup", (p, lx, ly, e) => { e?.stopPropagation(); sfx.click(); onClick(); });
  c.on("pointerdown", (p, lx, ly, e) => e?.stopPropagation());
  c.glyph = t;
  return c;
}

function soundButton(scene, x, y) {
  const b = iconButton(scene, x, y, sfx.muted ? "🔇" : "🔊", () => {
    b.glyph.setText(sfx.toggle() ? "🔇" : "🔊");
  });
  return b;
}

function panel(scene, w, h, y = H / 2) {
  const c = scene.add.container(W / 2, y);
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.4).fillRoundedRect(-w / 2, -h / 2 + 8, w, h, 24);
  g.fillStyle(COLORS.oliveDark, 0.97).fillRoundedRect(-w / 2, -h / 2, w, h, 24);
  g.lineStyle(4, COLORS.tan, 1).strokeRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 22);
  c.add(g);
  return c;
}

function dim(scene, alpha = 0.6) {
  return scene.add.rectangle(W / 2, H / 2, W, H, 0x0b0f07, alpha).setInteractive();
}

function popIn(scene, target) {
  target.setScale(0.7).setAlpha(0);
  scene.tweens.add({ targets: target, scale: 1, alpha: 1, duration: 260, ease: "Back.Out" });
}

function coverImage(scene, key, y = H / 2) {
  const img = scene.add.image(W / 2, y, key);
  img.setScale(Math.max(W / img.width, H / img.height));
  return img;
}

// ---------------------------------------------------------------------------
// Boot: load assets with a progress bar
// ---------------------------------------------------------------------------
class BootScene extends Phaser.Scene {
  constructor() { super("Boot"); }

  preload() {
    const barW = 300;
    const box = this.add.graphics().fillStyle(0x000000, 0.4).fillRoundedRect(W / 2 - barW / 2 - 4, H / 2 - 14, barW + 8, 28, 14);
    const bar = this.add.graphics();
    const label = text(this, W / 2, H / 2 - 50, "Загрузка…", 26);
    this.load.on("progress", (v) => {
      bar.clear().fillStyle(COLORS.tan, 1).fillRoundedRect(W / 2 - barW / 2, H / 2 - 10, Math.max(20, barW * v), 20, 10);
    });
    this.load.on("complete", () => { box.destroy(); bar.destroy(); label.destroy(); });

    this.load.setPath("images/");
    this.load.image("startBackground", "startBackground.jpg");
    this.load.image("instructions", "instructions-new.jpg");
    this.load.image("background", "background.jpg");
    this.load.image("player", "player.png");
    this.load.image("tnt", "dangerObstacle.png");
    this.load.image("shawarma", "bonusObstacle.png");
    this.load.image("hummus", "1625125.png");
    this.load.image("explosion", "Bomb-explosion-png.png");
  }

  create() {
    // Small generated textures for particles.
    const g = this.make.graphics({ add: false });
    g.fillStyle(0xffffff, 1).fillCircle(8, 8, 8);
    g.generateTexture("spark", 16, 16);
    g.destroy();

    const go = () => this.scene.start("Menu");
    if (document.fonts?.load) {
      Promise.race([document.fonts.load(`700 20px Rubik`), new Promise((r) => setTimeout(r, 1500))]).then(go, go);
    } else go();
  }
}

// ---------------------------------------------------------------------------
// Main menu, instructions and leaderboard
// ---------------------------------------------------------------------------
class MenuScene extends Phaser.Scene {
  constructor() { super("Menu"); }

  create() {
    this.player = this.registry.get("player");
    this.api = this.registry.get("api");

    // The artwork has thin white borders on its sides, so zoom slightly past them.
    const bg = coverImage(this, "startBackground", H / 2 + 20);
    bg.setScale(bg.scale * 1.07);

    // Decorative falling food behind the menu.
    this.time.addEvent({
      delay: 700,
      loop: true,
      callback: () => {
        const key = Math.random() < 0.8 ? "shawarma" : "hummus";
        const s = this.add.image(Phaser.Math.Between(30, W - 30), -40, key).setScale(0.09).setAlpha(0.35).setDepth(-0.5);
        this.tweens.add({ targets: s, y: H + 60, angle: Phaser.Math.Between(-180, 180), duration: Phaser.Math.Between(4000, 7000), onComplete: () => s.destroy() });
      },
    });

    const p = this.player;
    text(this, W / 2, 300, `Привет, ${p.name}!`, 30, { wrap: 420 });
    this.statsText = text(this, W / 2, 342, this.statsLine(), 18, { color: "#e2a54b", weight: "500" });
    if (p.offline) text(this, W / 2, 372, "Офлайн-режим: таблица лидеров недоступна", 14, { color: "#ffb4a8", weight: "500" });

    this.menu = this.add.container(0, 0, [
      button(this, W / 2, 440, "Играть", () => this.scene.start("Game"), { width: 300, height: 76, size: 34 }),
      button(this, W / 2, 530, "Инструкция", () => this.showInstructions(), { color: COLORS.brown }),
      button(this, W / 2, 610, "Таблица лидеров", () => this.showLeaderboard(), { color: COLORS.brown }),
    ]);
    this.menu.list.forEach((b, i) => {
      b.setAlpha(0).y += 30;
      this.tweens.add({ targets: b, alpha: 1, y: b.y - 30, delay: 80 * i, duration: 300, ease: "Cubic.Out" });
    });

    const change = text(this, W / 2, 690, "Сменить игрока", 16, { color: "#e2a54b", weight: "500" })
      .setInteractive({ useHandCursor: true })
      .on("pointerup", () => {
        try { localStorage.removeItem("bahman.login"); } catch { /* ignore */ }
        window.location.reload();
      });
    change.setAlpha(0.85);

    soundButton(this, W - 40, 40);
    this.input.keyboard.on("keydown-ENTER", () => { if (!this.modal) this.scene.start("Game"); });
    this.input.keyboard.on("keydown-SPACE", () => { if (!this.modal) this.scene.start("Game"); });
  }

  statsLine() {
    return `Рекорд: ${this.player.best || 0}   ·   Всего очков: ${this.player.highscore || 0}`;
  }

  closeModal() {
    this.modal?.destroy();
    this.modal = null;
    this.menu.setVisible(true);
  }

  showInstructions() {
    this.menu.setVisible(false);
    const c = this.add.container(0, 0).setDepth(10);
    this.modal = c;
    c.add(dim(this, 1).setFillStyle(0x2f3a22, 1));
    const img = this.add.image(W / 2, 0, "instructions").setOrigin(0.5, 0);
    img.setScale(W / img.width);
    c.add(img);
    c.add(button(this, W / 2, H - 50, "Назад", () => this.closeModal(), { width: 220, height: 60 }));
  }

  async showLeaderboard() {
    this.menu.setVisible(false);
    const c = this.add.container(0, 0).setDepth(10);
    this.modal = c;
    c.add(dim(this, 0.6));
    const box = panel(this, 420, 640, H / 2 - 10);
    c.add(box);
    box.add(text(this, 0, -270, "🏆 Таблица лидеров", 32, { weight: "900" }));
    box.add(text(this, 0, -232, "5 лучших игроков каждые 2 недели получают призы!", 14, { color: "#e2a54b", weight: "500", wrap: 380 }));
    const loading = text(this, 0, -20, "Загрузка…", 22);
    box.add(loading);
    box.add(button(this, 0, 255, "Назад", () => this.closeModal(), { width: 220, height: 58 }));
    popIn(this, box);

    const top = await this.api.fetchTopPlayers(10);
    if (!c.active) return; // closed while loading
    loading.destroy();
    if (!top) {
      box.add(text(this, 0, -20, "Не удалось загрузить таблицу.\nПроверьте интернет и попробуйте снова.", 18, { weight: "500", wrap: 360 }));
      return;
    }
    if (!top.length) {
      box.add(text(this, 0, -20, "Пока никто не играл.\nСтаньте первым!", 20));
      return;
    }
    const medals = ["🥇", "🥈", "🥉"];
    top.forEach((row, i) => {
      const y = -185 + i * 40;
      const me = row.id && row.id === this.player.id;
      const prize = i < 5;
      const g = this.add.graphics();
      g.fillStyle(me ? COLORS.red : prize ? COLORS.olive : 0x000000, me ? 0.9 : prize ? 0.8 : 0.25).fillRoundedRect(-185, y - 17, 370, 34, 10);
      box.add(g);
      const name = row.name?.length > 16 ? row.name.slice(0, 15) + "…" : row.name || "—";
      box.add(text(this, -160, y, medals[i] || `${i + 1}.`, 20, { strokeThickness: 0 }).setOrigin(0.5));
      box.add(text(this, -135, y, name, 20, { weight: me ? "900" : "500", strokeThickness: 2 }).setOrigin(0, 0.5));
      box.add(text(this, 170, y, String(row.highscore), 20, { color: "#e2a54b", strokeThickness: 2 }).setOrigin(1, 0.5));
    });
  }
}

// ---------------------------------------------------------------------------
// Gameplay
// ---------------------------------------------------------------------------
class GameScene extends Phaser.Scene {
  constructor() { super("Game"); }

  create() {
    this.playerData = this.registry.get("player");
    this.api = this.registry.get("api");

    this.score = 0;
    this.combo = 0;
    this.mult = 1;
    this.elapsed = 0;
    this.running = true;
    this.paused = false;
    this.shieldUntil = 0;
    this.spawnTimer = 900;
    this.shieldSpawnTimer = 15000;
    this.lastSpawnX = W / 2;

    // Background scaled to the game width and scrolled downward.
    const src = this.textures.get("background").getSourceImage();
    const tileScale = W / src.width;
    this.bg = this.add.tileSprite(0, 0, W, H, "background").setOrigin(0).setTileScale(tileScale);

    // Player
    this.player = this.physics.add.sprite(W / 2, H - 100, "player").setScale(0.3).setDepth(5);
    const pw = this.player.width;
    const ph = this.player.height;
    this.player.body.setSize(pw * 0.55, ph * 0.6).setOffset(pw * 0.22, ph * 0.22);
    this.player.setCollideWorldBounds(true);
    this.targetX = this.player.x;
    this.tweens.add({ targets: this.player, scaleY: 0.31, duration: 250, yoyo: true, repeat: -1, ease: "Sine.InOut" });

    // Shield bubble
    this.bubble = this.add.graphics().setDepth(6).setVisible(false);

    // Falling items
    this.items = this.physics.add.group();
    this.physics.add.overlap(this.player, this.items, (pl, item) => this.onTouch(item));

    // Particles
    this.sparks = this.add.particles(0, 0, "spark", {
      speed: { min: 80, max: 260 },
      lifespan: 550,
      scale: { start: 0.7, end: 0 },
      gravityY: 400,
      emitting: false,
    }).setDepth(8);

    this.createHud();
    this.createControls();

    const go = text(this, W / 2, H / 2 - 60, "Вперёд!", 64, { weight: "900" }).setDepth(20);
    popIn(this, go);
    this.tweens.add({ targets: go, alpha: 0, y: go.y - 40, delay: 700, duration: 400, onComplete: () => go.destroy() });

    this.game.events.on(Phaser.Core.Events.BLUR, this.autoPause, this);
    this.events.once("shutdown", () => this.game.events.off(Phaser.Core.Events.BLUR, this.autoPause, this));
  }

  // ---- HUD ----------------------------------------------------------------
  createHud() {
    const bar = this.add.graphics().setDepth(15);
    bar.fillGradientStyle(0x1c2314, 0x1c2314, 0x1c2314, 0x1c2314, 0.75, 0.75, 0, 0).fillRect(0, 0, W, 110);

    this.scoreText = text(this, W / 2, 46, "0", 52, { weight: "900", strokeThickness: 6 }).setDepth(16);
    this.multText = text(this, W / 2 + 70, 46, "", 24, { color: "#ffc43d", weight: "900" }).setDepth(16).setOrigin(0, 0.5);
    this.bestText = text(this, W / 2, 86, `Рекорд: ${this.playerData.best || 0}`, 15, { color: "#e2a54b", weight: "500" }).setDepth(16);

    iconButton(this, 40, 40, "❚❚", () => this.pause()).setDepth(16);
    soundButton(this, W - 40, 40).setDepth(16);

    // Shield timer bar
    this.shieldBar = this.add.graphics().setDepth(16);
    this.shieldLabel = text(this, W / 2, 124, "", 16, { color: "#9ef0a0" }).setDepth(16);
  }

  bumpScore() {
    this.scoreText.setText(String(this.score));
    this.tweens.killTweensOf(this.scoreText);
    this.scoreText.setScale(1.25);
    this.tweens.add({ targets: this.scoreText, scale: 1, duration: 180, ease: "Back.Out" });
    this.multText.setText(this.mult > 1 ? `x${this.mult}` : "");
    this.multText.x = W / 2 + this.scoreText.width / 2 + 10;
  }

  floatText(x, y, str, color = COLORS.cream, size = 28) {
    const t = text(this, x, y, str, size, { color, weight: "900" }).setDepth(18);
    this.tweens.add({ targets: t, y: y - 70, alpha: 0, duration: 750, ease: "Cubic.Out", onComplete: () => t.destroy() });
  }

  // ---- Controls -----------------------------------------------------------
  createControls() {
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys("A,D,P,ESC");
    this.keys.P.on("down", () => (this.paused ? this.resume() : this.pause()));
    this.keys.ESC.on("down", () => (this.paused ? this.resume() : this.pause()));

    // Touch: drag anywhere. Mouse: the player follows the cursor.
    const follow = (p) => {
      if (!this.running || this.paused) return;
      if (p.wasTouch && !p.isDown) return;
      this.targetX = Phaser.Math.Clamp(p.x, 30, W - 30);
    };
    this.input.on("pointermove", follow);
    this.input.on("pointerdown", follow);
  }

  // ---- Pause --------------------------------------------------------------
  autoPause() { if (this.running && !this.paused) this.pause(); }

  pause() {
    if (!this.running || this.paused) return;
    this.paused = true;
    this.physics.pause();
    this.tweens.pauseAll();
    const c = this.add.container(0, 0).setDepth(30);
    c.add(dim(this));
    const box = panel(this, 360, 300);
    box.add(text(this, 0, -90, "Пауза", 44, { weight: "900" }));
    box.add(button(this, 0, 5, "Продолжить", () => this.resume(), { width: 260 }));
    box.add(button(this, 0, 90, "В меню", () => this.scene.start("Menu"), { width: 260, color: COLORS.olive }));
    c.add(box);
    this.pauseMenu = c;
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.pauseMenu?.destroy();
    this.physics.resume();
    this.tweens.resumeAll();
  }

  // ---- Main loop ----------------------------------------------------------
  update(time, delta) {
    if (!this.running || this.paused) return;
    const dt = Math.min(delta, 50) / 1000;
    this.elapsed += delta;

    // Difficulty ramps from 0 to 1 over ~2 minutes (and a little with score).
    const d = Phaser.Math.Clamp(this.elapsed / 120000 + this.score / 400, 0, 1);
    this.difficulty = d;

    this.bg.tilePositionY -= (60 + 140 * d) * dt / this.bg.tileScaleY;

    // Movement
    const kbSpeed = 520 * dt;
    if (this.cursors.left.isDown || this.keys.A.isDown) this.targetX -= kbSpeed;
    if (this.cursors.right.isDown || this.keys.D.isDown) this.targetX += kbSpeed;
    this.targetX = Phaser.Math.Clamp(this.targetX, 30, W - 30);
    const dx = this.targetX - this.player.x;
    this.player.x += dx * Math.min(1, dt * 14);
    this.player.setAngle(Phaser.Math.Clamp(dx * 0.15, -14, 14));
    if (Math.abs(dx) > 4) this.player.setFlipX(dx < 0);

    // Spawning
    this.spawnTimer -= delta;
    if (this.spawnTimer <= 0) {
      this.spawnItem(d);
      this.spawnTimer = Phaser.Math.Linear(1050, 430, d) * Phaser.Math.FloatBetween(0.8, 1.2);
    }
    this.shieldSpawnTimer -= delta;
    if (this.shieldSpawnTimer <= 0) {
      if (time > this.shieldUntil) this.spawnItem(d, "hummus");
      this.shieldSpawnTimer = Phaser.Math.Between(20000, 30000);
    }

    // Items leaving the screen
    this.items.getChildren().slice().forEach((item) => {
      if (item.y > H + 60) {
        if (item.kind === "shawarma" || item.kind === "gold") this.breakCombo();
        item.destroy();
      }
    });

    this.updateShield(time);
  }

  spawnItem(d, forced) {
    let kind = forced;
    if (!kind) {
      const r = Math.random();
      const tntChance = Phaser.Math.Linear(0.32, 0.5, d);
      kind = r < tntChance ? "tnt" : r < tntChance + 0.05 ? "gold" : "shawarma";
    }

    // Keep consecutive items apart so nothing spawns stacked.
    let x;
    do { x = Phaser.Math.Between(40, W - 40); } while (Math.abs(x - this.lastSpawnX) < 70);
    this.lastSpawnX = x;

    const key = kind === "gold" ? "shawarma" : kind;
    const scale = kind === "hummus" ? 0.13 : 0.15;
    const item = this.items.create(x, -50, key).setScale(scale).setDepth(4);
    item.kind = kind;
    const r = item.width * 0.36;
    item.body.setCircle(r, item.width / 2 - r, item.height / 2 - r);

    let speed = Phaser.Math.Linear(230, 540, d) * Phaser.Math.FloatBetween(0.9, 1.15);
    if (kind === "hummus") speed = 200;
    if (kind === "shawarma" || kind === "gold") speed *= 0.9;
    item.setVelocityY(speed);
    item.setAngularVelocity(kind === "tnt" ? Phaser.Math.Between(-40, 40) : Phaser.Math.Between(-120, 120));

    if (kind === "gold") {
      item.setTint(0xffd84a);
      this.tweens.add({ targets: item, scale: scale * 1.15, duration: 300, yoyo: true, repeat: -1 });
    }
    if (kind === "hummus") {
      this.tweens.add({ targets: item, scale: scale * 1.2, duration: 400, yoyo: true, repeat: -1 });
    }
  }

  // ---- Collisions ---------------------------------------------------------
  onTouch(item) {
    if (!this.running || !item.active) return;
    const { x, y, kind } = item;
    item.destroy();

    if (kind === "shawarma" || kind === "gold") {
      this.combo += 1;
      const newMult = Math.min(4, 1 + Math.floor(this.combo / 10));
      if (newMult > this.mult) {
        this.mult = newMult;
        sfx.combo();
        const t = text(this, W / 2, H / 2 - 120, `Комбо x${newMult}!`, 46, { color: "#ffc43d", weight: "900" }).setDepth(20);
        popIn(this, t);
        this.tweens.add({ targets: t, alpha: 0, delay: 700, duration: 300, onComplete: () => t.destroy() });
      }
      const gain = (kind === "gold" ? 5 : 1) * this.mult;
      this.score += gain;
      this.bumpScore();
      if (kind === "gold") {
        sfx.gold();
        this.sparks.setParticleTint(0xffd84a);
        this.sparks.explode(22, x, y);
        this.floatText(x, y - 20, `+${gain}`, "#ffd84a", 36);
      } else {
        sfx.catch(this.mult);
        this.sparks.setParticleTint(0xf3c27a);
        this.sparks.explode(10, x, y);
        this.floatText(x, y - 20, `+${gain}`);
      }
      return;
    }

    if (kind === "hummus") {
      sfx.shield();
      this.shieldUntil = this.time.now + SHIELD_MS;
      this.sparks.setParticleTint(0x9ef0a0);
      this.sparks.explode(20, x, y);
      this.floatText(x, y - 20, "Щит!", "#9ef0a0", 34);
      return;
    }

    // TNT
    if (this.time.now < this.shieldUntil) {
      sfx.block();
      this.cameras.main.shake(120, 0.006);
      const ex = this.add.image(x, y, "explosion").setScale(0.05).setDepth(7);
      this.tweens.add({ targets: ex, scale: 0.18, alpha: 0, duration: 400, onComplete: () => ex.destroy() });
      this.floatText(x, y - 20, "Блок!", "#9ef0a0");
      return;
    }
    this.gameOver(x, y);
  }

  breakCombo() {
    if (this.combo === 0) return;
    this.combo = 0;
    if (this.mult > 1) {
      this.mult = 1;
      this.multText.setText("");
      this.floatText(W / 2, 150, "Комбо потеряно", "#ffb4a8", 22);
    }
  }

  updateShield(time) {
    const left = this.shieldUntil - time;
    const on = left > 0;
    this.bubble.setVisible(on);
    this.shieldBar.clear();
    this.shieldLabel.setText("");
    if (!on) return;

    const blink = left < 2000 && Math.floor(time / 120) % 2 === 0;
    const r = 62 + Math.sin(time / 120) * 3;
    this.bubble.clear()
      .fillStyle(0x9ef0a0, blink ? 0.05 : 0.18).fillCircle(this.player.x, this.player.y, r)
      .lineStyle(4, 0x9ef0a0, blink ? 0.3 : 0.85).strokeCircle(this.player.x, this.player.y, r);

    const w = 200;
    this.shieldBar.fillStyle(0x000000, 0.45).fillRoundedRect(W / 2 - w / 2, 140, w, 10, 5);
    this.shieldBar.fillStyle(0x9ef0a0, 1).fillRoundedRect(W / 2 - w / 2, 140, Math.max(10, (w * left) / SHIELD_MS), 10, 5);
    this.shieldLabel.setText(`Щит: ${Math.ceil(left / 1000)} с`);
  }

  // ---- Game over ----------------------------------------------------------
  gameOver(x, y) {
    this.running = false;
    this.physics.pause();
    sfx.boom();
    this.cameras.main.shake(350, 0.02);
    this.cameras.main.flash(200, 255, 120, 40);
    this.player.setTint(0xff6666);

    const ex = this.add.image(x, y, "explosion").setScale(0.05).setDepth(9);
    this.tweens.add({ targets: ex, scale: 0.35, duration: 300, ease: "Back.Out" });
    this.sparks.setParticleTint(0xff8a30);
    this.sparks.explode(40, x, y);

    const wasBest = this.playerData.best || 0;
    const isRecord = this.score > wasBest;
    this.api.submitScore(this.playerData, this.score);

    this.time.delayedCall(900, () => this.showGameOver(isRecord, wasBest));
  }

  showGameOver(isRecord, wasBest) {
    const c = this.add.container(0, 0).setDepth(30);
    c.add(dim(this));
    const box = panel(this, 400, 470);
    box.add(text(this, 0, -185, "Игра окончена!", 40, { weight: "900" }));
    box.add(text(this, 0, -130, "Ваш счёт", 18, { color: "#e2a54b", weight: "500" }));
    const scoreT = text(this, 0, -80, "0", 72, { weight: "900", strokeThickness: 8 });
    box.add(scoreT);

    // Count the score up for a satisfying finish.
    this.tweens.addCounter({
      from: 0, to: this.score, duration: Math.min(900, 30 * this.score + 200),
      onUpdate: (tw) => scoreT.setText(String(Math.round(tw.getValue()))),
    });

    if (isRecord && this.score > 0) {
      const badge = text(this, 0, -22, "★ Новый рекорд! ★", 26, { color: "#ffc43d", weight: "900" });
      box.add(badge);
      this.tweens.add({ targets: badge, scale: 1.1, duration: 400, yoyo: true, repeat: -1 });
      this.time.delayedCall(400, () => sfx.combo());
    } else {
      box.add(text(this, 0, -22, `Рекорд: ${wasBest}`, 22, { weight: "500" }));
    }
    box.add(text(this, 0, 18, `Всего очков: ${this.playerData.highscore || 0}`, 20, { color: "#e2a54b", weight: "500" }));

    box.add(button(this, 0, 95, "Ещё раз", () => this.scene.restart(), { width: 280, height: 70, size: 30 }));
    box.add(button(this, 0, 180, "В меню", () => this.scene.start("Menu"), { width: 280, color: COLORS.olive }));
    c.add(box);
    popIn(this, box);

    this.input.keyboard.once("keydown-ENTER", () => this.scene.restart());
    this.input.keyboard.once("keydown-SPACE", () => this.scene.restart());
  }
}

// ---------------------------------------------------------------------------
export function startGame(player, api) {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    width: W,
    height: H,
    parent: "game-container",
    backgroundColor: "#2f3a22",
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: "arcade", arcade: { gravity: { y: 0 }, debug: false } },
    scene: [BootScene, MenuScene, GameScene],
  });
  game.registry.set("player", player);
  game.registry.set("api", api);
  window.__game = game;
  return game;
}
