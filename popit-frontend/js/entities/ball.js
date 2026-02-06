import { BALL_TYPES, RARE_SKINS } from '../config.js';

let ballIdCounter = 0;

export class Ball {

    constructor({ kind, skin = null, x, y, speed }) {
        this.id = `ball_${++ballIdCounter}`;
        this.kind = kind;
        this.skin = skin;
        
        this.x = x;
        this.y = y;
        
        const typeConfig = BALL_TYPES[kind];
        this.radius = typeConfig.radius;
        this.color = typeConfig.color;
        this.glow = typeConfig.glow;
        this.icon = typeConfig.icon || null;
        this.sound = typeConfig.sound;
        
        if (skin && RARE_SKINS[skin]) {
            const skinConfig = RARE_SKINS[skin];
            this.color = skinConfig.color;
            this.glow = skinConfig.glow;
            this.particleColor = skinConfig.particleColor;
            this.multiplier = skinConfig.multiplier;
            this.sound = skinConfig.sound;
            this.effects = skinConfig.effects;
        } else {
            this.particleColor = this.color;
            this.multiplier = 1;
            this.effects = {};
        }
        
        this.speed = speed;
        this.baseSpeed = speed;
        
        this.wobbleOffset = Math.random() * Math.PI * 2;
        this.wobbleSpeed = 1 + Math.random() * 2;
        this.wobbleAmount = 20 + Math.random() * 30;
        
        this.rainbowPhase = Math.random() * Math.PI * 2;
        this.flickerPhase = 0;
        
        this.alive = true;
        this.spawnTime = performance.now();
    }

    update(dt, screenWidth) {
        this.y -= this.speed * dt;
        
        this.wobbleOffset += this.wobbleSpeed * dt;
        this.x += Math.sin(this.wobbleOffset) * this.wobbleAmount * dt;
        
        this.x = Math.max(this.radius, Math.min(screenWidth - this.radius, this.x));
        
        this.flickerPhase += dt * 10;
        this.rainbowPhase += dt * 2;
    }

    containsPoint(px, py, tolerance = 1.2) {
        const dx = px - this.x;
        const dy = py - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        return dist <= this.radius * tolerance;
    }

    isOffScreen() {
        return this.y < -this.radius;
    }

    setSlowTime(active) {
        this.speed = active ? this.baseSpeed * 0.5 : this.baseSpeed;
    }

    kill() {
        this.alive = false;
    }

    getCurrentColor(gameTime) {
        if (this.color === 'rainbow') {
            const hue = ((gameTime * 100 + this.rainbowPhase * 57) % 360);
            return `hsl(${hue}, 100%, 60%)`;
        }
        return this.color;
    }

    getCurrentGlow(gameTime) {
        if (this.color === 'rainbow') {
            const hue = ((gameTime * 100 + this.rainbowPhase * 57) % 360);
            return `hsla(${hue}, 100%, 60%, 0.6)`;
        }
        return this.glow;
    }

    getFlickerAlpha() {
        if (this.effects?.flicker) {
            return 0.7 + 0.3 * Math.sin(this.flickerPhase);
        }
        return 1;
    }

    isBonus() {
        return !['normal', 'bad'].includes(this.kind);
    }

    isNormal() {
        return this.kind === 'normal';
    }

    isBad() {
        return this.kind === 'bad';
    }

    hasRareSkin() {
        return this.skin !== null;
    }

    toTelemetry() {
        return {
            ballId: this.id,
            kind: this.kind,
            skin: this.skin
        };
    }
}