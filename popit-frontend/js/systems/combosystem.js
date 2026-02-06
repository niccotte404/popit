import { eventBus, Events } from '../core/eventbus.js';
import { GAMEPLAY, COMBO_COLORS } from '../config.js';

export class ComboSystem {
    constructor() {
        this.combo = 0;
        this.maxCombo = 0;
        this.timer = 0;
        this.timeout = GAMEPLAY.COMBO_TIMEOUT;
    }

    reset() {
        this.combo = 0;
        this.maxCombo = 0;
        this.timer = 0;
    }

    update(dt) {
        if (this.combo > 0 && this.timer > 0) {
            this.timer -= dt;
            
            if (this.timer <= 0) {
                this._breakCombo();
            }
        }
    }

    addCombo() {
        this.combo++;
        this.timer = this.timeout;
        
        if (this.combo > this.maxCombo) {
            this.maxCombo = this.combo;
        }
        
        eventBus.emit(Events.COMBO_UPDATE, {
            combo: this.combo,
            maxCombo: this.maxCombo,
            multiplier: this.getMultiplier()
        });
        
        if (this.combo > 0 && this.combo % 5 === 0) {
            eventBus.emit(Events.PLAY_SOUND, { type: 'combo', options: { combo: this.combo } });
            eventBus.emit(Events.FLOATING_TEXT, {
                text: `${this.combo}x COMBO!`,
                color: '#ffff00',
                size: 32,
                centered: true
            });
        }
    }

    _breakCombo() {
        if (this.combo >= 5) {
            eventBus.emit(Events.FLOATING_TEXT, {
                text: 'Combo Lost!',
                color: '#ff6666',
                size: 20,
                centered: true,
                offsetY: 50
            });
        }
        
        const wasCombo = this.combo;
        this.combo = 0;
        this.timer = 0;
        
        if (wasCombo > 0) {
            eventBus.emit(Events.COMBO_BREAK, { wasCombo });
        }
    }

    breakCombo() {
        this._breakCombo();
    }

    getMultiplier() {
        const thresholds = GAMEPLAY.COMBO_THRESHOLDS;
        
        for (let i = thresholds.length - 1; i >= 0; i--) {
            if (this.combo >= thresholds[i].min) {
                return thresholds[i].mult;
            }
        }
        
        return 1.0;
    }

    getColor() {
        const mult = this.getMultiplier();
        return COMBO_COLORS[mult] || COMBO_COLORS[1.0];
    }

    getTimerProgress() {
        return this.timer / this.timeout;
    }

    getState() {
        return {
            combo: this.combo,
            maxCombo: this.maxCombo,
            multiplier: this.getMultiplier(),
            timerProgress: this.getTimerProgress(),
            color: this.getColor()
        };
    }
}