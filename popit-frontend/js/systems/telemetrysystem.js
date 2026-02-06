import { eventBus, Events } from '../core/eventbus.js';
import { apiClient } from '../api/apiclient.js';

export class TelemetrySystem {
    constructor() {
        this.events = [];
        this.lastFlush = 0;
        this.flushInterval = 5000;
        this.flushThreshold = 15;
        
        this.gameTime = 0;
        
        this._setupListeners();
    }

    _setupListeners() {
        eventBus.on(Events.BALL_SPAWN, (data) => {
            this.addEvent('SPAWN', data);
        });
        
        eventBus.on(Events.BALL_TAP, (data) => {
            this.addEvent('TAP', data);
        });
        
        eventBus.on(Events.BALL_MISS, (data) => {
            this.addEvent('MISS', data);
        });
        
        eventBus.on(Events.BUFF_ACTIVATE, (data) => {
            this.addEvent('BONUS_PICK', data);
        });
    }

    reset() {
        this.events = [];
        this.lastFlush = Date.now();
        this.gameTime = 0;
    }

    setGameTime(gameTime) {
        this.gameTime = gameTime;
    }

    addEvent(type, data = {}) {
        this.events.push({
            t: Date.now(),
            gt: Math.floor(this.gameTime * 1000),
            type,
            ...data
        });
        
        if (this.events.length >= this.flushThreshold) {
            this.flush();
        }
    }

    update() {
        if (Date.now() - this.lastFlush > this.flushInterval && this.events.length > 0) {
            this.flush();
        }
    }

    async flush() {
        if (this.events.length === 0) return;
        
        const eventsToSend = [...this.events];
        this.events = [];
        this.lastFlush = Date.now();
        
        try {
            await apiClient.sendEvents(eventsToSend);
        } catch (error) {
            console.warn('Failed to send telemetry:', error);
        }
    }

    async flushAll() {
        await this.flush();
    }
}