import { eventBus, Events } from '../core/eventbus.js';

export class AudioSystem {
    constructor() {
        this.context = null;
        this.enabled = true;
        this.initialized = false;
    }

    init() {
        if (this.initialized) return;
        
        try {
            this.context = new (window.AudioContext || window.webkitAudioContext)();
            this.initialized = true;
            
            // Listen for play sound events
            eventBus.on(Events.PLAY_SOUND, ({ type, options }) => {
                this.play(type, options);
            });
        } catch (e) {
            console.warn('Web Audio API not supported');
            this.enabled = false;
        }
    }

    resume() {
        if (this.context?.state === 'suspended') {
            this.context.resume();
        }
    }

    play(type, options = {}) {
        if (!this.enabled || !this.context) return;
        
        this.resume();
        
        const ctx = this.context;
        const now = ctx.currentTime;
        
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        switch (type) {
            case 'pop':
                this._playPop(osc, gain, now);
                break;
            case 'bonus':
                this._playBonus(osc, gain, now);
                break;
            case 'bad':
                this._playBad(osc, gain, now);
                break;
            case 'combo':
                this._playCombo(osc, gain, now, options.combo || 1);
                break;
            case 'rare':
                this._playRare(osc, gain, now);
                break;
            case 'miss':
                this._playMiss(osc, gain, now);
                break;
            default:
                return;
        }
    }

    _playPop(osc, gain, now) {
        osc.frequency.setValueAtTime(600 + Math.random() * 200, now);
        osc.frequency.exponentialRampToValueAtTime(200, now + 0.1);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
    }

    _playBonus(osc, gain, now) {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523, now);      // C5
        osc.frequency.setValueAtTime(659, now + 0.1); // E5
        osc.frequency.setValueAtTime(784, now + 0.2); // G5
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
    }


    _playBad(osc, gain, now) {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.exponentialRampToValueAtTime(50, now + 0.2);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.2);
    }

    _playCombo(osc, gain, now, combo) {
        const freq = 400 + combo * 50;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.15);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.15);
    }

    _playRare(osc, gain, now) {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.setValueAtTime(1000, now + 0.1);
        osc.frequency.setValueAtTime(1200, now + 0.2);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.4);
    }

    _playMiss(osc, gain, now) {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.3);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
    }

    setEnabled(enabled) {
        this.enabled = enabled;
    }
}