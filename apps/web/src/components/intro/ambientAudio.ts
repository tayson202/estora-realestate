/**
 * Ambient cinematic soundscape synthesizer using Web Audio API.
 * Strictly muted by default and only started upon explicit user interaction.
 */
export class ArchitecturalAmbientAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private oscs: OscillatorNode[] = [];
  private isPlaying = false;

  public startUnmuted() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, this.ctx.currentTime);
      filter.connect(this.masterGain);

      // Warm D-minor/ninth architectural drone (D2, A2, E3, F#3)
      const freqs = [73.42, 110.0, 164.81, 185.0];
      freqs.forEach((f, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, this.ctx.currentTime);
        oscGain.gain.setValueAtTime(idx === 0 ? 0.25 : 0.12, this.ctx.currentTime);
        osc.connect(oscGain);
        oscGain.connect(filter);
        osc.start();
        this.oscs.push(osc);
      });
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.linearRampToValueAtTime(0.14, this.ctx.currentTime + 0.8);
    }
    this.isPlaying = true;
  }

  public mute() {
    if (this.ctx && this.masterGain && this.isPlaying) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, this.ctx.currentTime + 0.35);
    }
    this.isPlaying = false;
  }

  public dispose() {
    try {
      this.oscs.forEach((o) => {
        try {
          o.stop();
        } catch {
          // ignore
        }
      });
      this.oscs = [];
      if (this.ctx) {
        void this.ctx.close();
        this.ctx = null;
      }
    } catch {
      // ignore
    }
  }
}
