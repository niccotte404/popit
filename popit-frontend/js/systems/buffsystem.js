import { eventBus, Events } from '../core/eventbus.js';

export const BuffType = {
    DOUBLE_POINTS: 'doublePoints',
    SLOW_TIME: 'slowTime',
    SHIELD: 'shield'
};

export class BuffSystem {
    constructor() {
        this.buffs = {
            [BuffType.DOUBLE_POINTS]: { active: false, endTime: 0, duration: 10000 },
            [BuffType.SLOW_TIME]: { active: false, endTime: 0, duration: 5000 },
            [BuffType.SHIELD]: { active: false, count: 0 }
        };
    }

    init(config) {
        if (config.bonusDurations) {
            this.buffs[BuffType.DOUBLE_POINTS].duration = (config.bonusDurations.doublePoints || 10) * 1000;
            this.buffs[BuffType.SLOW_TIME].duration = (config.bonusDurations.slowTime || 5) * 1000;
        }
    }

    reset() {
        this.buffs[BuffType.DOUBLE_POINTS] = { active: false, endTime: 0, duration: this.buffs[BuffType.DOUBLE_POINTS].duration };
        this.buffs[BuffType.SLOW_TIME] = { active: false, endTime: 0, duration: this.buffs[BuffType.SLOW_TIME].duration };
        this.buffs[BuffType.SHIELD] = { active: false, count: 0 };
    }

    update() {
        const now = Date.now();
        
        if (this.buffs[BuffType.DOUBLE_POINTS].active && now > this.buffs[BuffType.DOUBLE_POINTS].endTime) {
            this.buffs[BuffType.DOUBLE_POINTS].active = false;
            eventBus.emit(Events.BUFF_EXPIRE, { type: BuffType.DOUBLE_POINTS });
            eventBus.emit(Events.UI_UPDATE);
        }
        
        if (this.buffs[BuffType.SLOW_TIME].active && now > this.buffs[BuffType.SLOW_TIME].endTime) {
            this.buffs[BuffType.SLOW_TIME].active = false;
            eventBus.emit(Events.BUFF_EXPIRE, { type: BuffType.SLOW_TIME });
            eventBus.emit(Events.UI_UPDATE);
        }
    }

    activate(type) {
        const now = Date.now();
        
        switch (type) {
            case BuffType.DOUBLE_POINTS:
                this.buffs[type].active = true;
                this.buffs[type].endTime = now + this.buffs[type].duration;
                break;
                
            case BuffType.SLOW_TIME:
                this.buffs[type].active = true;
                this.buffs[type].endTime = now + this.buffs[type].duration;
                break;
                
            case BuffType.SHIELD:
                this.buffs[type].active = true;
                this.buffs[type].count = 1;
                break;
        }
        
        eventBus.emit(Events.BUFF_ACTIVATE, { type });
        eventBus.emit(Events.UI_UPDATE);
    }

    useShield() {
        if (this.buffs[BuffType.SHIELD].active && this.buffs[BuffType.SHIELD].count > 0) {
            this.buffs[BuffType.SHIELD].count--;
            
            if (this.buffs[BuffType.SHIELD].count === 0) {
                this.buffs[BuffType.SHIELD].active = false;
                eventBus.emit(Events.BUFF_EXPIRE, { type: BuffType.SHIELD });
            }
            
            eventBus.emit(Events.UI_UPDATE);
            return true;
        }
        return false;
    }

    isActive(type) {
        return this.buffs[type]?.active || false;
    }

    getRemainingTime(type) {
        const buff = this.buffs[type];
        if (!buff?.active || !buff.endTime) return 0;
        return Math.max(0, Math.ceil((buff.endTime - Date.now()) / 1000));
    }

    getPointsMultiplier() {
        return this.buffs[BuffType.DOUBLE_POINTS].active ? 2 : 1;
    }

    getActiveBuffs() {
        const active = [];
        
        if (this.buffs[BuffType.DOUBLE_POINTS].active) {
            active.push({
                type: BuffType.DOUBLE_POINTS,
                icon: '×2',
                remaining: this.getRemainingTime(BuffType.DOUBLE_POINTS)
            });
        }
        
        if (this.buffs[BuffType.SLOW_TIME].active) {
            active.push({
                type: BuffType.SLOW_TIME,
                icon: '⏱',
                remaining: this.getRemainingTime(BuffType.SLOW_TIME)
            });
        }
        
        if (this.buffs[BuffType.SHIELD].active) {
            active.push({
                type: BuffType.SHIELD,
                icon: '🛡',
                remaining: null
            });
        }
        
        return active;
    }
}