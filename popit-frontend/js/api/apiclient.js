import { API_BASE, CLIENT_VERSION } from '../config.js';

export class ApiClient {
    constructor() {
        this.baseUrl = API_BASE;
        this.sessionId = null;
    }

    async _request(endpoint, method = 'GET', body = null) {
        const options = {
            method,
            headers: { 'Content-Type': 'application/json' }
        };
        
        if (body) {
            options.body = JSON.stringify(body);
        }
        
        const response = await fetch(this.baseUrl + endpoint, options);
        
        if (!response.ok) {
            const error = await response.json().catch(() => ({ error: 'Unknown error' }));
            throw new Error(error.error || `HTTP ${response.status}`);
        }
        
        return response.json();
    }

    async createSession(nickname) {
        const data = await this._request('/session', 'POST', {
            nickname,
            clientVersion: CLIENT_VERSION
        });
        
        this.sessionId = data.sessionId;
        return data;
    }

    async getConfig() {
        return this._request('/config');
    }

    async sendEvents(events) {
        if (!this.sessionId) {
            throw new Error('No active session');
        }
        
        return this._request('/events', 'POST', {
            sessionId: this.sessionId,
            events
        });
    }

    async submitScore(score, maxCombo, gameTime) {
        if (!this.sessionId) {
            throw new Error('No active session');
        }
        
        return this._request('/score', 'POST', {
            sessionId: this.sessionId,
            score,
            maxCombo,
            gameTime: Math.floor(gameTime)
        });
    }

    async getLeaderboard(limit = 10) {
        return this._request(`/leaderboard?limit=${limit}`);
    }
    async healthCheck() {
        return this._request('/health');
    }

    getSessionId() {
        return this.sessionId;
    }

    clearSession() {
        this.sessionId = null;
    }
}

export const apiClient = new ApiClient();