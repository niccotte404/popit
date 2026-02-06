import { eventBus, Events } from '../core/eventbus.js';
import { GAMEPLAY } from '../config.js';

export class DifficultySystem {
    constructor() {
        this.baseConfig = {
            spawnRatePerSec: 1.8,
            badBallChance: 0.15
        };
        
        this.current = {
            level: 1,
            spawnRate: 1.8,
            speedMultiplier: 1.0,
            badBallChance: 0.15
        };
    }

    init(config) {
        this.baseConfig.spawnRatePerSec = config.spawnRatePerSec || 1.8;
        this.baseConfig.badBallChance = config.badBallChance || 0.15;
        this.reset();
    }

    reset() {
        this.current = {
            level: 1,
            spawnRate: this.baseConfig.spawnRatePerSec,
            speedMultiplier: 1.0,
            badBallChance: this.baseConfig.badBallChance
        };
    }

    update(gameTime) {
        const { DIFFICULTY } = GAMEPLAY;
        const t = gameTime;
        
        const level = 1 + Math.log2(1 + t / DIFFICULTY.BASE_TIME);
        
        const spawnRate = Math.min(
            DIFFICULTY.MAX_SPAWN_RATE,
            this.baseConfig.spawnRatePerSec * (1 + 0.3 * Math.log2(1 + t / 60))
        );
        
        const speedMultiplier = Math.min(
            DIFFICULTY.MAX_SPEED_MULT,
            1 + 0.5 * Math.log2(1 + t / 45)
        );
        
        const badBallChance = Math.min(
            DIFFICULTY.MAX_BAD_CHANCE,
            this.baseConfig.badBallChance + 0.05 * Math.log2(1 + t / 90)
        );
        
        const prevLevel = Math.floor(this.current.level);
        const newLevel = Math.floor(level);
        
        this.current = {
            level,
            spawnRate,
            speedMultiplier,
            badBallChance
        };
        
        if (newLevel > prevLevel) {
            eventBus.emit(Events.DIFFICULTY_UPDATE, {
                level: newLevel,
                ...this.current
            });
        }
    }

    getCurrent() {
        return { ...this.current };
    }

    getSpawnInterval() {
        return 1 / this.current.spawnRate;
    }

    getDisplayLevel() {
        return this.current.level.toFixed(1);
    }
}