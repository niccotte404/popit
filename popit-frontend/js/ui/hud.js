import { eventBus, Events } from '../core/eventbus.js';

export class HUD {
    constructor() {
        this.scoreEl = document.getElementById('score');
        this.livesEl = document.getElementById('lives');
        this.buffsEl = document.getElementById('buffs');
        this.levelEl = document.getElementById('level');
        
        this.score = 0;
        this.lives = 3;
        this.maxLives = 3;
        this.level = 1;
        this.buffs = [];
        
        eventBus.on(Events.UI_UPDATE, (state) => this.update(state));
    }

    update(state) {
        if (state.score !== undefined) this.score = state.score;
        if (state.lives !== undefined) this.lives = state.lives;
        if (state.maxLives !== undefined) this.maxLives = state.maxLives;
        if (state.level !== undefined) this.level = state.level;
        if (state.buffs !== undefined) this.buffs = state.buffs;
        
        this.render();
    }

    render() {
        this._renderScore();
        this._renderLives();
        this._renderBuffs();
        this._renderLevel();
    }

    _renderScore() {
        if (this.scoreEl) {
            this.scoreEl.textContent = this.score;
        }
    }

    _renderLives() {
        if (!this.livesEl) return;
        
        this.livesEl.innerHTML = '';
        
        for (let i = 0; i < this.maxLives; i++) {
            const life = document.createElement('div');
            life.className = 'life' + (i >= this.lives ? ' lost' : '');
            this.livesEl.appendChild(life);
        }
    }

    _renderBuffs() {
        if (!this.buffsEl) return;
        
        this.buffsEl.innerHTML = '';
        
        for (const buff of this.buffs) {
            const el = document.createElement('div');
            el.className = `buff ${buff.type}`;
            
            let content = `<span>${buff.icon}</span>`;
            if (buff.remaining !== null) {
                content += `<span>${buff.remaining}s</span>`;
            }
            
            el.innerHTML = content;
            this.buffsEl.appendChild(el);
        }
    }

    _renderLevel() {
        if (this.levelEl) {
            this.levelEl.textContent = `LV ${this.level}`;
        }
    }

    setLives(lives, maxLives) {
        this.lives = lives;
        this.maxLives = maxLives;
        this._renderLives();
    }

    setScore(score) {
        this.score = score;
        this._renderScore();
    }

    setBuffs(buffs) {
        this.buffs = buffs;
        this._renderBuffs();
    }

    setLevel(level) {
        this.level = level;
        this._renderLevel();
    }
}