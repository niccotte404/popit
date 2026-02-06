import { eventBus, Events } from '../core/eventbus.js';
import { apiClient } from '../api/apiclient.js';

export class Overlay {
    constructor() {
        this.menuOverlay = document.getElementById('menu-overlay');
        this.gameoverOverlay = document.getElementById('gameover-overlay');
        this.leaderboardOverlay = document.getElementById('leaderboard-overlay');
        this.loadingEl = document.getElementById('loading');
        
        this.nicknameInput = document.getElementById('nickname');
        
        this.finalScoreEl = document.getElementById('final-score');
        this.rankEl = document.getElementById('rank');
        this.bestScoreEl = document.getElementById('best-score');
        this.validationEl = document.getElementById('validation-status');
        this.maxComboEl = document.getElementById('max-combo');
        
        this.leaderboardList = document.getElementById('leaderboard-list');
        
        this.current = 'menu';
    }

    show(name) {
        this.menuOverlay?.classList.remove('active');
        this.gameoverOverlay?.classList.remove('active');
        this.leaderboardOverlay?.classList.remove('active');
        
        this.current = name;
        
        switch (name) {
            case 'menu':
                this.menuOverlay?.classList.add('active');
                break;
            case 'gameover':
                this.gameoverOverlay?.classList.add('active');
                break;
            case 'leaderboard':
                this.leaderboardOverlay?.classList.add('active');
                break;
        }
        
        eventBus.emit(name ? Events.OVERLAY_SHOW : Events.OVERLAY_HIDE, { overlay: name });
    }

    hide() {
        this.show(null);
    }

    setLoading(visible) {
        this.loadingEl?.classList.toggle('active', visible);
    }

    getNickname() {
        return this.nicknameInput?.value.trim() || 'PLAYER';
    }

    showGameOver(results) {
        if (this.finalScoreEl) {
            this.finalScoreEl.textContent = results.score;
        }
        
        if (this.rankEl) {
            this.rankEl.textContent = `#${results.rank}`;
        }
        
        if (this.bestScoreEl) {
            this.bestScoreEl.textContent = results.best;
        }
        
        if (this.maxComboEl) {
            this.maxComboEl.textContent = results.maxCombo || 0;
        }
        
        if (this.validationEl) {
            if (results.validated === true) {
                this.validationEl.textContent = '✓ Verified';
                this.validationEl.className = 'validation valid';
            } else if (results.validated === false) {
                this.validationEl.textContent = '⚠ Suspicious';
                this.validationEl.className = 'validation invalid';
            } else {
                this.validationEl.textContent = '';
            }
        }
        
        this.show('gameover');
    }

    async showLeaderboard() {
        this.show('leaderboard');
        this.setLoading(true);
        
        try {
            const data = await apiClient.getLeaderboard(10);
            this._renderLeaderboard(data.items || []);
        } catch (error) {
            console.error('Failed to load leaderboard:', error);
            this._renderLeaderboard([]);
        }
        
        this.setLoading(false);
    }

    _renderLeaderboard(items) {
        if (!this.leaderboardList) return;
        
        if (items.length === 0) {
            this.leaderboardList.innerHTML = `
                <div class="leaderboard-item">
                    <span style="color: var(--text-dim)">No scores yet!</span>
                </div>
            `;
            return;
        }
        
        this.leaderboardList.innerHTML = items.map((item, i) => {
            const topClass = i === 0 ? ' top-1' : i === 1 ? ' top-2' : i === 2 ? ' top-3' : '';
            const validIcon = item.validated ? ' ✓' : '';
            
            return `
                <div class="leaderboard-item${topClass}">
                    <span class="lb-rank">${i + 1}</span>
                    <span class="lb-name">${this._escapeHtml(item.nickname)}${validIcon}</span>
                    <span class="lb-score">${item.score}</span>
                </div>
            `;
        }).join('');
    }

    _escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    isVisible() {
        return this.current !== null;
    }

    getCurrent() {
        return this.current;
    }
}