export class EventBus {
    constructor() {
        this.listeners = new Map();
    }

    on(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, new Set());
        }
        this.listeners.get(event).add(callback);

        return () => this.off(event, callback);
    }

    once(event, callback) {
        const wrapper = (...args) => {
            this.off(event, wrapper);
            callback(...args);
        };
        this.on(event, wrapper);
    }

    off(event, callback) {
        if (this.listeners.has(event)) {
            this.listeners.get(event).delete(callback);
        }
    }

    emit(event, data) {
        if (this.listeners.has(event)) {
            this.listeners.get(event).forEach(callback => {
                try {
                    callback(data);
                } catch (error) {
                    console.error(`Error in event handler for "${event}":`, error);
                }
            });
        }
    }

    clear(event) {
        if (event) {
            this.listeners.delete(event);
        } else {
            this.listeners.clear();
        }
    }
}

export const Events = {
    GAME_START: 'game:start',
    GAME_PAUSE: 'game:pause',
    GAME_RESUME: 'game:resume',
    GAME_OVER: 'game:over',
    GAME_RESET: 'game:reset',

    BALL_SPAWN: 'ball:spawn',
    BALL_TAP: 'ball:tap',
    BALL_MISS: 'ball:miss',
    BALL_POP: 'ball:pop',

    SCORE_UPDATE: 'score:update',
    COMBO_UPDATE: 'combo:update',
    COMBO_BREAK: 'combo:break',

    BUFF_ACTIVATE: 'buff:activate',
    BUFF_EXPIRE: 'buff:expire',

    LIFE_LOST: 'player:lifeLost',
    LIFE_GAINED: 'player:lifeGained',

    DIFFICULTY_UPDATE: 'difficulty:update',

    UI_UPDATE: 'ui:update',
    OVERLAY_SHOW: 'overlay:show',
    OVERLAY_HIDE: 'overlay:hide',

    PARTICLE_SPAWN: 'particle:spawn',
    FLOATING_TEXT: 'floatingText:spawn',
    PLAY_SOUND: 'audio:play'
};

export const eventBus = new EventBus();