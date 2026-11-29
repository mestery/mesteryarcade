// Shared WebAudio sound engine for Mestery Arcade.
// A single module used by all four games. No assets, no dependencies.
// Sound starts only after a user gesture (tap or keypress). Headless tests
// pass ?sound=off and never initialize audio.
(function () {
    'use strict';

    const qs = new URLSearchParams(window.location.search);

    const SFX = {
        ctx: null,
        master: null,
        musicGain: null,
        enabled: !qs.has('sound') || qs.get('sound') !== 'off',
        muted: localStorage.getItem('arcade_muted') === '1',
        musicOn: localStorage.getItem('arcade_music') !== '0',
        musicTimers: [],
        musicTheme: null,

        isEnabled() {
            return this.enabled && !this.muted;
        },

        ensure() {
            if (!this.enabled || this.muted) return false;
            if (this.ctx) {
                if (this.ctx.state === 'suspended') this.ctx.resume();
                return true;
            }
            const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextCtor) return false;
            try {
                this.ctx = new AudioContextCtor();
                this.master = this.ctx.createGain();
                this.master.gain.value = 0.35;
                this.master.connect(this.ctx.destination);
                this.musicGain = this.ctx.createGain();
                this.musicGain.gain.value = 0.28;
                this.musicGain.connect(this.master);
            } catch (e) {
                this.enabled = false;
                return false;
            }
            return true;
        },

        tone(freq, duration, options) {
            if (!this.ensure() || !this.isEnabled()) return;
            options = options || {};
            const start = this.ctx.currentTime + (options.delay || 0);
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = options.type || 'square';
            osc.frequency.setValueAtTime(freq, start);
            if (options.sweepTo) {
                osc.frequency.exponentialRampToValueAtTime(options.sweepTo, start + duration);
            }
            let vol = options.volume || 0.5;
            gain.gain.setValueAtTime(vol, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
            osc.connect(gain).connect(options.music ? this.musicGain : this.master);
            osc.start(start);
            osc.stop(start + duration + 0.02);
        },

        noise(duration, options) {
            if (!this.ensure() || !this.isEnabled()) return;
            options = options || {};
            const start = this.ctx.currentTime + (options.delay || 0);
            const bufferSize = Math.floor(this.ctx.sampleRate * duration);
            const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
            const source = this.ctx.createBufferSource();
            source.buffer = buffer;
            const filter = this.ctx.createBiquadFilter();
            filter.type = options.filterType || 'lowpass';
            filter.frequency.setValueAtTime(options.frequency || 1200, start);
            if (options.sweepFrequency) {
                filter.frequency.exponentialRampToValueAtTime(options.sweepFrequency, start + duration);
            }
            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(options.volume || 0.4, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
            source.connect(filter).connect(gain).connect(this.master);
            source.start(start);
            source.stop(start + duration + 0.02);
        },

        // ---- sound effects ----
        play(name) {
            if (!this.ensure() || !this.isEnabled()) return;
            switch (name) {
                case 'shoot':
                    this.tone(880, 0.12, { type: 'square', sweepTo: 220, volume: 0.35 });
                    break;
                case 'laser':
                    this.tone(1200, 0.18, { type: 'sawtooth', sweepTo: 200, volume: 0.3 });
                    break;
                case 'explosion':
                    this.noise(0.45, { frequency: 900, sweepFrequency: 90, volume: 0.5 });
                    this.tone(140, 0.4, { type: 'sawtooth', sweepTo: 40, volume: 0.4 });
                    break;
                case 'bigExplosion':
                    this.noise(0.7, { frequency: 700, sweepFrequency: 60, volume: 0.6 });
                    this.tone(90, 0.6, { type: 'sawtooth', sweepTo: 30, volume: 0.5 });
                    break;
                case 'hit':
                    this.tone(180, 0.25, { type: 'sine', sweepTo: 50, volume: 0.5 });
                    this.noise(0.2, { frequency: 500, volume: 0.35 });
                    break;
                case 'pop':
                    this.tone(620, 0.07, { type: 'sine', sweepTo: 900, volume: 0.3 });
                    break;
                case 'score':
                    this.tone(660, 0.08, { type: 'sine', volume: 0.3 });
                    this.tone(990, 0.12, { type: 'sine', volume: 0.3, delay: 0.07 });
                    break;
                case 'powerup':
                    this.tone(523, 0.09, { type: 'square', volume: 0.32 });
                    this.tone(784, 0.09, { type: 'square', volume: 0.32, delay: 0.08 });
                    this.tone(1047, 0.16, { type: 'square', volume: 0.32, delay: 0.16 });
                    break;
                case 'powerdown':
                    this.tone(1047, 0.1, { type: 'square', volume: 0.3 });
                    this.tone(523, 0.18, { type: 'square', volume: 0.3, delay: 0.1 });
                    break;
                case 'eatGhost':
                    this.tone(880, 0.07, { type: 'triangle', volume: 0.35 });
                    this.tone(1320, 0.12, { type: 'triangle', volume: 0.35, delay: 0.06 });
                    break;
                case 'jump':
                    this.tone(260, 0.18, { type: 'square', sweepTo: 620, volume: 0.35 });
                    break;
                case 'barrel':
                    this.noise(0.3, { frequency: 1400, sweepFrequency: 250, volume: 0.3 });
                    break;
                case 'whoosh':
                    this.noise(0.25, { frequency: 2000, sweepFrequency: 200, volume: 0.3 });
                    break;
                case 'gameover':
                    this.tone(330, 0.22, { type: 'square', volume: 0.35 });
                    this.tone(247, 0.22, { type: 'square', volume: 0.35, delay: 0.2 });
                    this.tone(165, 0.4, { type: 'square', volume: 0.35, delay: 0.4 });
                    break;
                case 'win':
                    this.tone(523, 0.12, { type: 'square', volume: 0.35 });
                    this.tone(659, 0.12, { type: 'square', volume: 0.35, delay: 0.1 });
                    this.tone(784, 0.12, { type: 'square', volume: 0.35, delay: 0.2 });
                    this.tone(1047, 0.32, { type: 'square', volume: 0.4, delay: 0.3 });
                    break;
                case 'start':
                    this.tone(523, 0.1, { type: 'square', volume: 0.3 });
                    this.tone(784, 0.14, { type: 'square', volume: 0.3, delay: 0.09 });
                    break;
                case 'lifeLost':
                    this.tone(392, 0.15, { type: 'triangle', sweepTo: 196, volume: 0.4 });
                    break;
                default:
                    this.tone(440, 0.1, { type: 'square', volume: 0.3 });
            }
        },

        // ---- music ----
        _musicPatterns: {
            spaceinvaders: {
                bpm: 132,
                bass: [196, 196, 220, 247, 196, 196, 175, 165],
                arp: [392, 523, 659, 523, 392, 587, 659, 784]
            },
            asteroids: {
                bpm: 108,
                bass: [110, 124, 131, 98, 110, 124, 131, 98],
                arp: [220, 262, 330, 262, 220, 294, 330, 392]
            },
            donkeykong: {
                bpm: 140,
                bass: [294, 294, 262, 262, 330, 330, 247, 247],
                arp: [392, 392, 440, 440, 523, 523, 392, 330]
            },
            mrspacman: {
                bpm: 120,
                bass: [174, 174, 196, 174, 196, 174, 220, 174],
                arp: [349, 349, 392, 349, 392, 349, 440, 587]
            }
        },

        music(theme) {
            if (!this.musicOn || this.muted || !this.enabled) return;
            this.stopMusic();
            if (!this.ensure()) return;
            const pattern = this._musicPatterns[theme];
            if (!pattern) return;
            this.musicTheme = theme;
            const stepMs = 60000 / pattern.bpm / 2; // eighth notes
            let step = 0;
            const playStep = () => {
                if (!this.isEnabled() || this.muted || !this.musicOn) return;
                const bassFreq = pattern.bass[step % pattern.bass.length];
                const arpFreq = pattern.arp[step % pattern.arp.length];
                this.tone(bassFreq, stepMs / 1300, { type: 'square', volume: 0.25, music: true });
                if (step % 2 === 0) {
                    this.tone(arpFreq, stepMs / 1500, { type: 'triangle', volume: 0.16, music: true });
                }
                step++;
            };
            playStep();
            this.musicTimers.push(setInterval(playStep, stepMs));
        },

        stopMusic() {
            this.musicTimers.forEach(t => clearInterval(t));
            this.musicTimers = [];
        },

        // ---- mute toggle ----
        setMuted(muted) {
            this.muted = muted;
            localStorage.setItem('arcade_muted', muted ? '1' : '0');
            if (muted) {
                this.stopMusic();
            } else if (this.musicTheme) {
                this.music(this.musicTheme);
            }
            this._syncButtons();
        },

        toggle() {
            this.setMuted(!this.muted);
            return this.muted;
        },

        _syncButtons() {
            document.querySelectorAll('.sfx-toggle').forEach(btn => {
                btn.textContent = this.muted ? '🔇' : '🔊';
                btn.setAttribute('aria-pressed', String(this.muted));
                btn.setAttribute('aria-label', this.muted ? 'Unmute sound' : 'Mute sound');
            });
        },

        // Wire a button in the page: a single click anywhere, never a game key.
        bindToggle(btnId) {
            const btn = document.getElementById(btnId);
            if (!btn) return;
            const onClick = () => {
                this.ensure();
                this.toggle();
            };
            btn.addEventListener('click', onClick);
            this._syncButtons();
        }
    };

    window.SFX = SFX;
})();
