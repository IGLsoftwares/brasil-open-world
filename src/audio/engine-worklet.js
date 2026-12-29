/**
 * engine-worklet — síntese física simplificada de motor a combustão (AudioWorklet).
 *
 * Cada explosão nos cilindros gera um pulso de pressão (impulso + ruído de
 * combustão com decaimento rápido). A frequência de ignição é
 *     f = rpm / 60 * cilindros / 2   (motor de 4 tempos)
 * Os pulsos passam por dois ressonadores (escapamento e coletor/carroceria),
 * um filtro de admissão e uma saturação suave. Variações por cilindro dão o
 * "ronco" irregular característico (V8 cross-plane, monocilíndrico de moto,
 * diesel batendo). Sem aceleração em rotação alta surgem estalos no escape.
 */
class EngineProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'rpm', defaultValue: 800, minValue: 0, maxValue: 18000, automationRate: 'k-rate' },
      { name: 'throttle', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'on', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'cut', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' }, // corte de ignição (launch control, limitador)
    ];
  }

  constructor(options) {
    super();
    this.cfg = { cylinders: 4, res1: 110, res2: 340, q1: 6, q2: 4, jitter: 0.12, noise: 0.25, drive: 1.6, crackle: 0, redline: 6500, pattern: [1, 0.92, 1.05, 0.95] };
    if (options?.processorOptions) Object.assign(this.cfg, options.processorOptions);
    this.phase = 0;
    this.cyl = 0;
    this.pulseT = 1;
    this.pulseAmp = 0;
    this.s1 = { low: 0, band: 0 };
    this.s2 = { low: 0, band: 0 };
    this.s3 = { low: 0, band: 0 };
    this.lp = 0;
    this.env = 0;
    this.pop = 0;
    this.seed = 12345;
    this.port.onmessage = (e) => Object.assign(this.cfg, e.data);
  }

  rand() {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  svf(st, input, fc, q) {
    const f = Math.min(1.2, 2 * Math.sin(Math.PI * fc / sampleRate));
    st.low += f * st.band;
    const high = input - st.low - st.band / q;
    st.band += f * high;
    return st.band;
  }

  process(inputs, outputs, params) {
    const out = outputs[0][0];
    if (!out) return true;
    const c = this.cfg;
    const rpm = params.rpm[0], thr = params.throttle[0], on = params.on[0], cut = params.cut[0];
    const fFire = (rpm / 60) * (c.cylinders / 2);
    const load = 0.35 + thr * 0.65;
    const rpmN = Math.min(1.2, rpm / c.redline);
    // ressonâncias sobem levemente com a rotação (escape "abre")
    const r1 = c.res1 * (0.85 + rpmN * 0.4), r2 = c.res2 * (0.9 + rpmN * 0.5);
    const decay = 900 + rpmN * 900;
    for (let i = 0; i < out.length; i++) {
      this.env += ((on > 0.5 ? 1 : 0) - this.env) * 0.0005;
      this.phase += fFire / sampleRate;
      if (this.phase >= 1) {
        this.phase -= 1;
        this.cyl = (this.cyl + 1) % c.cylinders;
        const pat = c.pattern[this.cyl % c.pattern.length] || 1;
        this.pulseAmp = load * pat * (1 + (this.rand() - 0.5) * c.jitter * 2);
        this.pulseT = 0;
        if (cut > 0 && this.rand() < cut * 0.62) { this.pulseAmp *= 0.08; if (this.rand() < 0.16) this.pop = 1.3; }
        // estalo no escapamento ao aliviar o acelerador em rotação alta
        if (c.crackle > 0 && thr < 0.05 && rpmN > 0.55 && this.rand() < c.crackle) this.pop = 1;
      }
      const t = this.pulseT / sampleRate;
      this.pulseT++;
      const ex = this.pulseAmp * (Math.exp(-t * decay) * (1 - t * 300) + (this.rand() - 0.5) * c.noise * Math.exp(-t * 500));
      let p = 0;
      if (this.pop > 0.001) {
        p = (this.rand() - 0.5) * this.pop * 3;
        this.pop *= 0.9985;
      }
      const e = ex + p;
      const b1 = this.svf(this.s1, e, r1, c.q1);
      const b2 = this.svf(this.s2, e, r2, c.q2);
      // admissão: ruído filtrado proporcional ao acelerador
      const intake = this.svf(this.s3, (this.rand() - 0.5) * thr * 0.25, 1400 + rpmN * 1500, 1.2);
      this.lp += (e - this.lp) * 0.08;
      let y = b1 * 1.0 + b2 * 0.55 + this.lp * 0.6 + intake * 0.6;
      y = Math.tanh(y * c.drive * (0.7 + load * 0.6)) * 0.55;
      out[i] = y * this.env;
    }
    for (let ch = 1; ch < outputs[0].length; ch++) outputs[0][ch].set(out);
    return true;
  }
}

registerProcessor('engine', EngineProcessor);
