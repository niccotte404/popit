import { eventBus, Events } from './EventBus.js';
import { GameLoop } from './GameLoop.js';

export const GameState = {
    IDLE: 'idle',
    PLAYING: 'playing',
    PAUSED: 'paused',
    GAME_OVER: 'gameOver'
};

export class Game {
    constructor() {
        this.state = GameState.IDLE;
        this.loop = new GameLoop();
        this.systems = new Map();
        
        this.sessionId = null;
        this.nickname = '';
        this.config = null;
        
        this.score = 0;
        this.lives = 3;
        this.maxLives = 3;
        this.gameTime = 0;
        
        this._update = this._update.bind(this);
    }

    registerSystem(name, system) {
        this.systems.set(name, system);
        
        if (typeof system.update === 'function') {
            this.loop.onUpdate((dt) => {
                if (this.state === GameState.PLAYING) {
                    system.update(dt);
                }
            });
        }
        
        if (typeof system.render === 'function') {
            this.loop.onRender(() => system.render());
        }
    }

    getSystem(name) {
        return this.systems.get(name);
    }

    init(sessionId, config, nickname) {
        this.sessionId = sessionId;
        this.config = config;
        this.nickname = nickname;
        this.maxLives = config.maxLives || 3;
        
        // Initialize systems that need config
        this.systems.forEach(system => {
            if (typeof system.init === 'function') {
                system.init(config);
            }
        });
    }

    start() {
        if (this.state === GameState.PLAYING) return;

        this.reset();
        this.state = GameState.PLAYING;
        this.loop.start();
        
        this.loop.onUpdate(this._update);
        
        eventBus.emit(Events.GAME_START, { nickname: this.nickname });
    }

    pause() {
        if (this.state !== GameState.PLAYING) return;
        
        this.state = GameState.PAUSED;
        eventBus.emit(Events.GAME_PAUSE);
    }

    resume() {
        if (this.state !== GameState.PAUSED) return;
        
        this.state = GameState.PLAYING;
        eventBus.emit(Events.GAME_RESUME);
    }

    gameOver() {
        if (this.state === GameState.GAME_OVER) return;
        
        this.state = GameState.GAME_OVER;
        this.loop.stop();
        
        eventBus.emit(Events.GAME_OVER, {
            score: this.score,
            gameTime: this.gameTime,
            nickname: this.nickname
        });
    }

    reset() {
        this.score = 0;
        this.lives = this.maxLives;
        this.gameTime = 0;
        
        this.systems.forEach(system => {
            if (typeof system.reset === 'function') {
                system.reset();
            }
        });
        
        eventBus.emit(Events.GAME_RESET);
        eventBus.emit(Events.UI_UPDATE, this.getState());
    }

    addScore(points) {
        this.score += points;
        eventBus.emit(Events.SCORE_UPDATE, { score: this.score, added: points });
        eventBus.emit(Events.UI_UPDATE, this.getState());
    }

    loseLife() {
        this.lives--;
        eventBus.emit(Events.LIFE_LOST, { lives: this.lives });
        eventBus.emit(Events.UI_UPDATE, this.getState());
        
        if (this.lives <= 0) {
            this.gameOver();
        }
    }

    gainLife() {
        if (this.lives < this.maxLives) {
            this.lives++;
            eventBus.emit(Events.LIFE_GAINED, { lives: this.lives });
            eventBus.emit(Events.UI_UPDATE, this.getState());
        }
    }

    _update(dt) {
        if (this.state !== GameState.PLAYING) return;
        this.gameTime += dt;
    }

    getState() {
        return {
            state: this.state,
            score: this.score,
            lives: this.lives,
            maxLives: this.maxLives,
            gameTime: this.gameTime,
            sessionId: this.sessionId,
            nickname: this.nickname
        };
    }

    isPlaying() {
        return this.state === GameState.PLAYING;
    }
}