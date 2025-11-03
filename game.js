(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayMessage = document.getElementById("overlay-message");
  const restartButton = document.getElementById("restart-button");
  const blueScoreEl = document.getElementById("blue-score");
  const redScoreEl = document.getElementById("red-score");
  const timerEl = document.getElementById("game-timer");

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;

  const TEAM = Object.freeze({
    BLUE: "blue",
    RED: "red",
  });

  const GAME_STATE = Object.freeze({
    RUNNING: "running",
    WON: "won",
    LOST: "lost",
  });

  const TARGETING_MODE = Object.freeze({
    ANY: "any",
    HEROES: "heroes",
  });

  const KEY_BINDINGS = Object.freeze({
    UP: "w",
    DOWN: "s",
    LEFT: "a",
    RIGHT: "d",
    ATTACK: " ",
    DASH: "e",
    TOGGLE_TARGET: "shift",
  });

  const CONTROL_KEYS = new Set(Object.values(KEY_BINDINGS));

  class Vector2 {
    constructor(x = 0, y = 0) {
      this.x = x;
      this.y = y;
    }

    clone() {
      return new Vector2(this.x, this.y);
    }

    add(other) {
      this.x += other.x;
      this.y += other.y;
      return this;
    }

    subtract(other) {
      this.x -= other.x;
      this.y -= other.y;
      return this;
    }

    scale(factor) {
      this.x *= factor;
      this.y *= factor;
      return this;
    }

    length() {
      return Math.hypot(this.x, this.y);
    }

    normalize() {
      const len = this.length();
      if (len > 0) {
        this.x /= len;
        this.y /= len;
      }
      return this;
    }

    static subtract(a, b) {
      return new Vector2(a.x - b.x, a.y - b.y);
    }
  }

  const distanceSquared = (a, b) => {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return dx * dx + dy * dy;
  };

  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

  class Entity {
    constructor({ x, y, radius = 12, team = TEAM.BLUE }) {
      this.position = new Vector2(x, y);
      this.radius = radius;
      this.team = team;
      this.alive = true;
    }

    update() {}

    draw() {}
  }

  class Unit extends Entity {
    constructor(options) {
      super(options);
      this.maxHealth = options.maxHealth;
      this.health = options.maxHealth;
      this.speed = options.speed;
      this.attackRange = options.attackRange;
      this.attackCooldown = options.attackCooldown;
      this.attackTimer = 0;
      this.attackDamage = options.attackDamage;
      this.attackStyle = options.attackStyle || "ranged";
      this.projectileSpeed = options.projectileSpeed || 320;
      this.isHero = Boolean(options.isHero);
      this.respawnTime = options.respawnTime || 0;
      this._respawnTimer = 0;
      this.spawnPoint = options.spawnPoint ? options.spawnPoint.clone() : this.position.clone();
    }

    update(dt) {
      if (this.attackTimer > 0) {
        this.attackTimer = Math.max(0, this.attackTimer - dt);
      }
      if (!this.alive && this._respawnTimer > 0) {
        this._respawnTimer = Math.max(0, this._respawnTimer - dt);
      }
    }

    takeDamage(amount, sourceTeam, game) {
      if (!this.alive) return;
      this.health -= amount;
      if (this.health <= 0) {
        this.health = 0;
        this.alive = false;
        if (this.isHero && this.respawnTime > 0) {
          this._respawnTimer = this.respawnTime;
        }
        game.onUnitDeath(this, sourceTeam);
      }
    }

    healFull() {
      this.health = this.maxHealth;
    }

    tryAttack(target, game) {
      if (!target || !target.alive || this.attackTimer > 0) {
        return false;
      }
      const dist2 = distanceSquared(this.position, target.position);
      if (dist2 > (this.attackRange + target.radius) * (this.attackRange + target.radius)) {
        return false;
      }
      this.attackTimer = this.attackCooldown;
      if (this.attackStyle === "ranged") {
        game.spawnProjectile(
          new Projectile({
            x: this.position.x,
            y: this.position.y,
            speed: this.projectileSpeed,
            damage: this.attackDamage,
            sourceTeam: this.team,
            target,
            radius: 4,
            color: this.team === TEAM.BLUE ? "#7cd2ff" : "#ff9fa0",
          })
        );
      } else {
        target.takeDamage(this.attackDamage, this.team, game);
      }
      return true;
    }

    canRespawn() {
      return this.isHero && !this.alive && this._respawnTimer === 0;
    }

    respawn() {
      this.alive = true;
      this.healFull();
      this.position = this.spawnPoint.clone();
      this.attackTimer = 0;
    }
  }

  class Hero extends Unit {
    constructor(options) {
      super({
        ...options,
        radius: 18,
        attackStyle: "ranged",
        projectileSpeed: options.projectileSpeed || 420,
        isHero: true,
        respawnTime: options.respawnTime ?? 6,
      });
      this.moveDirection = new Vector2();
      this.dashCooldown = options.dashCooldown || 8;
      this.dashTimer = 0;
      this.dashDistance = options.dashDistance || 140;
      this.targetingMode = TARGETING_MODE.ANY;
      this.isPlayer = Boolean(options.isPlayer);
    }

    update(dt) {
      super.update(dt);
      if (this.dashTimer > 0) {
        this.dashTimer = Math.max(0, this.dashTimer - dt);
      }
    }

    handlePlayerInput(input, game, dt) {
      this.moveDirection.x = 0;
      this.moveDirection.y = 0;
      if (input.keysDown.has(KEY_BINDINGS.UP)) this.moveDirection.y -= 1;
      if (input.keysDown.has(KEY_BINDINGS.DOWN)) this.moveDirection.y += 1;
      if (input.keysDown.has(KEY_BINDINGS.LEFT)) this.moveDirection.x -= 1;
      if (input.keysDown.has(KEY_BINDINGS.RIGHT)) this.moveDirection.x += 1;
      if (this.moveDirection.length() > 0) {
        this.moveDirection.normalize();
        const step = this.moveDirection.clone().scale(this.speed * dt);
        this.position.add(step);
      }
      this.position.x = clamp(this.position.x, 32, WIDTH - 32);
      this.position.y = clamp(this.position.y, 32, HEIGHT - 32);
      if (input.justPressed.has(KEY_BINDINGS.TOGGLE_TARGET)) {
        this.targetingMode = this.targetingMode === TARGETING_MODE.ANY ? TARGETING_MODE.HEROES : TARGETING_MODE.ANY;
      }
      if (input.justPressed.has(KEY_BINDINGS.DASH)) {
        this.tryDash(game);
      }
      if (input.keysDown.has(KEY_BINDINGS.ATTACK)) {
        const target = game.selectHeroTarget(this);
        this.tryAttack(target, game);
      }
    }

    tryDash(game) {
      if (this.dashTimer > 0 || !this.alive) return;
      const direction = this.moveDirection.length() > 0 ? this.moveDirection.clone() : new Vector2(this.team === TEAM.BLUE ? 1 : -1, 0);
      const dashVector = direction.normalize().scale(this.dashDistance);
      this.position.add(dashVector);
      this.position.x = clamp(this.position.x, 32, WIDTH - 32);
      this.position.y = clamp(this.position.y, 32, HEIGHT - 32);
      this.dashTimer = this.dashCooldown;
      game.createPulse(this.position.clone(), this.team);
    }

    handleAI(game, dt) {
      const targetHero = game.playerHero;
      if (targetHero && targetHero.alive) {
        const toPlayer = Vector2.subtract(targetHero.position, this.position);
        const distance = toPlayer.length();
        if (distance > this.attackRange * 0.85) {
          toPlayer.normalize();
          this.position.add(toPlayer.scale(this.speed * dt * 0.9));
        } else if (distance < this.attackRange * 0.55) {
          toPlayer.normalize();
          this.position.add(toPlayer.scale(-this.speed * dt * 0.8));
        }
        this.position.x = clamp(this.position.x, 32, WIDTH - 32);
        this.position.y = clamp(this.position.y, 32, HEIGHT - 32);
        if (targetHero.alive) {
          this.tryAttack(targetHero, game);
        }
      }
      if (this.health < this.maxHealth * 0.35 && this.dashTimer === 0) {
        const retreatDir = this.team === TEAM.RED ? new Vector2(1, 0) : new Vector2(-1, 0);
        this.position.add(retreatDir.scale(this.speed * dt * 1.4));
        this.position.x = clamp(this.position.x, 32, WIDTH - 32);
      }
      if (this.dashTimer > 0) {
        this.dashTimer = Math.max(0, this.dashTimer - dt);
      } else if (Math.random() < dt * 0.15) {
        this.tryDash(game);
      }
    }
  }

  class Minion extends Unit {
    constructor(options) {
      super({
        ...options,
        radius: 12,
        attackStyle: options.attackStyle || "melee",
        projectileSpeed: options.projectileSpeed || 280,
      });
      this.direction = options.direction;
    }

    update(dt, game) {
      super.update(dt);
      if (!this.alive) return;
      const target = game.findMinionTarget(this);
      if (target) {
        const dist2 = distanceSquared(this.position, target.position);
        if (dist2 <= ((this.attackRange + target.radius) ** 2)) {
          this.tryAttack(target, game);
          return;
        }
      }
      const velocity = new Vector2(this.direction, 0).scale(this.speed * dt);
      this.position.add(velocity);
      this.position.x = clamp(this.position.x, 32, WIDTH - 32);
      this.position.y = clamp(this.position.y, HEIGHT / 2 - 40, HEIGHT / 2 + 40);
    }
  }

  class Tower extends Unit {
    constructor(options) {
      super({
        ...options,
        radius: options.radius ?? 26,
        speed: 0,
        attackStyle: "ranged",
      });
      this.isBase = Boolean(options.isBase);
    }

    update(dt, game) {
      super.update(dt);
      if (!this.alive) return;
      const target = game.findTowerTarget(this);
      if (target) {
        this.tryAttack(target, game);
      }
    }
  }

  class Projectile extends Entity {
    constructor({ x, y, speed, damage, sourceTeam, target, radius = 4, color = "#fff" }) {
      super({ x, y, radius: radius, team: sourceTeam });
      this.speed = speed;
      this.damage = damage;
      this.target = target;
      this.color = color;
    }

    update(dt, game) {
      if (!this.alive) return;
      if (!this.target || !this.target.alive) {
        this.alive = false;
        return;
      }
      const toTarget = Vector2.subtract(this.target.position, this.position);
      const distance = toTarget.length();
      if (distance <= this.speed * dt + this.target.radius) {
        this.target.takeDamage(this.damage, this.team, game);
        this.alive = false;
        return;
      }
      toTarget.normalize();
      this.position.add(toTarget.scale(this.speed * dt));
    }

    draw(ctx) {
      ctx.save();
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(this.position.x, this.position.y, this.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  class PulseEffect {
    constructor(position, team) {
      this.position = position.clone();
      this.team = team;
      this.radius = 12;
      this.maxRadius = 72;
      this.alpha = 0.6;
      this.life = 0.4;
    }

    update(dt) {
      this.life -= dt;
      this.radius += (this.maxRadius - this.radius) * dt * 6;
      this.alpha = Math.max(0, this.alpha - dt * 1.8);
    }

    get alive() {
      return this.life > 0;
    }

    draw(ctx) {
      ctx.save();
      ctx.globalAlpha = this.alpha;
      ctx.strokeStyle = this.team === TEAM.BLUE ? "#7cd2ff" : "#ff9fa0";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.position.x, this.position.y, this.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  class Game {
    constructor() {
      this.state = GAME_STATE.RUNNING;
      this.elapsedTime = 0;
      this.lastTimestamp = 0;
      this.units = [];
      this.towers = [];
      this.projectiles = [];
      this.effects = [];
      this.playerHero = null;
      this.enemyHero = null;
      this.killCount = { [TEAM.BLUE]: 0, [TEAM.RED]: 0 };
      this.deathCount = { [TEAM.BLUE]: 0, [TEAM.RED]: 0 };
      this.minionWaveTimer = 0;
      this.waveInterval = 8;
      this.killTarget = 5;
      this.endContext = null;
      this.overlayVisible = false;
      this.keysDown = new Set();
      this.justPressed = new Set();
      this._bindInput();
      this.reset();
    }

    _bindInput() {
      window.addEventListener("keydown", (event) => {
        const key = event.key.toLowerCase();
        if (CONTROL_KEYS.has(key)) {
          event.preventDefault();
        }
        if (!this.keysDown.has(key)) {
          this.justPressed.add(key);
        }
        this.keysDown.add(key);
      });
      window.addEventListener("keyup", (event) => {
        const key = event.key.toLowerCase();
        if (CONTROL_KEYS.has(key)) {
          event.preventDefault();
        }
        this.keysDown.delete(key);
      });
      restartButton.addEventListener("click", () => {
        this.restart();
      });
    }

    reset() {
      this.state = GAME_STATE.RUNNING;
      this.elapsedTime = 0;
      this.units = [];
      this.towers = [];
      this.projectiles = [];
      this.effects = [];
      this.killCount[TEAM.BLUE] = 0;
      this.killCount[TEAM.RED] = 0;
      this.deathCount[TEAM.BLUE] = 0;
      this.deathCount[TEAM.RED] = 0;
      this.minionWaveTimer = 2;
      this.lastTimestamp = performance.now();
      const blueSpawn = new Vector2(120, HEIGHT / 2 + 40);
      const redSpawn = new Vector2(WIDTH - 120, HEIGHT / 2 - 40);
      this.playerHero = new Hero({
        x: blueSpawn.x,
        y: blueSpawn.y,
        team: TEAM.BLUE,
        maxHealth: 900,
        speed: 220,
        attackRange: 160,
        attackCooldown: 0.7,
        attackDamage: 65,
        dashCooldown: 7,
        dashDistance: 160,
        isPlayer: true,
        spawnPoint: blueSpawn,
      });
      this.enemyHero = new Hero({
        x: redSpawn.x,
        y: redSpawn.y,
        team: TEAM.RED,
        maxHealth: 920,
        speed: 210,
        attackRange: 150,
        attackCooldown: 0.75,
        attackDamage: 58,
        dashCooldown: 8,
        dashDistance: 150,
        spawnPoint: redSpawn,
      });
      this.enemyHero.targetingMode = TARGETING_MODE.ANY;
      this.units.push(this.playerHero, this.enemyHero);
      const blueOuter = new Tower({
        x: 260,
        y: HEIGHT / 2,
        team: TEAM.BLUE,
        maxHealth: 1200,
        attackRange: 220,
        attackCooldown: 1.2,
        attackDamage: 90,
      });
      const redOuter = new Tower({
        x: WIDTH - 260,
        y: HEIGHT / 2,
        team: TEAM.RED,
        maxHealth: 1200,
        attackRange: 220,
        attackCooldown: 1.2,
        attackDamage: 90,
      });
      const blueBase = new Tower({
        x: 110,
        y: HEIGHT / 2,
        team: TEAM.BLUE,
        maxHealth: 2800,
        attackRange: 250,
        attackCooldown: 1.1,
        attackDamage: 110,
        radius: 38,
        isBase: true,
      });
      const redBase = new Tower({
        x: WIDTH - 110,
        y: HEIGHT / 2,
        team: TEAM.RED,
        maxHealth: 2800,
        attackRange: 250,
        attackCooldown: 1.1,
        attackDamage: 110,
        radius: 38,
        isBase: true,
      });
      this.towers.push(blueOuter, redOuter, blueBase, redBase);
      this.blueBase = blueBase;
      this.redBase = redBase;
      this.endContext = null;
      overlay.classList.add("hidden");
      this.overlayVisible = false;
    }

    loop(timestamp) {
      const delta = Math.max(0, (timestamp - this.lastTimestamp) / 1000);
      const dt = Math.min(0.1, delta || 0.016);
      this.lastTimestamp = timestamp;
      if (this.state === GAME_STATE.RUNNING) {
        this.elapsedTime += dt;
        this.update(dt);
      }
      this.render();
      this.updateHUD();
      this.justPressed.clear();
      window.requestAnimationFrame((t) => this.loop(t));
    }

    update(dt) {
      this.playerHero.update(dt);
      if (this.playerHero.alive) {
        this.playerHero.handlePlayerInput({ keysDown: this.keysDown, justPressed: this.justPressed }, this, dt);
      } else if (this.playerHero.canRespawn()) {
        this.playerHero.respawn();
        this.effects.push(new PulseEffect(this.playerHero.position, this.playerHero.team));
      }

      this.enemyHero.update(dt);
      if (this.enemyHero.alive) {
        this.enemyHero.handleAI(this, dt);
      } else if (this.enemyHero.canRespawn()) {
        this.enemyHero.respawn();
        this.effects.push(new PulseEffect(this.enemyHero.position, this.enemyHero.team));
      }

      for (const unit of this.units) {
        if (unit !== this.playerHero && unit !== this.enemyHero) {
          unit.update(dt, this);
          if (unit.alive) {
            const clampY = clamp(unit.position.y, HEIGHT / 2 - 40, HEIGHT / 2 + 40);
            unit.position.y = clampY;
          }
        }
      }

      for (const tower of this.towers) {
        tower.update(dt, this);
      }

      for (const projectile of this.projectiles) {
        projectile.update(dt, this);
      }

      for (const effect of this.effects) {
        effect.update(dt);
      }

      this.minionWaveTimer -= dt;
      if (this.minionWaveTimer <= 0) {
        this.spawnMinionWave();
        this.minionWaveTimer = this.waveInterval;
      }

      this.cleanupEntities();
      this.checkVictory();
    }

    render() {
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      this.drawMap(ctx);
      for (const tower of this.towers) {
        if (tower.alive) {
          this.drawTower(ctx, tower);
        }
      }
      for (const unit of this.units) {
        if (unit.alive) {
          this.drawUnit(ctx, unit);
        }
      }
      for (const projectile of this.projectiles) {
        if (projectile.alive) {
          projectile.draw(ctx);
        }
      }
      for (const effect of this.effects) {
        if (effect.alive) {
          effect.draw(ctx);
        }
      }
      this.drawBaseHealth(ctx, this.blueBase);
      this.drawBaseHealth(ctx, this.redBase);
      if (this.state !== GAME_STATE.RUNNING) {
        this.drawOverlayMessage(ctx);
      }
    }

    drawMap(ctx) {
      ctx.save();
      ctx.fillStyle = "#081321";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.strokeStyle = "#1b3a55";
      ctx.lineWidth = 4;
      ctx.strokeRect(18, 18, WIDTH - 36, HEIGHT - 36);
      ctx.fillStyle = "#102542";
      ctx.fillRect(70, HEIGHT / 2 - 60, WIDTH - 140, 120);
      const laneMid = HEIGHT / 2;
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.setLineDash([10, 14]);
      ctx.beginPath();
      ctx.moveTo(90, laneMid);
      ctx.lineTo(WIDTH - 90, laneMid);
      ctx.stroke();
      ctx.restore();
    }

    drawUnit(ctx, unit) {
      ctx.save();
      ctx.translate(unit.position.x, unit.position.y);
      ctx.fillStyle = unit.team === TEAM.BLUE ? "#58a6ff" : "#ff6b6b";
      if (unit.isHero) {
        ctx.shadowColor = unit.team === TEAM.BLUE ? "rgba(88,166,255,0.6)" : "rgba(255,107,107,0.6)";
        ctx.shadowBlur = 12;
      }
      ctx.beginPath();
      ctx.arc(0, 0, unit.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#0b111f";
      ctx.beginPath();
      ctx.arc(0, 0, unit.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      this.drawHealthBar(ctx, unit.position, unit.radius + 18, unit.health / unit.maxHealth, unit.team);
    }

    drawTower(ctx, tower) {
      ctx.save();
      ctx.translate(tower.position.x, tower.position.y);
      ctx.fillStyle = tower.team === TEAM.BLUE ? "#1f6feb" : "#e63946";
      ctx.beginPath();
      ctx.arc(0, 0, tower.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = tower.team === TEAM.BLUE ? "#7cd2ff" : "#ff9fa0";
      ctx.beginPath();
      ctx.arc(0, 0, tower.radius * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      this.drawHealthBar(ctx, tower.position, tower.radius + 22, tower.health / tower.maxHealth, tower.team);
    }

    drawHealthBar(ctx, position, offset, ratio, team) {
      ctx.save();
      ctx.translate(position.x, position.y - offset);
      const width = 60;
      const height = 6;
      ctx.fillStyle = "rgba(12, 20, 35, 0.8)";
      ctx.fillRect(-width / 2, -height / 2, width, height);
      ctx.fillStyle = team === TEAM.BLUE ? "#4cc3ff" : "#ff8585";
      ctx.fillRect(-width / 2, -height / 2, width * clamp(ratio, 0, 1), height);
      ctx.restore();
    }

    drawBaseHealth(ctx, base) {
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(base.team === TEAM.BLUE ? 60 : WIDTH - 200, 40, 140, 12);
      ctx.fillStyle = base.team === TEAM.BLUE ? "#58a6ff" : "#ff6b6b";
      const ratio = clamp(base.health / base.maxHealth, 0, 1);
      ctx.fillRect(base.team === TEAM.BLUE ? 60 : WIDTH - 200, 40, 140 * ratio, 12);
      ctx.restore();
    }

    drawOverlayMessage() {
      if (this.overlayVisible) return;
      overlay.classList.remove("hidden");
      this.overlayVisible = true;
      const reason = this.endContext?.reason;
      if (this.state === GAME_STATE.WON) {
        overlayTitle.textContent = "胜利";
        overlayMessage.textContent =
          reason === "kills"
            ? "你击败了敌方英雄，掌控了峡谷的节奏。"
            : "你摧毁了敌方水晶，完成了峡谷的荣耀。";
      } else if (this.state === GAME_STATE.LOST) {
        overlayTitle.textContent = "失败";
        overlayMessage.textContent =
          reason === "kills"
            ? "敌方取得了足够的击杀，你的阵容陷入了劣势。"
            : "敌方摧毁了你的水晶，守护失败。";
      }
    }

    updateHUD() {
      const blueKills = this.killCount[TEAM.BLUE];
      const redKills = this.killCount[TEAM.RED];
      const modeLabel = this.playerHero.targetingMode === TARGETING_MODE.HEROES ? "目标：英雄优先" : "目标：综合优先";
      blueScoreEl.textContent = `英雄 ${blueKills} K / ${this.deathCount[TEAM.BLUE]} D | ${modeLabel}`;
      redScoreEl.textContent = `英雄 ${redKills} K / ${this.deathCount[TEAM.RED]} D`;
      const minutes = Math.floor(this.elapsedTime / 60);
      const seconds = Math.floor(this.elapsedTime % 60);
      timerEl.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    }

    spawnMinionWave() {
      const yOffsets = [-24, 0, 24];
      for (const offset of yOffsets) {
        const blueMinion = new Minion({
          x: this.blueBase.position.x + 28,
          y: HEIGHT / 2 + offset,
          team: TEAM.BLUE,
          maxHealth: 310,
          speed: 90,
          attackRange: 32,
          attackCooldown: 1.1,
          attackDamage: 32,
          direction: 1,
          attackStyle: "melee",
        });
        const redMinion = new Minion({
          x: this.redBase.position.x - 28,
          y: HEIGHT / 2 + offset,
          team: TEAM.RED,
          maxHealth: 310,
          speed: 90,
          attackRange: 32,
          attackCooldown: 1.1,
          attackDamage: 32,
          direction: -1,
          attackStyle: "melee",
        });
        this.units.push(blueMinion, redMinion);
      }
    }

    findEnemies(team) {
      const enemies = [];
      for (const unit of this.units) {
        if (unit.team !== team && unit.alive) {
          enemies.push(unit);
        }
      }
      for (const tower of this.towers) {
        if (tower.team !== team && tower.alive) {
          enemies.push(tower);
        }
      }
      return enemies;
    }

    findMinionTarget(minion) {
      let closest = null;
      let closestDist = Infinity;
      for (const unit of this.units) {
        if (unit.team !== minion.team && unit.alive) {
          const dist = distanceSquared(minion.position, unit.position);
          if (dist < closestDist) {
            closestDist = dist;
            closest = unit;
          }
        }
      }
      for (const tower of this.towers) {
        if (tower.team !== minion.team && tower.alive) {
          const dist = distanceSquared(minion.position, tower.position);
          if (dist < closestDist) {
            closestDist = dist;
            closest = tower;
          }
        }
      }
      return closest;
    }

    findTowerTarget(tower) {
      let selection = null;
      let closest = Infinity;
      for (const unit of this.units) {
        if (unit.team !== tower.team && unit.alive) {
          const dist = distanceSquared(tower.position, unit.position);
          if (dist <= tower.attackRange * tower.attackRange && dist < closest) {
            closest = dist;
            selection = unit;
          }
        }
      }
      return selection;
    }

    selectHeroTarget(hero) {
      let preferred = null;
      let minDist = Infinity;
      for (const unit of this.units) {
        if (unit.team === hero.team || !unit.alive) continue;
        if (hero.targetingMode === TARGETING_MODE.HEROES && !unit.isHero) continue;
        const dist = distanceSquared(hero.position, unit.position);
        if (dist < minDist) {
          minDist = dist;
          preferred = unit;
        }
      }
      for (const tower of this.towers) {
        if (tower.team === hero.team || !tower.alive) continue;
        if (hero.targetingMode === TARGETING_MODE.HEROES) continue;
        const dist = distanceSquared(hero.position, tower.position);
        if (dist < minDist) {
          minDist = dist;
          preferred = tower;
        }
      }
      return preferred;
    }

    spawnProjectile(projectile) {
      this.projectiles.push(projectile);
    }

    createPulse(position, team) {
      this.effects.push(new PulseEffect(position, team));
    }

    onUnitDeath(unit, sourceTeam) {
      if (unit.isHero) {
        this.killCount[sourceTeam] += 1;
        this.deathCount[unit.team] += 1;
      }
      if (!unit.isHero) {
        this.effects.push(new PulseEffect(unit.position, unit.team));
      }
      if (unit instanceof Minion) {
        unit.alive = false;
      }
      if (unit instanceof Tower && unit.isBase) {
        unit.alive = false;
      }
    }

    cleanupEntities() {
      this.units = this.units.filter((unit) => unit.alive || unit.isHero);
      this.projectiles = this.projectiles.filter((projectile) => projectile.alive);
      this.effects = this.effects.filter((effect) => effect.alive);
    }

    checkVictory() {
      if (!this.blueBase.alive || this.blueBase.health <= 0) {
        this.state = GAME_STATE.LOST;
        this.endContext = { winner: TEAM.RED, reason: "base" };
        return;
      }
      if (!this.redBase.alive || this.redBase.health <= 0) {
        this.state = GAME_STATE.WON;
        this.endContext = { winner: TEAM.BLUE, reason: "base" };
        return;
      }
      if (this.killCount[TEAM.BLUE] >= this.killTarget) {
        this.state = GAME_STATE.WON;
        this.endContext = { winner: TEAM.BLUE, reason: "kills" };
        return;
      }
      if (this.killCount[TEAM.RED] >= this.killTarget) {
        this.state = GAME_STATE.LOST;
        this.endContext = { winner: TEAM.RED, reason: "kills" };
      }
    }

    restart() {
      this.reset();
    }
  }

  const game = new Game();
  window.requestAnimationFrame((timestamp) => game.loop(timestamp));
})();
