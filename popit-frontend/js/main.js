import { Game, GameState } from './core/game.js';
import { eventBus, Events } from './core/eventbus.js';

import { BallFactory } from './entities/ballfactory.js';
import { Particle, FloatingText, ParticleFactory } from './entities/particle.js';

import { AudioSystem } from './systems/audiosystem.js';
import { InputSystem } from './systems/inputsystem.js';
import { RenderSystem } from './systems/rendersystem.js';
import { ComboSystem } from './systems/combosystem.js';
import { DifficultySystem } from './systems/difficultysystem.js';
import { BuffSystem, BuffType } from './systems/buffsystem.js';
import { TelemetrySystem } from './systems/telemetrysystem.js';

import { apiClient } from './api/apiclient.js';

import { HUD } from './ui/hud.js';
import { Overlay } from './ui/Overlay.js';

import { GAMEPLAY } from './config.js';

class BubblePopApp {
    constructor() {
        this.game = new Game();
        this.canvas = null;
        
        this.audio = new AudioSystem();
        this.input = null;
        this.render = null;
        this.combo = new ComboSystem();
        this.difficulty = new DifficultySystem();
        this.buffs = new BuffSystem();
        this.telemetry = new TelemetrySystem();
        this.ballFactory = new BallFactory();
        
        this.hud = new HUD();
        this.overlay = new Overlay();
        
        this.balls = [];
        this.particles = [];
        this.floatingTexts = [];
        
        this.spawnAccumulator = 0;
    }

    async init() {
        this.canvas = document.getElementById('game-canvas');
        if (!this.canvas) {
            console.error('Canvas not found');
            return;
        }
        
        this.render = new RenderSystem(this.canvas);
        this._resize();
        window.addEventListener('resize', () => this._resize());
        
        this.input = new InputSystem(this.canvas);
        this.input.setTapCallback((x, y) => this._handleTap(x, y));
        this.input.setEnabled(false);
        
        this.audio.init();
        
        this.game.registerSystem('combo', this.combo);
        this.game.registerSystem('difficulty', this.difficulty);
        this.game.registerSystem('buffs', this.buffs);
        this.game.registerSystem('telemetry', this.telemetry);
        
        this.game.loop.onUpdate((dt) => this._update(dt));
        this.game.loop.onRender(() => this._render());
        
        this._setupEventListeners();
        this._setupUIButtons();
        
        this.overlay.show('menu');
        this.game.loop.start();
    }

    _setupEventListeners() {
        eventBus.on(Events.BALL_TAP, (data) => {
            this.telemetry.addEvent('TAP', data);
        });

        eventBus.on(Events.BALL_MISS, (data) => {
            this.telemetry.addEvent('MISS', data);
        });

        eventBus.on(Events.FLOATING_TEXT, ({ text, color, size, centered, offsetY }) => {
            const x = this.render.width / 2;
            const y = this.render.height / 2 + (offsetY || 0);
            this.floatingTexts.push(new FloatingText({ text, x, y, color, size }));
        });

        eventBus.on(Events.BUFF_EXPIRE, ({ type }) => {
            if (type === BuffType.SLOW_TIME) {
                this.balls.forEach(ball => ball.setSlowTime(false));
            }
        });

        eventBus.on(Events.GAME_OVER, async (data) => {
            this.input.setEnabled(false);
            await this._submitScore(data);
        });
    }

    _setupUIButtons() {
        document.getElementById('start-btn')?.addEventListener('click', () => this._startGame());
        document.getElementById('nickname')?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this._startGame();
        });
        document.getElementById('restart-btn')?.addEventListener('click', () => this._startGame());
        document.getElementById('menu-btn')?.addEventListener('click', () => this.overlay.show('menu'));
        document.getElementById('leaderboard-btn')?.addEventListener('click', () => this.overlay.showLeaderboard());
        document.getElementById('back-btn')?.addEventListener('click', () => this.overlay.show('menu'));
    }

    async _startGame() {
        this.audio.resume();
        this.overlay.setLoading(true);

        try {
            const nickname = this.overlay.getNickname();
            await apiClient.createSession(nickname);
            const config = await apiClient.getConfig();

            this.game.init(apiClient.getSessionId(), config, nickname);
            this.ballFactory.init(config);
            this.ballFactory.setScreenSize(this.render.width, this.render.height);

            this._resetEntities();
            this.spawnAccumulator = 0;

            this.overlay.hide();
            this.overlay.setLoading(false);
            this.input.setEnabled(true);
            this.game.start();
            this._updateHUD();
        } catch (error) {
            console.error('Failed to start game:', error);
            this.overlay.setLoading(false);
            alert('Failed to connect to server.');
        }
    }

    _resetEntities() {
        this.balls = [];
        this.particles = [];
        this.floatingTexts = [];
    }

    _handleTap(x, y) {
        if (!this.game.isPlaying()) return;

        for (let i = this.balls.length - 1; i >= 0; i--) {
            const ball = this.balls[i];
            if (!ball.alive) continue;

            if (ball.containsPoint(x, y, GAMEPLAY.HIT_TOLERANCE)) {
                this._processBallHit(ball);
                return;
            }
        }
    }

    _processBallHit(ball) {
        eventBus.emit(Events.PLAY_SOUND, { type: ball.sound });

        if (ball.isNormal()) {
            this._handleNormalHit(ball);
        } else if (ball.isBad()) {
            this._handleBadHit(ball);
        } else {
            this._handleBonusHit(ball);
        }

        this._popBall(ball);
    }

    _handleNormalHit(ball) {
        let points = 1;
        points *= ball.multiplier;
        points *= this.buffs.getPointsMultiplier();
        points = Math.floor(points * this.combo.getMultiplier());

        this.game.addScore(points);
        this.combo.addCombo();

        let text = `+${points}`;
        if (this.combo.getMultiplier() > 1) text += ` (${this.combo.getMultiplier()}x)`;
        if (ball.hasRareSkin()) text = `★ ${text}`;

        this.floatingTexts.push(new FloatingText({
            text, x: ball.x, y: ball.y,
            color: ball.hasRareSkin() ? ball.color : '#00f5ff'
        }));

        eventBus.emit(Events.BALL_TAP, {
            ...ball.toTelemetry(), hit: true, points, combo: this.combo.combo
        });
    }

    _handleBadHit(ball) {
        if (this.buffs.useShield()) {
            this.floatingTexts.push(new FloatingText({
                text: 'Shield!', x: ball.x, y: ball.y, color: '#39ff14'
            }));
        } else {
            this.game.loseLife();
            this.combo.breakCombo();
            this.floatingTexts.push(new FloatingText({
                text: '-1 ❤', x: ball.x, y: ball.y, color: '#ff3366'
            }));
        }
        eventBus.emit(Events.BALL_TAP, { ...ball.toTelemetry(), hit: true, kind: 'bad' });
    }

    _handleBonusHit(ball) {
        const kind = ball.kind;

        switch (kind) {
            case 'doublePoints':
                this.buffs.activate(BuffType.DOUBLE_POINTS);
                this._showText('×2 Points!', ball, '#ffff00');
                break;
            case 'slowTime':
                this.buffs.activate(BuffType.SLOW_TIME);
                this.balls.forEach(b => b.setSlowTime(true));
                this._showText('Slow Time!', ball, '#00ffaa');
                break;
            case 'shield':
                this.buffs.activate(BuffType.SHIELD);
                this._showText('Shield!', ball, '#39ff14');
                break;
            case 'bomb':
                this._handleBomb(ball);
                break;
            case 'heal':
                if (this.game.lives < this.game.maxLives) {
                    this.game.gainLife();
                    this._showText('+1 ❤', ball, '#ff69b4');
                } else {
                    this._showText('Max HP!', ball, '#ff69b4');
                }
                break;
        }

        this.telemetry.addEvent('BONUS_PICK', { kind, ballId: ball.id });
    }

    _handleBomb(ball) {
        const normalBalls = this.balls.filter(b => b.alive && b.isNormal());
        let points = normalBalls.length;
        points *= this.buffs.getPointsMultiplier();
        points = Math.floor(points * this.combo.getMultiplier());

        this.game.addScore(points);
        normalBalls.forEach(() => this.combo.addCombo());
        normalBalls.forEach(b => this._popBall(b));

        this._showText(`Bomb! +${points}`, ball, '#ff6b00');
    }

    _popBall(ball) {
        ball.kill();
        const particles = ParticleFactory.createExplosion(
            ball.x, ball.y, ball.particleColor,
            ball.hasRareSkin() ? 20 : 12, ball.effects?.sparkle
        );
        this.particles.push(...particles);
    }

    _handleBallMiss(ball) {
        if (ball.isNormal()) {
            if (!this.buffs.useShield()) {
                this.game.loseLife();
                this.combo.breakCombo();
                eventBus.emit(Events.PLAY_SOUND, { type: 'miss' });
            }
            eventBus.emit(Events.BALL_MISS, ball.toTelemetry());
        }
        ball.kill();
    }

    _showText(text, ball, color, size = 24) {
        this.floatingTexts.push(new FloatingText({ text, x: ball.x, y: ball.y, color, size }));
    }

    _updateHUD() {
        this.hud.setScore(this.game.score);
        this.hud.setLives(this.game.lives, this.game.maxLives);
        this.hud.setLevel(this.difficulty.getDisplayLevel());
        this.hud.setBuffs(this.buffs.getActiveBuffs());
    }

    async _submitScore(data) {
        await this.telemetry.flushAll();
        try {
            const result = await apiClient.submitScore(data.score, this.combo.maxCombo, data.gameTime);
            this.overlay.showGameOver({
                score: data.score, rank: result.rank, best: result.best,
                validated: result.validated, maxCombo: this.combo.maxCombo
            });
        } catch (error) {
            console.error('Failed to submit score:', error);
            this.overlay.showGameOver({
                score: data.score, rank: '?', best: data.score, maxCombo: this.combo.maxCombo
            });
        }
    }

    _update(dt) {
        if (!this.game.isPlaying()) return;

        const gameTime = this.game.gameTime;
        this.difficulty.update(gameTime);
        this.combo.update(dt);
        this.buffs.update();
        this.telemetry.setGameTime(gameTime);
        this.telemetry.update();

        this.spawnAccumulator += dt;
        const spawnInterval = this.difficulty.getSpawnInterval();
        while (this.spawnAccumulator >= spawnInterval) {
            this._spawnBall();
            this.spawnAccumulator -= spawnInterval;
        }

        for (let i = this.balls.length - 1; i >= 0; i--) {
            const ball = this.balls[i];
            if (!ball.alive) { this.balls.splice(i, 1); continue; }

            ball.update(dt, this.render.width);

            if (ball.effects?.trail && Math.random() < 0.3) {
                this.particles.push(ParticleFactory.createTrail(ball.x, ball.y + ball.radius * 0.5, ball.particleColor));
            }

            if (ball.isOffScreen()) this._handleBallMiss(ball);
        }

        for (let i = this.particles.length - 1; i >= 0; i--) {
            this.particles[i].update(dt);
            if (!this.particles[i].alive) this.particles.splice(i, 1);
        }

        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            this.floatingTexts[i].update(dt);
            if (!this.floatingTexts[i].alive) this.floatingTexts.splice(i, 1);
        }

        this._updateHUD();
    }

    _spawnBall() {
        const ball = this.ballFactory.create(
            this.difficulty.getCurrent(),
            this.buffs.isActive(BuffType.SLOW_TIME)
        );
        this.balls.push(ball);
        this.telemetry.addEvent('SPAWN', { ...ball.toTelemetry(), lvl: this.difficulty.getDisplayLevel() });
    }

    _render() {
        this.render.setEntities({
            balls: this.balls,
            particles: this.particles,
            floatingTexts: this.floatingTexts
        });
        this.render.setComboState(this.combo.getState());
        this.render.setGameTime(this.game.gameTime);
        this.render.render();
    }

    _resize() {
        const container = document.getElementById('game-container');
        if (!container) return;
        this.render.resize(container.clientWidth, container.clientHeight);
        this.ballFactory.setScreenSize(container.clientWidth, container.clientHeight);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const app = new BubblePopApp();
    app.init();
});