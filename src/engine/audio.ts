import {
  AppLanguage,
  DeviceId,
  MultimeterMode,
  MultimeterReading,
  PartSpec,
  ThermalProbeState,
  ToolId,
} from '../types/repair';

const FEMALE_CUSTOMER_NAMES = new Set([
  'Siti Nurhaliza',
  'Mei Ling',
  'Dewi Lestari',
  'Nadia Sofea',
  'Putri Amanda',
  'Hannah Wong',
]);

const VOWEL_FORMANTS: Record<string, [number, number]> = {
  a: [730, 1180],
  e: [510, 1850],
  i: [330, 2220],
  o: [490, 910],
  u: [350, 820],
};

interface SolderHumNodes {
  humOsc1: OscillatorNode;
  humOsc2: OscillatorNode;
  humFilter: BiquadFilterNode;
  humGain: GainNode;
  hissSource: AudioBufferSourceNode;
  hissFilter: BiquadFilterNode;
  hissGain: GainNode;
  busGain: GainNode;
}

interface FanLoopNodes {
  airSource: AudioBufferSourceNode;
  airFilter: BiquadFilterNode;
  bladeOsc: OscillatorNode;
  busGain: GainNode;
}

interface HotAirLoopNodes {
  airSource: AudioBufferSourceNode;
  airFilter: BiquadFilterNode;
  airGain: GainNode;
  motorOsc: OscillatorNode;
  motorGain: GainNode;
  busGain: GainNode;
}

export interface MultimeterAudioContext {
  mode: MultimeterMode;
  reading: MultimeterReading;
  part: PartSpec;
}

class RepairAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private enabled = true;
  private activeTool: ToolId = 'inspect';
  private isHoveringDevice = false;
  private hoverCategory: PartSpec['category'] | null = null;
  private solderHum: SolderHumNodes | null = null;
  private fanLoop: FanLoopNodes | null = null;
  private hotAirLoop: HotAirLoopNodes | null = null;
  private hotAirAirflow = 60;
  private hotAirTempC = 350;
  private poweredFanDevice: DeviceId | null = null;
  private voiceToken = 0;
  private voiceTimers: number[] = [];
  private activeVoiceEndCb: (() => void) | null = null;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!this.ctx || !this.masterGain) {
      if (!enabled) this.stopAllLoops();
      return;
    }

    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(enabled ? 0.85 : 0, now, 0.03);

    if (!enabled) {
      this.stopAllLoops();
      this.stopCustomerVoice();
    } else {
      if (this.activeTool === 'solder') {
        this.startSolderHum();
      } else if (this.activeTool === 'hot_air') {
        this.startHotAirLoop(this.hotAirAirflow, this.hotAirTempC);
      }
      if (this.poweredFanDevice) {
        this.startFanLoop(this.poweredFanDevice);
      }
    }
  }

  public unlock(): void {
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.15, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.enabled ? 0.85 : 0, this.ctx.currentTime);

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getOutputNode(ctx: AudioContext): AudioNode {
    return this.masterGain ?? ctx.destination;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  // ==========================================
  // CONTINUOUS AMBIENT LOOPS (SOLDER IRON & FAN)
  // ==========================================

  public setActiveToolLoop(tool: ToolId): void {
    this.activeTool = tool;
    if (!this.enabled) {
      this.stopSolderHum();
      this.stopHotAirLoop();
      return;
    }
    if (tool === 'solder') {
      this.stopHotAirLoop();
      this.startSolderHum();
    } else if (tool === 'hot_air') {
      this.stopSolderHum();
      this.startHotAirLoop(this.hotAirAirflow, this.hotAirTempC);
    } else {
      this.stopSolderHum();
      this.stopHotAirLoop();
    }
  }

  public setHotAirParams(airflowPct: number, tempC: number, isBlowingOnBoard = false): void {
    this.hotAirAirflow = Math.max(10, Math.min(100, airflowPct));
    this.hotAirTempC = Math.max(100, Math.min(480, tempC));
    if (!this.ctx || !this.hotAirLoop || !this.enabled) return;

    const now = this.ctx.currentTime;
    const airNorm = (this.hotAirAirflow - 10) / 90; // 0..1
    const tempNorm = (this.hotAirTempC - 100) / 380; // 0..1
    const boost = isBlowingOnBoard ? 1.35 : 0.72;

    this.hotAirLoop.airFilter.frequency.setTargetAtTime(
      520 + airNorm * 1450 + tempNorm * 280,
      now,
      0.06,
    );
    this.hotAirLoop.airGain.gain.setTargetAtTime(
      (0.01 + airNorm * 0.032) * boost,
      now,
      0.06,
    );
    this.hotAirLoop.motorOsc.frequency.setTargetAtTime(115 + airNorm * 165, now, 0.06);
    this.hotAirLoop.motorGain.gain.setTargetAtTime(
      (0.004 + airNorm * 0.008) * boost,
      now,
      0.06,
    );
  }

  public setToolHoverActive(hovering: boolean, category: PartSpec['category'] | null = null): void {
    if (this.isHoveringDevice === hovering && this.hoverCategory === category) return;
    this.isHoveringDevice = hovering;
    this.hoverCategory = category;

    if (!this.ctx || !this.solderHum) return;
    const now = this.ctx.currentTime;
    const isMetalThermal =
      category === 'Pendingin & Termal' || category === 'Casing & Sekrup';
    const targetHiss = hovering ? (isMetalThermal ? 0.0085 : 0.0072) : 0.0032;
    const targetFreq = hovering ? (isMetalThermal ? 3600 : 4800) : 4400;

    this.solderHum.hissGain.gain.cancelScheduledValues(now);
    this.solderHum.hissGain.gain.setTargetAtTime(targetHiss, now, 0.08);
    this.solderHum.hissFilter.frequency.cancelScheduledValues(now);
    this.solderHum.hissFilter.frequency.setTargetAtTime(targetFreq, now, 0.08);
  }

  public setPoweredFanActive(active: boolean, deviceId: DeviceId): void {
    const hasFan = deviceId === 'laptop' || deviceId === 'psu';
    if (!active || !hasFan) {
      this.poweredFanDevice = null;
      this.stopFanLoop();
      return;
    }
    this.poweredFanDevice = deviceId;
    if (this.enabled) {
      this.startFanLoop(deviceId);
    }
  }

  private startSolderHum(): void {
    if (this.solderHum || !this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const busGain = ctx.createGain();
    busGain.gain.setValueAtTime(0.0001, now);
    busGain.gain.linearRampToValueAtTime(1.0, now + 0.18);
    busGain.connect(out);

    // Subtle 60Hz transformer + 120Hz heater coil hum
    const humFilter = ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.setValueAtTime(220, now);

    const humGain = ctx.createGain();
    humGain.gain.setValueAtTime(0.014, now);
    humFilter.connect(humGain);
    humGain.connect(busGain);

    const humOsc1 = ctx.createOscillator();
    humOsc1.type = 'sine';
    humOsc1.frequency.setValueAtTime(60, now);
    humOsc1.connect(humFilter);

    const humOsc2 = ctx.createOscillator();
    humOsc2.type = 'triangle';
    humOsc2.frequency.setValueAtTime(120, now);
    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.35, now);
    humOsc2.connect(osc2Gain);
    osc2Gain.connect(humFilter);

    // Faint ceramic 350°C tip thermal air hiss
    const hissSource = ctx.createBufferSource();
    hissSource.buffer = this.getNoiseBuffer(ctx);
    hissSource.loop = true;

    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = 'bandpass';
    hissFilter.frequency.setValueAtTime(4400, now);
    hissFilter.Q.setValueAtTime(2.2, now);

    const hissGain = ctx.createGain();
    hissGain.gain.setValueAtTime(this.isHoveringDevice ? 0.0072 : 0.0032, now);

    hissSource.connect(hissFilter);
    hissFilter.connect(hissGain);
    hissGain.connect(busGain);

    humOsc1.start(now);
    humOsc2.start(now);
    hissSource.start(now);

    this.solderHum = {
      humOsc1,
      humOsc2,
      humFilter,
      humGain,
      hissSource,
      hissFilter,
      hissGain,
      busGain,
    };
  }

  private stopSolderHum(): void {
    const nodes = this.solderHum;
    if (!nodes) return;
    this.solderHum = null;

    const ctx = this.ctx;
    if (!ctx) return;

    const now = ctx.currentTime;
    try {
      nodes.busGain.gain.cancelScheduledValues(now);
      nodes.busGain.gain.setValueAtTime(nodes.busGain.gain.value, now);
      nodes.busGain.gain.linearRampToValueAtTime(0.0001, now + 0.09);
      const stopAt = now + 0.11;
      nodes.humOsc1.stop(stopAt);
      nodes.humOsc2.stop(stopAt);
      nodes.hissSource.stop(stopAt);
      window.setTimeout(() => {
        try {
          nodes.busGain.disconnect();
        } catch {
          // ignore already disconnected
        }
      }, 150);
    } catch {
      // ignore cleanup race
    }
  }

  private startFanLoop(deviceId: DeviceId): void {
    if (this.fanLoop || !this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const busGain = ctx.createGain();
    busGain.gain.setValueAtTime(0.0001, now);
    busGain.gain.linearRampToValueAtTime(1.0, now + 0.55);
    busGain.connect(out);

    // Filtered airflow noise (laptop blower is higher/tighter, PSU 120mm fan is lower/wider)
    const airSource = ctx.createBufferSource();
    airSource.buffer = this.getNoiseBuffer(ctx);
    airSource.loop = true;

    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.setValueAtTime(deviceId === 'laptop' ? 760 : 420, now);
    airFilter.Q.setValueAtTime(deviceId === 'laptop' ? 1.8 : 1.3, now);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(deviceId === 'laptop' ? 0.015 : 0.013, now);

    airSource.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(busGain);

    // Faint motor blade-pass hum
    const bladeOsc = ctx.createOscillator();
    bladeOsc.type = 'sine';
    bladeOsc.frequency.setValueAtTime(deviceId === 'laptop' ? 172 : 98, now);
    const bladeGain = ctx.createGain();
    bladeGain.gain.setValueAtTime(0.0045, now);
    bladeOsc.connect(bladeGain);
    bladeGain.connect(busGain);

    airSource.start(now);
    bladeOsc.start(now);

    this.fanLoop = { airSource, airFilter, bladeOsc, busGain };
  }

  private stopFanLoop(): void {
    const nodes = this.fanLoop;
    if (!nodes) return;
    this.fanLoop = null;

    const ctx = this.ctx;
    if (!ctx) return;

    const now = ctx.currentTime;
    try {
      nodes.busGain.gain.cancelScheduledValues(now);
      nodes.busGain.gain.setValueAtTime(nodes.busGain.gain.value, now);
      nodes.busGain.gain.linearRampToValueAtTime(0.0001, now + 0.14);
      const stopAt = now + 0.16;
      nodes.airSource.stop(stopAt);
      nodes.bladeOsc.stop(stopAt);
      window.setTimeout(() => {
        try {
          nodes.busGain.disconnect();
        } catch {
          // ignore
        }
      }, 200);
    } catch {
      // ignore cleanup race
    }
  }

  private startHotAirLoop(airflowPct: number, tempC: number): void {
    if (this.hotAirLoop || !this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);
    const airNorm = Math.max(0, Math.min(1, (airflowPct - 10) / 90));
    const tempNorm = Math.max(0, Math.min(1, (tempC - 100) / 380));

    const busGain = ctx.createGain();
    busGain.gain.setValueAtTime(0.0001, now);
    busGain.gain.linearRampToValueAtTime(1.0, now + 0.25);
    busGain.connect(out);

    const airSource = ctx.createBufferSource();
    airSource.buffer = this.getNoiseBuffer(ctx);
    airSource.loop = true;

    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.setValueAtTime(520 + airNorm * 1450 + tempNorm * 280, now);
    airFilter.Q.setValueAtTime(1.25, now);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime((0.01 + airNorm * 0.032) * 0.72, now);

    airSource.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(busGain);

    const motorOsc = ctx.createOscillator();
    motorOsc.type = 'triangle';
    motorOsc.frequency.setValueAtTime(115 + airNorm * 165, now);

    const motorFilter = ctx.createBiquadFilter();
    motorFilter.type = 'lowpass';
    motorFilter.frequency.setValueAtTime(340, now);

    const motorGain = ctx.createGain();
    motorGain.gain.setValueAtTime((0.004 + airNorm * 0.008) * 0.72, now);

    motorOsc.connect(motorFilter);
    motorFilter.connect(motorGain);
    motorGain.connect(busGain);

    airSource.start(now);
    motorOsc.start(now);

    this.hotAirLoop = { airSource, airFilter, airGain, motorOsc, motorGain, busGain };
  }

  private stopHotAirLoop(): void {
    const nodes = this.hotAirLoop;
    if (!nodes) return;
    this.hotAirLoop = null;

    const ctx = this.ctx;
    if (!ctx) return;

    const now = ctx.currentTime;
    try {
      nodes.busGain.gain.cancelScheduledValues(now);
      nodes.busGain.gain.setValueAtTime(nodes.busGain.gain.value, now);
      nodes.busGain.gain.linearRampToValueAtTime(0.0001, now + 0.12);
      const stopAt = now + 0.14;
      nodes.airSource.stop(stopAt);
      nodes.motorOsc.stop(stopAt);
      window.setTimeout(() => {
        try {
          nodes.busGain.disconnect();
        } catch {
          // ignore
        }
      }, 180);
    } catch {
      // ignore cleanup race
    }
  }

  public stopAllLoops(): void {
    this.poweredFanDevice = null;
    this.stopSolderHum();
    this.stopFanLoop();
    this.stopHotAirLoop();
  }

  // ==========================================
  // TOOL PICKUP & SELECTOR SFX
  // ==========================================

  public playToolSelect(tool: ToolId): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    if (tool === 'thermal_cam') {
      this.playThermalShutter();
      return;
    }

    if (tool === 'multimeter') {
      this.playMultimeterDialClick();
      return;
    }

    if (tool === 'cutter') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1650, now);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.045);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.06);
      return;
    }

    if (tool === 'sucker') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.04);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.052);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.058);
      return;
    }

    if (tool === 'hot_air') {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(680, now);
      filter.frequency.exponentialRampToValueAtTime(1480, now + 0.11);
      filter.Q.setValueAtTime(1.3, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      src.start(now);
      src.stop(now + 0.13);
      return;
    }

    if (tool === 'thermal') {
      // Soft anti-static brush bristle swish
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(2200, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.032, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      src.start(now);
      src.stop(now + 0.07);
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (tool === 'inspect') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1950, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.03);
      gain.gain.setValueAtTime(0.03, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.035);
    } else if (tool === 'screwdriver') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.04);
      gain.gain.setValueAtTime(0.048, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.048);
    } else if (tool === 'safety') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(460, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.05);
      gain.gain.setValueAtTime(0.052, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
    } else {
      osc.type = 'square';
      osc.frequency.setValueAtTime(860, now);
      osc.frequency.exponentialRampToValueAtTime(230, now + 0.032);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.038);
    }

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playMultimeterDialClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1120, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.025);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.03);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  // ==========================================
  // CONTEXT-AWARE COMPONENT INTERACTION SFX
  // ==========================================

  public playPartInspect(part: PartSpec, deviceId: DeviceId): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const isPhone =
      deviceId === 'smartphone_android' ||
      deviceId === 'smartphone_4g' ||
      deviceId === 'smartphone_ios';

    if (part.isScrew) {
      // Crisp metallic screw head ping (pitch scales with screw size)
      const baseHz = isPhone ? 2550 : deviceId === 'laptop' ? 2050 : 1620;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(baseHz, now);
      osc1.frequency.exponentialRampToValueAtTime(baseHz * 0.56, now + 0.034);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(baseHz * 1.48, now);
      osc2.frequency.exponentialRampToValueAtTime(baseHz * 0.9, now + 0.026);
      gain.gain.setValueAtTime(0.048, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.042);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(out);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.048);
      osc2.stop(now + 0.048);
      return;
    }

    if (part.isCover) {
      if (isPhone) {
        // Tempered glass tap
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1420, now);
        osc.frequency.exponentialRampToValueAtTime(920, now + 0.035);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.045);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.05);
      } else if (deviceId === 'monitor') {
        // Hollow ABS plastic knock
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(310, now);
        osc.frequency.exponentialRampToValueAtTime(125, now + 0.048);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.06);
      } else {
        // Brushed aluminium/steel chassis thud
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(deviceId === 'psu' ? 245 : 340, now);
        osc.frequency.exponentialRampToValueAtTime(115, now + 0.055);
        gain.gain.setValueAtTime(0.058, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.07);
      }
      return;
    }

    if (part.category === 'Pendingin & Termal') {
      // Resonant copper/aluminium heatsink fin ping (or fan flick)
      const isFan = part.id.includes('fan');
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isFan ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(isFan ? 680 : 1280, now);
      osc.frequency.exponentialRampToValueAtTime(isFan ? 260 : 790, now + 0.055);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.07);
      return;
    }

    if (part.category === 'Kapasitor & Fuse') {
      // Light glass fuse / cylindrical cap tap
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1520, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.032);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.04);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.045);
      return;
    }

    // Standard FR4 PCB / IC / battery / display component tap
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(490, now);
    osc.frequency.exponentialRampToValueAtTime(195, now + 0.04);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.048);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playInspectTap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(155, now + 0.042);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.048);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playScrewTurn(
    direction: 'loosen' | 'tighten' = 'loosen',
    deviceId: DeviceId = 'laptop',
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const isMicro =
      deviceId === 'smartphone_android' ||
      deviceId === 'smartphone_4g' ||
      deviceId === 'smartphone_ios';
    const isHeavy =
      deviceId === 'psu' ||
      deviceId === 'monitor' ||
      deviceId === 'amplifier' ||
      deviceId === 'inverter';
    const stepInterval = isMicro ? 0.045 : isHeavy ? 0.068 : 0.056;
    const pitchFactor = isMicro ? 1.28 : isHeavy ? 0.78 : 1.0;

    const steps = direction === 'tighten' ? 4 : 3;
    for (let i = 0; i < steps; i++) {
      const t = now + i * stepInterval;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';

      if (direction === 'tighten') {
        const baseFreq = (370 + i * 95) * pitchFactor;
        osc.frequency.setValueAtTime(baseFreq, t);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, t + 0.04);
      } else {
        const baseFreq = (640 - i * 85) * pitchFactor;
        osc.frequency.setValueAtTime(baseFreq, t);
        osc.frequency.exponentialRampToValueAtTime(220 * pitchFactor, t + 0.042);
      }

      gain.gain.setValueAtTime(isMicro ? 0.052 : 0.068, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.052);
    }

    // Subtle final torque-settle click when tightening screws back in
    if (direction === 'tighten') {
      const settleT = now + steps * stepInterval + 0.012;
      const torqueOsc = ctx.createOscillator();
      const torqueGain = ctx.createGain();
      torqueOsc.type = 'sine';
      torqueOsc.frequency.setValueAtTime(920 * pitchFactor, settleT);
      torqueOsc.frequency.exponentialRampToValueAtTime(340 * pitchFactor, settleT + 0.032);
      torqueGain.gain.setValueAtTime(0.072, settleT);
      torqueGain.gain.exponentialRampToValueAtTime(0.0008, settleT + 0.04);
      torqueOsc.connect(torqueGain);
      torqueGain.connect(out);
      torqueOsc.start(settleT);
      torqueOsc.stop(settleT + 0.045);
    }
  }

  public playCoverSnap(
    deviceId: DeviceId = 'laptop',
    kind: 'cover' | 'heatsink' | 'connector' = 'cover',
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    if (kind === 'connector') {
      // Crisp tiny FPC / battery plug unlatch click
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1320, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.036);
      gain.gain.setValueAtTime(0.068, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.044);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.05);
      return;
    }

    if (kind === 'heatsink') {
      // Dried thermal paste suction-release pop + copper lift
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(145, now + 0.075);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.088);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.095);
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = deviceId === 'psu' ? 'triangle' : 'sine';
    const isPhone =
      deviceId === 'smartphone_android' ||
      deviceId === 'smartphone_4g' ||
      deviceId === 'smartphone_ios';
    const startHz =
      isPhone ? 420 : deviceId === 'monitor' ? 310 : deviceId === 'psu' ? 190 : 250;
    const endHz = isPhone ? 155 : 82;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(endHz, now + 0.085);
    gain.gain.setValueAtTime(0.095, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.098);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.105);
  }

  public playEsdSnap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1650, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.045);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playMultimeterProbe({ mode, reading, part }: MultimeterAudioContext): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    // 1. Metallic / PCB pad probe-tip contact tick tailored to target material
    const tick = ctx.createOscillator();
    const tickGain = ctx.createGain();
    tick.type = 'triangle';
    const isMetal =
      part.isScrew ||
      part.category === 'Pendingin & Termal' ||
      part.category === 'Casing & Sekrup';
    tick.frequency.setValueAtTime(isMetal ? 3200 : 2400, now);
    tick.frequency.exponentialRampToValueAtTime(isMetal ? 1150 : 780, now + 0.016);
    tickGain.gain.setValueAtTime(0.028, now);
    tickGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.02);
    tick.connect(tickGain);
    tickGain.connect(out);
    tick.start(now);
    tick.stop(now + 0.024);

    // 2. Mode & reading-aware DMM measurement response
    if (mode === 'continuity') {
      if (reading.isBeep) {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(3800, now);

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(2420, now + 0.012);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.048, now + 0.02);
        gain.gain.setValueAtTime(0.048, now + 0.21);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);

        osc.connect(lp);
        lp.connect(gain);
        gain.connect(out);
        osc.start(now + 0.012);
        osc.stop(now + 0.29);
      } else {
        // Open Loop (OL): dry muted click + faint low confirmation tick
        const openOsc = ctx.createOscillator();
        const openGain = ctx.createGain();
        openOsc.type = 'sine';
        openOsc.frequency.setValueAtTime(480, now + 0.014);
        openOsc.frequency.exponentialRampToValueAtTime(290, now + 0.048);
        openGain.gain.setValueAtTime(0.024, now + 0.014);
        openGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
        openOsc.connect(openGain);
        openGain.connect(out);
        openOsc.start(now + 0.014);
        openOsc.stop(now + 0.06);
      }
      return;
    }

    if (mode === 'dc_volts') {
      if (reading.status === 'danger') {
        // Urgent double HV alert chirp (308V / 265V / 24.6V still charged)
        [0.012, 0.095].forEach((offset, idx) => {
          const t = now + offset;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(idx === 0 ? 1880 : 2280, t);
          gain.gain.setValueAtTime(0.055, t);
          gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.065);
          osc.connect(gain);
          gain.connect(out);
          osc.start(t);
          osc.stop(t + 0.07);
        });
        return;
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const freq = reading.status === 'fault' ? 760 : reading.status === 'open' ? 540 : 1240;
      osc.frequency.setValueAtTime(freq, now + 0.01);
      gain.gain.setValueAtTime(0.04, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.08);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + 0.01);
      osc.stop(now + 0.088);
      return;
    }

    if (mode === 'resistance') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      if (reading.status === 'open') {
        osc.frequency.setValueAtTime(1620, now + 0.012);
        gain.gain.setValueAtTime(0.025, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.048);
      } else if (reading.status === 'fault') {
        osc.frequency.setValueAtTime(660, now + 0.012);
        osc.frequency.linearRampToValueAtTime(580, now + 0.085);
        gain.gain.setValueAtTime(0.038, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);
      } else {
        osc.frequency.setValueAtTime(980, now + 0.012);
        gain.gain.setValueAtTime(0.036, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);
      }
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + 0.012);
      osc.stop(now + 0.1);
      return;
    }

    // Capacitance (µF): realistic capacitor charge-ramp sweep
    if (reading.status === 'normal') {
      const isLargeCap =
        part.id === 'psu_hv_cap' ||
        part.id === 'psu_out_caps' ||
        part.id === 'amp_filter_caps';
      const dur = isLargeCap ? 0.17 : 0.1;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isLargeCap ? 380 : 540, now + 0.014);
      osc.frequency.exponentialRampToValueAtTime(1340, now + 0.014 + dur);
      gain.gain.setValueAtTime(0.002, now + 0.014);
      gain.gain.linearRampToValueAtTime(0.042, now + 0.038);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.024 + dur);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + 0.014);
      osc.stop(now + 0.03 + dur);
    } else if (reading.status === 'fault') {
      // Stunted short sweep for leaky / degraded capacitor
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now + 0.014);
      osc.frequency.linearRampToValueAtTime(670, now + 0.075);
      gain.gain.setValueAtTime(0.04, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + 0.014);
      osc.stop(now + 0.09);
    } else {
      // Open / non-capacitor tap
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now + 0.012);
      gain.gain.setValueAtTime(0.024, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.05);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + 0.012);
      osc.stop(now + 0.055);
    }
  }

  public playMultimeterBeep(isContinuityBeep: boolean): void {
    this.playMultimeterProbe({
      mode: isContinuityBeep ? 'continuity' : 'dc_volts',
      reading: {
        display: '0',
        unit: '',
        isBeep: isContinuityBeep,
        status: 'normal',
        interpretation: '',
      },
      part: {
        id: 'generic',
        name: 'Generic',
        category: 'PCB & IC',
        functionDesc: '',
        realLifeCheck: '',
        explodedOffset: [0, 0, 0],
        readings: {
          healthy: {
            dc_volts: { display: '0', unit: 'V', isBeep: false, status: 'normal', interpretation: '' },
            resistance: { display: '0', unit: 'Ω', isBeep: false, status: 'normal', interpretation: '' },
            continuity: { display: '0', unit: 'Ω', isBeep: false, status: 'normal', interpretation: '' },
            capacitance: { display: '0', unit: 'µF', isBeep: false, status: 'normal', interpretation: '' },
          },
        },
      },
    });
  }

  public playSolderAction(
    kind: 'desolder_replace' | 'reflow_solder' = 'desolder_replace',
    part?: PartSpec,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const isHeavyJoint =
      part?.category === 'Kapasitor & Fuse' ||
      part?.id === 'sm_battery' ||
      part?.id === 'ios_battery' ||
      part?.id === 'amp_ic_solder';
    const duration = isHeavyJoint ? 0.42 : 0.32;

    // Optional desolder-pump vacuum pop right before fresh tinning sizzle
    if (kind === 'desolder_replace') {
      const pop = ctx.createOscillator();
      const popGain = ctx.createGain();
      pop.type = 'sine';
      pop.frequency.setValueAtTime(215, now);
      pop.frequency.exponentialRampToValueAtTime(68, now + 0.055);
      popGain.gain.setValueAtTime(0.085, now);
      popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      pop.connect(popGain);
      popGain.connect(out);
      pop.start(now);
      pop.stop(now + 0.07);
    }

    const sizzleStart = kind === 'desolder_replace' ? now + 0.045 : now;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const decay = Math.exp(-i / (bufferSize * 0.44));
      const crackle = Math.random() > 0.96 ? 1.45 : 0.72;
      data[i] = (Math.random() * 2 - 1) * decay * crackle;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(kind === 'reflow_solder' ? 4200 : 3600, sizzleStart);
    filter.frequency.exponentialRampToValueAtTime(2050, sizzleStart + duration);
    filter.Q.setValueAtTime(1.5, sizzleStart);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, sizzleStart);
    gain.gain.linearRampToValueAtTime(isHeavyJoint ? 0.135 : 0.115, sizzleStart + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, sizzleStart + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(sizzleStart);

    if (this.solderHum) {
      this.solderHum.hissGain.gain.cancelScheduledValues(now);
      this.solderHum.hissGain.gain.setValueAtTime(0.012, now);
      this.solderHum.hissGain.gain.setTargetAtTime(
        this.isHoveringDevice ? 0.0075 : 0.0032,
        now + 0.28,
        0.1,
      );
    }
  }

  public playSolderSizzle(): void {
    this.playSolderAction('desolder_replace');
  }

  public playSolderSuckerPop(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    // Crisp spring-piston THWACK + upward vacuum whoosh
    const thwack = ctx.createOscillator();
    const thwackGain = ctx.createGain();
    thwack.type = 'triangle';
    thwack.frequency.setValueAtTime(240, now);
    thwack.frequency.exponentialRampToValueAtTime(68, now + 0.07);
    thwackGain.gain.setValueAtTime(0.14, now);
    thwackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    thwack.connect(thwackGain);
    thwackGain.connect(out);
    thwack.start(now);
    thwack.stop(now + 0.09);

    const slurp = ctx.createOscillator();
    const slurpGain = ctx.createGain();
    slurp.type = 'sine';
    slurp.frequency.setValueAtTime(320, now + 0.01);
    slurp.frequency.exponentialRampToValueAtTime(1060, now + 0.095);
    slurpGain.gain.setValueAtTime(0.08, now + 0.01);
    slurpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    slurp.connect(slurpGain);
    slurpGain.connect(out);
    slurp.start(now + 0.01);
    slurp.stop(now + 0.12);

    const dur = 0.14;
    const bufLen = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1900, now);
    bp.frequency.exponentialRampToValueAtTime(4200, now + dur);
    bp.Q.setValueAtTime(1.6, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.09, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(out);
    noise.start(now);
  }

  public playThermalPasteApply(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(920, now);
    filter.frequency.exponentialRampToValueAtTime(380, now + 0.16);
    filter.Q.setValueAtTime(1.8, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.002, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + 0.19);
  }

  public playDischargeSnap(deviceId: DeviceId = 'psu'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const isHighVoltage = deviceId === 'psu' || deviceId === 'monitor';
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isHighVoltage ? 1550 : 980, now);
    osc.frequency.exponentialRampToValueAtTime(isHighVoltage ? 120 : 175, now + (isHighVoltage ? 0.14 : 0.09));
    gain.gain.setValueAtTime(isHighVoltage ? 0.105 : 0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isHighVoltage ? 0.155 : 0.1));
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.165);

    if (isHighVoltage) {
      // Brief resistor-bleed crackle tail for 308V/265V discharge
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(3200, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.045, now);
      nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
      src.connect(hp);
      hp.connect(nGain);
      nGain.connect(out);
      src.start(now);
      src.stop(now + 0.1);
    }
  }

  public playBrushClean(category?: PartSpec['category']): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const isSolventSpray = category === 'Display & Audio' || category === 'PCB & IC';
    const duration = isSolventSpray ? 0.25 : 0.21;

    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = isSolventSpray ? 'bandpass' : 'highpass';
    filter.frequency.setValueAtTime(isSolventSpray ? 3200 : 1800, now);
    if (isSolventSpray) {
      filter.Q.setValueAtTime(1.1, now);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isSolventSpray ? 0.082 : 0.072, now);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
  }

  public playPowerOnChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playErrorBuzz(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.setValueAtTime(125, now + 0.11);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playShortCircuitPop(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);
    const duration = 0.45;

    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.35);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.14, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    noise.connect(gain);
    gain.connect(out);
    osc.connect(oscGain);
    oscGain.connect(out);

    noise.start(now);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playThermalShutter(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    [0, 0.052].forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 1480 : 1220, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.018);
      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.022);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.025);
    });
  }

  public playThermalScanTick(
    status: ThermalProbeState['status'] = 'normal',
    spotTempC = 32,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    if (status === 'cover_blocked') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.04);
      gain.gain.setValueAtTime(0.03, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.055);
      return;
    }

    if (status === 'hotspot') {
      [0, 0.055].forEach((offset, idx) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(idx === 0 ? 1920 : 2420, t);
        gain.gain.setValueAtTime(0.042, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
        osc.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.06);
      });
      return;
    }

    const tempRatio = Math.max(0, Math.min(1, (spotTempC - 24) / 70));
    const baseFreq = 1180 + tempRatio * 680;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.24, now + 0.045);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playHintChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    [880, 1174.66].forEach((freq, idx) => {
      const t = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.034, t + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.19);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playCabinetDrawer(kind: 'open' | 'close' | 'pick'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    // Drawer rail slide noise burst
    const dur = kind === 'open' ? 0.14 : kind === 'close' ? 0.12 : 0.11;
    const bufLen = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      const env = Math.sin((i / bufLen) * Math.PI);
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(
      kind === 'open' ? 680 : kind === 'close' ? 420 : 1250,
      now,
    );
    filter.Q.setValueAtTime(1.4, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(kind === 'close' ? 0.065 : 0.055, now);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    src.start(now);

    if (kind === 'close') {
      const thud = ctx.createOscillator();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(145, now + 0.07);
      thud.frequency.exponentialRampToValueAtTime(68, now + 0.14);
      const tGain = ctx.createGain();
      tGain.gain.setValueAtTime(0.0001, now);
      tGain.gain.linearRampToValueAtTime(0.06, now + 0.08);
      tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      thud.connect(tGain);
      tGain.connect(out);
      thud.start(now + 0.06);
      thud.stop(now + 0.16);
    }

    if (kind === 'pick') {
      // Crisp component pickup clink onto ESD staging tray
      [1180, 1560].forEach((freq, idx) => {
        const t = now + 0.04 + idx * 0.045;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 0.04);
        gain.gain.setValueAtTime(0.052, t);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.05);
        osc.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.055);
      });
    }
  }

  public playProbeTouch(channel: 'black' | 'red'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const startHz = channel === 'black' ? 1720 : 2280;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(startHz * 0.48, now + 0.022);
    gain.gain.setValueAtTime(0.042, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.026);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  public playSolderPinTick(pinIndex = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const dur = 0.18;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.exp(-i / (len * 0.4));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3400 + (pinIndex % 3) * 380, now);
    filter.frequency.exponentialRampToValueAtTime(1900, now + dur);
    filter.Q.setValueAtTime(1.8, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
  }

  public playCustomerDoorbell(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const notes = [880, 659.25];
    notes.forEach((hz, idx) => {
      const t = now + idx * 0.16;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.42);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  public playPaymentCash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const freqs = [1318.5, 1760, 2637];
    freqs.forEach((hz, idx) => {
      const t = now + idx * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t);
      gain.gain.setValueAtTime(0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playPaymentQrSuccess(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const freqs = [987.77, 1318.51, 1975.53];
    freqs.forEach((hz, idx) => {
      const t = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, t);
      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.25);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playScrubTick(speedNorm = 0.5): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const dur = 0.08;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200 + speedNorm * 1400, now);
    filter.Q.setValueAtTime(1.4, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.04 + speedNorm * 0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
  }

  public playMaintenanceAction(kind: 'battery' | 'repair' | 'buy'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    if (kind === 'battery') {
      [587.33, 880, 1174.66].forEach((hz, idx) => {
        const t = now + idx * 0.055;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(hz, t);
        gain.gain.setValueAtTime(0.055, t);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
        osc.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.17);
      });
    } else if (kind === 'repair') {
      [440, 659.25].forEach((hz, idx) => {
        const t = now + idx * 0.07;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz, t);
        gain.gain.setValueAtTime(0.06, t);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.18);
        osc.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.19);
      });
    } else {
      [523.25, 783.99, 1046.5, 1318.5].forEach((hz, idx) => {
        const t = now + idx * 0.05;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz, t);
        gain.gain.setValueAtTime(0.062, t);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);
        osc.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    }
  }

  public playWireCutSnip(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    // Sharp hardened blade snap
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2850, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.042);
    oscGain.gain.setValueAtTime(0.095, now);
    oscGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.052);
    osc.connect(oscGain);
    oscGain.connect(out);
    osc.start(now);
    osc.stop(now + 0.058);

    // Metallic copper lead ping
    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(4200, now + 0.012);
    ping.frequency.exponentialRampToValueAtTime(2900, now + 0.085);
    pingGain.gain.setValueAtTime(0.036, now + 0.012);
    pingGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.092);
    ping.connect(pingGain);
    pingGain.connect(out);
    ping.start(now + 0.012);
    ping.stop(now + 0.096);

    // Crisp transient click noise
    const dur = 0.04;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2600, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.085, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    src.start(now);
  }

  public stopCustomerVoice(): void {
    this.voiceToken++;
    for (const tid of this.voiceTimers) {
      window.clearTimeout(tid);
    }
    this.voiceTimers = [];
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore synthesis errors
      }
    }
    if (this.activeVoiceEndCb) {
      const cb = this.activeVoiceEndCb;
      this.activeVoiceEndCb = null;
      cb();
    }
  }

  public playCustomerVoice(
    text: string,
    customerName: string,
    lang: AppLanguage,
    callbacks?: { onStart?: () => void; onEnd?: () => void },
  ): void {
    this.stopCustomerVoice();
    if (!this.enabled || !text.trim()) {
      callbacks?.onEnd?.();
      return;
    }

    const token = ++this.voiceToken;
    this.activeVoiceEndCb = callbacks?.onEnd ?? null;

    const isFemale = FEMALE_CUSTOMER_NAMES.has(customerName);
    let hash = 0;
    for (let i = 0; i < customerName.length; i++) {
      hash = (hash * 31 + customerName.charCodeAt(i)) >>> 0;
    }
    const basePitchHz = (isFemale ? 212 : 128) + ((hash % 15) - 7) * 1.8;

    const targetLocale = lang === 'ms' ? 'ms-MY' : lang === 'id' ? 'id-ID' : 'en-US';
    const langPrefix = targetLocale.slice(0, 2).toLowerCase();

    let canUseTts = false;
    let matchedVoice: SpeechSynthesisVoice | undefined;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const voices = window.speechSynthesis.getVoices();
        matchedVoice =
          voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase()) ||
          voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
        canUseTts = Boolean(matchedVoice);
      } catch {
        canUseTts = false;
      }
    }

    if (canUseTts && matchedVoice) {
      let started = false;
      let fellBack = false;
      const fallbackTimer = window.setTimeout(() => {
        if (this.voiceToken !== token || started || fellBack) return;
        fellBack = true;
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
        this.playSynthCustomerSpeech(text, basePitchHz, token, callbacks);
      }, 240);
      this.voiceTimers.push(fallbackTimer);

      try {
        const utt = new SpeechSynthesisUtterance(text);
        utt.lang = targetLocale;
        utt.voice = matchedVoice;
        utt.rate = 1.02;
        utt.pitch = isFemale ? 1.12 : 0.94;
        utt.onstart = () => {
          if (this.voiceToken !== token || fellBack) return;
          started = true;
          callbacks?.onStart?.();
        };
        utt.onend = () => {
          if (this.voiceToken !== token || fellBack) return;
          this.activeVoiceEndCb = null;
          callbacks?.onEnd?.();
        };
        utt.onerror = () => {
          if (this.voiceToken !== token || fellBack) return;
          fellBack = true;
          this.playSynthCustomerSpeech(text, basePitchHz, token, callbacks);
        };
        window.speechSynthesis.speak(utt);
        return;
      } catch {
        fellBack = true;
      }
    }

    this.playSynthCustomerSpeech(text, basePitchHz, token, callbacks);
  }

  private playSynthCustomerSpeech(
    text: string,
    basePitchHz: number,
    token: number,
    callbacks?: { onStart?: () => void; onEnd?: () => void },
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) {
      const doneTimer = window.setTimeout(() => {
        if (this.voiceToken !== token) return;
        this.activeVoiceEndCb = null;
        callbacks?.onEnd?.();
      }, 650);
      this.voiceTimers.push(doneTimer);
      callbacks?.onStart?.();
      return;
    }

    const out = this.getOutputNode(ctx);
    const words = text
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 12);

    const syllables: Array<{ vowel: string; dur: number; pauseAfter: number; accent: number }> = [];
    for (let wIdx = 0; wIdx < words.length && syllables.length < 14; wIdx++) {
      const w = words[wIdx].toLowerCase().replace(/[^a-z]/g, '');
      const vowelsFound = w.match(/[aeiou]/g) ?? ['a'];
      const sylCount = Math.min(2, vowelsFound.length);
      for (let s = 0; s < sylCount && syllables.length < 14; s++) {
        const v = vowelsFound[s] ?? 'a';
        const isLastWord = wIdx === words.length - 1;
        syllables.push({
          vowel: VOWEL_FORMANTS[v] ? v : 'a',
          dur: 0.085 + (s === 0 ? 0.025 : 0),
          pauseAfter: s === sylCount - 1 ? (isLastWord ? 0.04 : 0.045) : 0.012,
          accent: wIdx === 0 && s === 0 ? 1.07 : isLastWord ? 0.91 : 0.98 + ((wIdx + s) % 3) * 0.03,
        });
      }
    }
    if (syllables.length === 0) {
      syllables.push({ vowel: 'a', dur: 0.11, pauseAfter: 0.02, accent: 1 });
    }

    callbacks?.onStart?.();
    let tCursor = ctx.currentTime + 0.025;
    const isQuestion = text.includes('?');

    syllables.forEach((syl, idx) => {
      const progress = idx / Math.max(1, syllables.length - 1);
      const contour = isQuestion
        ? 0.96 + progress * 0.16
        : 1.04 - progress * 0.14;
      const pitch = basePitchHz * contour * syl.accent;
      const [f1Hz, f2Hz] = VOWEL_FORMANTS[syl.vowel] ?? VOWEL_FORMANTS.a;

      const glottal = ctx.createOscillator();
      glottal.type = 'sawtooth';
      glottal.frequency.setValueAtTime(pitch * 1.03, tCursor);
      glottal.frequency.exponentialRampToValueAtTime(
        Math.max(70, pitch * (idx === syllables.length - 1 ? 0.9 : 0.98)),
        tCursor + syl.dur,
      );

      const sub = ctx.createOscillator();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(pitch, tCursor);

      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(f1Hz, tCursor);
      f1.Q.setValueAtTime(5.2, tCursor);

      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.setValueAtTime(f2Hz, tCursor);
      f2.Q.setValueAtTime(6.8, tCursor);

      const vGain = ctx.createGain();
      vGain.gain.setValueAtTime(0.0001, tCursor);
      vGain.gain.linearRampToValueAtTime(0.075, tCursor + 0.016);
      vGain.gain.setValueAtTime(0.068, tCursor + syl.dur * 0.65);
      vGain.gain.exponentialRampToValueAtTime(0.0005, tCursor + syl.dur);

      const f2Gain = ctx.createGain();
      f2Gain.gain.setValueAtTime(0.55, tCursor);

      glottal.connect(f1);
      glottal.connect(f2);
      sub.connect(f1);
      f1.connect(vGain);
      f2.connect(f2Gain);
      f2Gain.connect(vGain);
      vGain.connect(out);

      glottal.start(tCursor);
      sub.start(tCursor);
      glottal.stop(tCursor + syl.dur + 0.015);
      sub.stop(tCursor + syl.dur + 0.015);

      // Soft consonant breath onset on alternating syllables
      if (idx % 2 === 0 && this.getNoiseBuffer(ctx)) {
        const cBuf = this.getNoiseBuffer(ctx)!;
        const cSrc = ctx.createBufferSource();
        cSrc.buffer = cBuf;
        const cFilter = ctx.createBiquadFilter();
        cFilter.type = 'bandpass';
        cFilter.frequency.setValueAtTime(2400 + (idx % 3) * 550, tCursor);
        cFilter.Q.setValueAtTime(2.0, tCursor);
        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(0.018, tCursor);
        cGain.gain.exponentialRampToValueAtTime(0.0004, tCursor + 0.028);
        cSrc.connect(cFilter);
        cFilter.connect(cGain);
        cGain.connect(out);
        cSrc.start(tCursor);
        cSrc.stop(tCursor + 0.03);
      }

      tCursor += syl.dur + syl.pauseAfter;
    });

    const totalMs = Math.max(250, Math.round((tCursor - ctx.currentTime) * 1000));
    const endTimer = window.setTimeout(() => {
      if (this.voiceToken !== token) return;
      this.activeVoiceEndCb = null;
      callbacks?.onEnd?.();
    }, totalMs);
    this.voiceTimers.push(endTimer);
  }

  public playChairSitDown(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    // Caster wheel micro-roll click + frame swivel
    const click = ctx.createOscillator();
    const clickGain = ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(240, now);
    click.frequency.exponentialRampToValueAtTime(95, now + 0.07);
    clickGain.gain.setValueAtTime(0.055, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    click.connect(clickGain);
    clickGain.connect(out);
    click.start(now);
    click.stop(now + 0.09);

    // Soft cushioned sit-down thud + pneumatic gas cylinder settle
    const thudTime = now + 0.36;
    const thudOsc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thudOsc.type = 'sine';
    thudOsc.frequency.setValueAtTime(118, thudTime);
    thudOsc.frequency.exponentialRampToValueAtTime(48, thudTime + 0.18);
    thudGain.gain.setValueAtTime(0.095, thudTime);
    thudGain.gain.exponentialRampToValueAtTime(0.0008, thudTime + 0.22);
    thudOsc.connect(thudGain);
    thudGain.connect(out);
    thudOsc.start(thudTime);
    thudOsc.stop(thudTime + 0.24);

    const nBuf = this.getNoiseBuffer(ctx);
    if (nBuf) {
      const airSrc = ctx.createBufferSource();
      airSrc.buffer = nBuf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(680, thudTime + 0.04);
      lp.Q.setValueAtTime(1.2, thudTime + 0.04);
      const airGain = ctx.createGain();
      airGain.gain.setValueAtTime(0.032, thudTime + 0.04);
      airGain.gain.exponentialRampToValueAtTime(0.0006, thudTime + 0.26);
      airSrc.connect(lp);
      lp.connect(airGain);
      airGain.connect(out);
      airSrc.start(thudTime + 0.04);
      airSrc.stop(thudTime + 0.28);
    }
  }

  public playAnalysisConfirm(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    [659.25, 987.77].forEach((hz, idx) => {
      const t = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, t);
      gain.gain.setValueAtTime(0.068, t);
      gain.gain.exponentialRampToValueAtTime(0.0007, t + 0.19);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.21);
    });
  }
}

export const repairAudio = new RepairAudioEngine();
export { RepairAudioEngine };

