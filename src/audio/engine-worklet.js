/**
 * engine-worklet — motor a combustão sintetizado (AudioWorklet).
 *
 * Cada explosão é um pulso de pressão (impulso + ruído de combustão), na frequência
 *     f = rpm / 60 * cilindros / 2   (motor de 4 tempos)
 * e sai pela bancada do seu cilindro (`bank`), em ordem de ignição. Cada bancada tem o próprio cano: uma
 * linha de atraso com eco (`pipe`, em segundos), que dá o corpo do escapamento. É a ordem das bancadas que
 * faz o V8 cruzado "embolar", o V10 gritar e o boxer bater: os pulsos chegam em intervalos desiguais.
 * Depois vêm dois ressonadores (escape e coletor), a admissão e uma saturação suave.
 *
 * Tudo o que muda devagar é calculado uma vez por bloco, e os decaimentos são recorrências: dentro do laço
 * não há seno, exponencial nem alocação.
 */
const PIPE = 4096; // amostras de cada cano (potência de dois)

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
    this.cfg = { cylinders: 4, res1: 110, res2: 340, q1: 6, q2: 4, jitter: 0.12, noise: 0.25, drive: 1.6, crackle: 0, redline: 6500, pattern: [1, 0.92, 1.05, 0.95], bank: null, pipe: null, echo: 0.5 };
    if (options?.processorOptions) Object.assign(this.cfg, options.processorOptions);
    this.phase = 0; this.cyl = 0; this.fire = 0;
    this.a = [0, 0]; this.k = [0, 0]; this.n = [0, 0]; // por bancada: pulso, rampa do pulso e ruído
    this.buf = [new Float32Array(PIPE), new Float32Array(PIPE)]; this.lpb = [0, 0]; this.w = 0;
    this.s = new Float64Array(6); this.lp = 0; this.env = 0; this.pop = 0; this.hunt = 0; this.dc = 0; this.dx = 0;
    this.seed = 12345;
    this.port.onmessage = (e) => { Object.assign(this.cfg, { bank: null, pipe: null, echo: 0.5 }, e.data); };
  }

  process(inputs, outputs, params) {
    const out = outputs[0][0]; if (!out) return true;
    const on = params.on[0] > 0.5 ? 1 : 0; if (!on && this.env < 0.0005) { out.fill(0); return true; } // motor desligado não gasta nada
    const c = this.cfg, sr = sampleRate, rpm = params.rpm[0], thr = params.throttle[0], cut = params.cut[0], N = out.length;
    const rpmN = Math.min(1.2, rpm / c.redline), load = 0.35 + thr * 0.65;
    this.hunt += ((this.rand() - 0.5) * 0.09 - this.hunt) * 0.02; // marcha lenta nunca é perfeitamente regular
    const step = ((rpm / 60) * (c.cylinders / 2) * (1 + this.hunt * Math.max(0, 1 - rpmN * 2.2))) / sr;
    const kd = Math.exp(-(900 + rpmN * 900) / sr), kn = Math.exp(-500 / sr), slope = 300 / sr;
    const coef = (f) => Math.min(1.2, 2 * Math.sin((Math.PI * f) / sr));
    const f1 = coef(c.res1 * (0.85 + rpmN * 0.4)), f2 = coef(c.res2 * (0.9 + rpmN * 0.5)), f3 = coef(1400 + rpmN * 1500), q1 = 1 / c.q1, q2 = 1 / c.q2, q3 = 1 / 1.2; // a ressonância sobe um pouco com o giro
    const two = !!(c.bank && c.pipe), d0 = two ? Math.min(PIPE - 2, Math.round(c.pipe[0] * sr)) : 0, d1 = two ? Math.min(PIPE - 2, Math.round(c.pipe[1] * sr)) : 0, echo = c.echo * (0.55 + 0.45 * thr), soft = 0.3 + 0.25 * thr, drive = c.drive * (0.7 + load * 0.6), over = thr < 0.05 && rpmN > 0.55;
    const a = this.a, k = this.k, n = this.n, s = this.s, b0 = this.buf[0], b1 = this.buf[1], M = PIPE - 1;
    let { phase, env, lp, pop, w, seed } = this, l0 = this.lpb[0], l1 = this.lpb[1];
    for (let i = 0; i < N; i++) {
      env += (on - env) * 0.0005; phase += step;
      if (phase >= 1) {
        phase -= 1; this.cyl = (this.cyl + 1) % c.cylinders; const r = this.rand(), B = two ? c.bank[this.cyl % c.bank.length] : 0;
        let amp = load * (c.pattern[this.cyl % c.pattern.length] || 1) * (1 + (r - 0.5) * c.jitter * 2);
        if (cut > 0 && this.rand() < cut * 0.62) { amp *= 0.08; if (this.rand() < 0.16) pop = 1.3; }
        if (c.crackle > 0 && over && this.rand() < c.crackle) pop = 1; // estalo ao aliviar em giro alto
        a[B] = amp; k[B] = 1; n[B] = amp * c.noise; seed = (this.seed ^ (seed << 1)) >>> 0 || 1;
      }
      // ruído rápido (xorshift): três sorteios por amostra
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; const r1 = ((seed & 1023) / 1023) - 0.5, r2 = (((seed >>> 10) & 1023) / 1023) - 0.5, r3 = (((seed >>> 20) & 1023) / 1023) - 0.5;
      let x0 = a[0] * k[0] + n[0] * r1, x1 = a[1] * k[1] + n[1] * r1; a[0] *= kd; a[1] *= kd; k[0] -= slope; k[1] -= slope; n[0] *= kn; n[1] *= kn;
      if (pop > 0.001) { x0 += r2 * pop * 3; pop *= 0.9985; }
      let e = x0 + x1;
      if (two) { // cada bancada volta pelo próprio cano, invertida e mais abafada
        const y0 = b0[(w - d0) & M], y1 = b1[(w - d1) & M]; l0 += (y0 - l0) * soft; l1 += (y1 - l1) * soft; x0 -= l0 * echo; x1 -= l1 * echo; b0[w] = x0; b1[w] = x1; w = (w + 1) & M; e = x0 + x1;
      }
      s[0] += f1 * s[1]; s[1] += f1 * (e - s[0] - s[1] * q1); s[2] += f2 * s[3]; s[3] += f2 * (e - s[2] - s[3] * q2); s[4] += f3 * s[5]; s[5] += f3 * (r3 * thr * 0.25 - s[4] - s[5] * q3);
      lp += (e - lp) * 0.08; let y = (s[1] + s[3] * 0.55 + lp * 0.6 + s[5] * 0.6) * drive;
      y = y > 3 ? 1 : y < -3 ? -1 : (y * (27 + y * y)) / (27 + 9 * y * y); // tangente hiperbólica aproximada
      const h = y - this.dx + 0.997 * this.dc; this.dx = y; this.dc = h; out[i] = h * 0.55 * env; // tira o nível contínuo
    }
    this.phase = phase; this.env = env; this.lp = lp; this.pop = pop; this.w = w; this.seed = seed; this.lpb[0] = l0; this.lpb[1] = l1;
    for (let ch = 1; ch < outputs[0].length; ch++) outputs[0][ch].set(out);
    return true;
  }

  rand() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
}

registerProcessor('engine', EngineProcessor);
