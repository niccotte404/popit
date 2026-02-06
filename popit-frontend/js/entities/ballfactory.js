import { Ball } from './ball.js';
import { BONUS_TYPES, GAMEPLAY } from '../config.js';
import { RARE_SKINS } from '../config.js';

export class BallFactory {
    constructor() {
        this.config = {
            badBallChance: 0.15,
            bonusBallChance: 0.10
        };
        this.screenWidth = 400;
        this.screenHeight = 600;
    }

    init(config) {
        this.config.badBallChance = config.badBallChance || 0.15;
        this.config.bonusBallChance = config.bonusBallChance || 0.10;
    }

    setScreenSize(width, height) {
        this.screenWidth = width;
        this.screenHeight = height;
    }

    create(difficulty, isSlowTime = false) {
        const { kind, skin } = this._rollType(difficulty.badBallChance);
        
        let speed = (80 + Math.random() * 60) * difficulty.speedMultiplier;
        if (isSlowTime) {
            speed *= 0.5;
        }
        
        const radius = this._getRadius(kind);
        const x = radius + Math.random() * (this.screenWidth - radius * 2);
        const y = this.screenHeight + radius;
        
        return new Ball({ kind, skin, x, y, speed });
    }

    _rollType(badChance) {
        const roll = Math.random();
        
        if (roll < badChance) {
            return { kind: 'bad', skin: null };
        }

        if (roll < badChance + this.config.bonusBallChance) {
            const bonusType = BONUS_TYPES[Math.floor(Math.random() * BONUS_TYPES.length)];
            return { kind: bonusType, skin: null };
        }

        let skin = null;
        if (Math.random() < GAMEPLAY.RARE_SKIN_CHANCE) {
            const skinKeys = Object.keys(RARE_SKINS);
            skin = skinKeys[Math.floor(Math.random() * skinKeys.length)];
        }
        
        return { kind: 'normal', skin };
    }

    _getRadius(kind) {
        const radii = {
            normal: 25,
            bad: 28,
            doublePoints: 30,
            slowTime: 30,
            shield: 30,
            bomb: 32,
            heal: 28
        };
        return radii[kind] || 25;
    }

    createSpecific(kind, skin = null, speed = 100) {
        const radius = this._getRadius(kind);
        const x = radius + Math.random() * (this.screenWidth - radius * 2);
        const y = this.screenHeight + radius;
        
        return new Ball({ kind, skin, x, y, speed });
    }
}