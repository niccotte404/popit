import { eventBus, Events } from '../core/eventbus.js';

export class InputSystem {
    constructor(canvas) {
        this.canvas = canvas;
        this.enabled = true;
        
        this.onTap = null;
        
        this._handleClick = this._handleClick.bind(this);
        this._handleTouch = this._handleTouch.bind(this);
        
        this.canvas.addEventListener('click', this._handleClick);
        this.canvas.addEventListener('touchstart', this._handleTouch, { passive: false });
    }

    setTapCallback(callback) {
        this.onTap = callback;
    }

    setEnabled(enabled) {
        this.enabled = enabled;
    }

    _handleClick(e) {
        if (!this.enabled) return;
        
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        this._processTap(x, y);
    }

    _handleTouch(e) {
        e.preventDefault();
        if (!this.enabled) return;
        
        const rect = this.canvas.getBoundingClientRect();
        
        for (const touch of e.changedTouches) {
            const x = touch.clientX - rect.left;
            const y = touch.clientY - rect.top;
            this._processTap(x, y);
        }
    }

    _processTap(x, y) {
        eventBus.emit('input:tap', { x, y });
        
        if (this.onTap) {
            this.onTap(x, y);
        }
    }

    destroy() {
        this.canvas.removeEventListener('click', this._handleClick);
        this.canvas.removeEventListener('touchstart', this._handleTouch);
    }
}