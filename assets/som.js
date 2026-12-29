/* Sons chineses do CAPS BET, todos feitos aqui (sem arquivos de áudio): gongo, tambor, pratos,
   bloco de madeira, guzheng e flauta. A trilha é "Mo Li Hua" (Flor de Jasmim), canção folclórica
   chinesa do século XVIII, em domínio público, com arranjo próprio.
   Uso: CapsSom.toca('gongo'); CapsSom.define({ musica: false }); */
(() => {
  const CHAVE = 'capsbet:prefs', TAU = Math.PI * 2, { sin, exp, random, max, min, floor } = Math;
  const VOL = { musica: 0.2, telao: 0.36, sons: 0.75 };
  let ctx, saida, sala, bMus, bSom, feitos = {}, relogio = 0, prox = 0, passo = 0, telao = false;
  const prefs = () => { try { return { sons: true, musica: true, vibrar: true, ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }; } catch { return { sons: true, musica: true, vibrar: true }; } };

  /* ---------- instrumentos: cada um vira um buffer, feito uma vez só ---------- */
  function buffer(nome, seg, faz) {
    if (feitos[nome]) return feitos[nome];
    const sr = ctx.sampleRate, n = floor(seg * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); faz(d, sr, n);
    let p = 0; for (let i = 0; i < n; i++) p = max(p, Math.abs(d[i])); const fim = min(n, floor(sr * 0.02)); for (let i = 0; i < n; i++) d[i] = (d[i] / (p || 1)) * (i > n - fim ? (n - i) / fim : 1);
    return (feitos[nome] = b);
  }
  // metal: soma de parciais que não são múltiplos exatos, como num gongo de verdade
  const metal = (d, sr, n, f0, razoes, { cai = 1, incha = 0, desce = 0, bate = 0.25 }) => {
    // cada parcial gira por multiplicação, em blocos de 64 amostras: bem mais leve que um seno por amostra
    razoes.forEach(([r, a], k) => {
      const f = f0 * r, tau = cai / (0.55 + r * 0.32), sobe = incha * (0.02 + k * 0.035), amp = (t) => a * exp(-t / tau) * (sobe ? 1 - exp(-t / sobe) : 1);
      [[1, 1], [1.0035, 0.6]].forEach(([des, peso]) => {
        let q = random() * TAU, x = Math.cos(q), y = sin(q), v = amp(0) * peso;
        for (let i = 0; i < n; i += 64) {
          const w = (TAU * f * des * (1 + desce * (1 - exp((-i / sr) * 7)))) / sr, c = Math.cos(w), s = sin(w), v2 = amp((i + 64) / sr) * peso, dv = (v2 - v) / 64, fim = min(n, i + 64);
          for (let m = i; m < fim; m++) { const nx = x * c - y * s; y = x * s + y * c; x = nx; d[m] += y * v; v += dv; } v = v2;
        }
      });
    });
    let y = 0; for (let i = 0; i < min(n, sr * 0.09); i++) { y += 0.35 * (random() * 2 - 1 - y); d[i] += y * bate * exp(-i / sr / 0.02) * razoes.length * 0.4; }
  };
  const INST = {
    gongo: () => buffer('gongo', 6.5, (d, sr, n) => metal(d, sr, n, 82, [[1, 1], [1.51, 0.75], [1.98, 0.7], [2.43, 0.5], [2.91, 0.5], [3.37, 0.42], [4.1, 0.34], [4.83, 0.3], [5.62, 0.24], [6.7, 0.18], [8.1, 0.13], [9.7, 0.09]], { cai: 3.6, incha: 1, desce: -0.018 })),
    gonguinho: () => buffer('gonguinho', 1.5, (d, sr, n) => metal(d, sr, n, 560, [[1, 1], [1.62, 0.5], [2.2, 0.42], [2.9, 0.3], [3.8, 0.2], [5.1, 0.12]], { cai: 0.62, desce: 0.2 })), // o gongo de ópera que "sobe"
    pratos: () => buffer('pratos', 1.6, (d, sr, n) => { metal(d, sr, n, 410, [[1, 0.5], [1.34, 0.6], [1.79, 0.7], [2.41, 0.7], [3.13, 0.8], [4.27, 0.8], [5.41, 0.7], [6.9, 0.6], [8.8, 0.5]], { cai: 1.15, bate: 0.2 }); let x = 0; for (let i = 0; i < n; i++) { const r = random() * 2 - 1, a = r - x; x = r; d[i] += a * 1.6 * exp(-i / sr / 0.24); } }),
    tambor: () => buffer('tambor', 0.9, (d, sr, n) => { let f = 0, y = 0; for (let i = 0; i < n; i++) { const t = i / sr; f += (TAU * (78 + 95 * exp(-t * 26))) / sr; y += 0.18 * (random() * 2 - 1 - y); d[i] = sin(f) * exp(-t / 0.2) + 0.35 * sin(f * 1.59) * exp(-t / 0.09) + y * 1.5 * exp(-t / 0.012); } }),
    madeira: () => buffer('madeira', 0.16, (d, sr, n) => { for (let i = 0; i < n; i++) { const t = i / sr; d[i] = sin(TAU * 1180 * t) * exp(-t / 0.017) + 0.5 * sin(TAU * 2790 * t) * exp(-t / 0.007); } }),
    peixe: () => buffer('peixe', 0.24, (d, sr, n) => { for (let i = 0; i < n; i++) { const t = i / sr; d[i] = sin(TAU * (520 + 90 * exp(-t * 60)) * t) * exp(-t / 0.035) + 0.3 * sin(TAU * 1390 * t) * exp(-t / 0.01); } }), // "peixe de madeira" dos templos
    moeda: () => buffer('moeda', 0.6, (d, sr, n) => [[0, 2637], [0.07, 3520], [0.15, 3136]].forEach(([q, f]) => { for (let i = floor(q * sr); i < n; i++) { const t = i / sr - q; d[i] += (sin(TAU * f * t) + 0.5 * sin(TAU * f * 2.76 * t)) * exp(-t / 0.09); } })),
    traques: () => buffer('traques', 2.6, (d, sr, n) => { for (let k = 0; k < 46; k++) { const q = floor((k / 46 + random() * 0.03) * n * 0.93), a = 0.4 + random() * 0.6; let y = 0; for (let i = 0; i < sr * 0.05 && q + i < n; i++) { y += 0.6 * (random() * 2 - 1 - y); d[q + i] += y * a * exp(-i / sr / 0.008); } } }),
    // corda dedilhada (Karplus-Strong): base do guzheng
    corda: (m) => buffer('corda' + m, 3.2, (d, sr, n) => {
      const f = 440 * 2 ** ((m - 69) / 12), p = sr / f, L = floor(p - 0.48), x = p - L - 0.28, eta = (1 - x) / (1 + x), a = new Float32Array(L); // passa-tudo acerta a afinação fina
      let y = 0; for (let i = 0; i < L; i++) { y += 0.62 * (random() * 2 - 1 - y); a[i] = y; }
      const perde = 0.5 ** (1 / (f * (m > 76 ? 0.62 : 0.85))); let ant = 0, e1 = 0, s1 = 0, dc = 0;
      for (let i = 0; i < n; i++) { const k = i % L, v = a[k], lp = 0.72 * v + 0.28 * ant; ant = v; const o = eta * lp + e1 - eta * s1; e1 = lp; s1 = o; a[k] = perde * o; dc += 0.02 * (v - dc); d[i] = v - dc; }
    }),
  };

  function liga() {
    if (ctx) { if (ctx.state !== 'running' && !document.hidden) ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {}
    ctx = new A();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; const fim = ctx.createGain(); fim.gain.value = 0.9; comp.connect(fim).connect(ctx.destination); saida = comp;
    monta(); ctx.resume?.(); toque();
  }
  function monta() { // sala com eco curto, um canal para a música e um para os efeitos
    const sr = ctx.sampleRate, n = floor(sr * 1.9), b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += 0.3 * (random() * 2 - 1 - y); d[i] = y * (1 - i / n) ** 2.6; } }
    sala = ctx.createConvolver(); sala.buffer = b; const g = ctx.createGain(); g.gain.value = 0.8; sala.connect(g).connect(saida);
    bMus = ctx.createGain(); bMus.gain.value = 0; bMus.connect(saida); const e = ctx.createGain(); e.gain.value = 0.5; bMus.connect(e).connect(sala);
    bSom = ctx.createGain(); bSom.gain.value = VOL.sons; bSom.connect(saida); const e2 = ctx.createGain(); e2.gain.value = 0.22; bSom.connect(e2).connect(sala);
  }
  function solta(b, { q = 0, v = 1, r = 1, para = bSom, vib = 0, sobe = 0 } = {}) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), t = max(ctx.currentTime, q || ctx.currentTime); s.buffer = b; s.playbackRate.value = r; g.gain.value = v; s.connect(g).connect(para);
    if (sobe) { s.playbackRate.setValueAtTime(r * 2 ** (-sobe / 12), t); s.playbackRate.exponentialRampToValueAtTime(r, t + 0.09); }
    if (vib && s.detune) { const o = ctx.createOscillator(), k = ctx.createGain(); o.frequency.value = 5.2; k.gain.setValueAtTime(0, t); k.gain.linearRampToValueAtTime(vib, t + 0.45); o.connect(k).connect(s.detune); o.start(t); o.stop(t + 2.6); }
    s.start(t);
  }
  const guzheng = (m, q, v, o = {}) => { const b = Math.round(m / 3) * 3; solta(INST.corda(b), { q, v, r: 2 ** ((m - b) / 12), ...o }); };
  function flauta(m, q, dur, v, para) { // flauta de bambu: tom puro com sopro e vibrato
    const f = 440 * 2 ** ((m - 69) / 12), g = ctx.createGain(), o = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sine'; o2.type = 'triangle'; o.frequency.setValueAtTime(f * 0.985, q); o.frequency.exponentialRampToValueAtTime(f, q + 0.07); o2.frequency.value = f * 2; g2.gain.value = 0.16; l.frequency.value = 5; lg.gain.setValueAtTime(0, q); lg.gain.linearRampToValueAtTime(f * 0.007, q + min(0.5, dur * 0.7)); l.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime(v, q + 0.07); g.gain.setValueAtTime(v * 0.85, max(q + 0.08, q + dur - 0.1)); g.gain.linearRampToValueAtTime(0, q + dur + 0.06); o.connect(g); o2.connect(g2).connect(g); g.connect(para); [o, o2, l].forEach((x) => { x.start(q); x.stop(q + dur + 0.1); });
  }

  /* ---------- trilha ---------- */
  // Mo Li Hua, em graus: [semitons acima de dó, duração em colcheias]. Tônica = fá.
  const D = 0, R = 2, M = 4, S = 7, L = 9, D2 = 12, Lb = -3, Sb = -5;
  const MOLIHUA = [
    [M, 2], [M, 1], [S, 1], [L, 1], [D2, 1], [D2, 1], [L, 1], [S, 2], [S, 1], [L, 1], [S, 4], [M, 2], [M, 1], [S, 1], [L, 1], [D2, 1], [D2, 1], [L, 1], [S, 2], [S, 1], [L, 1], [S, 4],
    [S, 2], [S, 2], [S, 2], [M, 1], [S, 1], [L, 2], [L, 2], [S, 4], [M, 2], [R, 1], [M, 1], [S, 2], [M, 1], [R, 1], [D, 2], [D, 1], [R, 1], [D, 4],
    [M, 1], [R, 1], [D, 1], [M, 1], [R, 3], [M, 1], [S, 2], [L, 1], [D2, 1], [S, 4], [R, 2], [M, 1], [S, 1], [R, 1], [M, 1], [D, 1], [Lb, 1], [Sb, 4], [Lb, 2], [D, 2], [R, 3], [M, 1], [D, 1], [R, 1], [D, 1], [Lb, 1], [Sb, 8],
  ];
  const BAIXO = [D, L - 12, D, S - 12, D, L - 12, S - 12, D, R, S - 12, R, Sb, L - 12, R, Sb, Sb]; // um por compasso
  const TOM = 65, COLCHEIA = 60 / 72 / 2, PENTA = [0, 2, 4, 7, 9];
  const roteiro = (() => { // três passadas: guzheng, flauta, os dois; com respiro entre elas
    const ev = []; let c = 0;
    const respiro = (n) => { for (let i = 0; i < n * 8; i++) if (i % 2 === 0 || i % 8 === 7) ev.push([c + i, 'g', PENTA[(i * 3 + floor(i / 8) * 2) % 5] + 12 * (floor(i / 5) % 2), 0.34, 0]); ev.push([c, 'b', D - 12, 0.6, 0]); c += n * 8; };
    const passada = (voz) => { let t = c; MOLIHUA.forEach(([n, d], i) => { if (voz !== 'f') { ev.push([t, 'g', n, 0.85, d > 2 ? 22 : 0, i % 7 === 3]); if (d >= 4) ev.push([t + 2, 'g', n - 12, 0.3, 0], [t + 3, 'g', n, 0.26, 0]); } if (voz !== 'g') ev.push([t, 'f', n, voz === 'f' ? 0.3 : 0.17, d]); t += d; });
      const cs = Math.ceil((t - c) / 8); for (let k = 0; k < cs; k++) { const b = BAIXO[k % 16]; ev.push([c + k * 8, 'b', b - 12, 0.6, 0]); (voz === 'g' ? [4] : [2, 3, 4, 6]).forEach((x, i) => ev.push([c + k * 8 + x, 'g', b + [0, 7, 12, 7][i], 0.26, 0])); if (voz === 'd') ev.push([c + k * 8, 't', 0, 0.16, 0], [c + k * 8 + 4, 'm', 0, 0.1, 0]); } c = t; };
    respiro(2); passada('g'); respiro(2); passada('f'); respiro(2); passada('d'); return { ev: ev.sort((a, b) => a[0] - b[0]), fim: c };
  })();
  function nota([, tipo, n, v, d, orna], q, para) {
    if (tipo === 'g') guzheng(TOM + n, q + random() * 0.012, v * (0.9 + random() * 0.2), { para, vib: d, sobe: orna ? 2 : 0 }); else if (tipo === 'b') { guzheng(TOM + n, q, v, { para }); guzheng(TOM + n + 12, q + 0.03, v * 0.35, { para }); }
    else if (tipo === 'f') flauta(TOM + 12 + n, q, d * COLCHEIA * 0.96, v, para); else if (tipo === 't') solta(INST.tambor(), { q, v, r: 0.8, para }); else solta(INST.peixe(), { q, v, para });
  }
  function agenda() {
    if (!ctx || ctx.state !== 'running') return; const { ev, fim } = roteiro; if (prox < ctx.currentTime - 1) prox = ctx.currentTime + 0.15 - ev[passo][0] * COLCHEIA; // prox = começo da volta atual
    while (prox + ev[passo][0] * COLCHEIA < ctx.currentTime + 1.2) { const e = ev[passo]; nota(e, prox + e[0] * COLCHEIA, bMus); if (++passo >= ev.length) { passo = 0; prox += fim * COLCHEIA; } }
  }
  function toque() { // liga ou desliga a trilha conforme o ajuste
    if (!ctx) return; const quer = prefs().musica, t = ctx.currentTime; bMus.gain.cancelScheduledValues(t); bMus.gain.setTargetAtTime(quer ? (telao ? VOL.telao : VOL.musica) : 0, t, quer ? 0.9 : 0.15);
    if (quer && !relogio) { passo = 0; prox = t + 0.5; relogio = setInterval(agenda, 300); agenda(); } else if (!quer && relogio) { clearInterval(relogio); relogio = 0; }
  }

  /* ---------- efeitos ---------- */
  const sobeGuzheng = (q, v = 0.4, de = 60, n = 13) => { for (let i = 0; i < n; i++) guzheng(de + 5 + PENTA[i % 5] + 12 * floor(i / 5), q + i * 0.045, v * (0.6 + i / n / 2)); };
  const EFEITO = {
    toque: (q) => solta(INST.peixe(), { q, v: 0.3, r: 1.25 }),
    volta: (q) => solta(INST.peixe(), { q, v: 0.3, r: 0.85 }),
    ponto: (q) => { solta(INST.madeira(), { q, v: 0.34 }); solta(INST.madeira(), { q: q + 0.09, v: 0.42, r: 1.2 }); },
    segue: (q) => { solta(INST.tambor(), { q, v: 0.42, r: 1.15 }); solta(INST.madeira(), { q, v: 0.22 }); },
    ruim: (q) => solta(INST.gonguinho(), { q, v: 0.2, r: 0.62 }),
    comeca: (q) => { [0, 0.2, 0.36, 0.48, 0.57, 0.64, 0.7].forEach((d, i) => solta(INST.tambor(), { q: q + d, v: 0.32 + i * 0.05, r: 1.1 })); solta(INST.gonguinho(), { q: q + 0.82, v: 0.34 }); solta(INST.pratos(), { q: q + 0.82, v: 0.16 }); },
    truco: (q) => { solta(INST.tambor(), { q, v: 0.75, r: 0.9 }); solta(INST.pratos(), { q: q + 0.02, v: 0.36 }); solta(INST.gonguinho(), { q: q + 0.24, v: 0.4 }); },
    gira: (q) => { for (let i = 0; i < 22; i++) solta(INST.madeira(), { q: q + 2.6 * (i / 22) ** 1.7, v: 0.2, r: 0.9 + (i % 2) * 0.15 }); },
    gongo: (q) => solta(INST.gongo(), { q, v: 0.7 }),
    entrada: (q) => { solta(INST.gongo(), { q, v: 0.55 }); sobeGuzheng(q + 0.35, 0.34); },
    cortina: (q) => solta(INST.gongo(), { q, v: 0.26 }),
    faixa: (q) => { solta(INST.pratos(), { q, v: 0.12 }); solta(INST.gonguinho(), { q: q + 0.12, v: 0.16 }); solta(INST.gonguinho(), { q: q + 0.36, v: 0.18, r: 1.12 }); },
    ganhou: (q) => { solta(INST.gongo(), { q, v: 0.6 }); solta(INST.pratos(), { q: q + 0.05, v: 0.24 }); sobeGuzheng(q + 0.18, 0.42); [0.75, 0.95, 1.2].forEach((d) => solta(INST.moeda(), { q: q + d, v: 0.13 })); },
    virada: (q) => { [0, 2.4, 4.8].forEach((d) => solta(INST.gongo(), { q: q + d, v: 0.62 })); for (let k = 0; k < 28; k++) { const d = 1.2 + k * 0.32; solta(INST.tambor(), { q: q + d, v: k % 4 ? 0.32 : 0.52, r: k % 4 === 2 ? 1.25 : 1 }); if (k % 2) solta(INST.pratos(), { q: q + d, v: 0.2 }); if (k % 4 === 3) solta(INST.gonguinho(), { q: q + d + 0.16, v: 0.3 }); } [0.6, 3.4, 6.4, 9].forEach((d) => solta(INST.traques(), { q: q + d, v: 0.34 })); sobeGuzheng(q + 10.2, 0.5, 60, 16); },
  };
  function toca(nome, forca) { if (!ctx || ctx.state === 'closed' || (!forca && !prefs().sons) || !EFEITO[nome]) return false; if (ctx.state !== 'running') { if (document.hidden) return false; ctx.resume(); } EFEITO[nome](ctx.currentTime + 0.01); return true; }

  /* ---------- botões do app ---------- */
  function qualSom(b) {
    if (b.closest('.splash-screen')) return 'entrada'; if (b.dataset.som) return b.dataset.som === 'nada' ? null : b.dataset.som;
    const t = (b.textContent || '').trim().toUpperCase(), r = (b.getAttribute('aria-label') || '').toUpperCase();
    if (/^(PEDIR )?(TRUCO|SEIS|NOVE|DOZE)\b/.test(t) && b.closest('.console')) return 'truco'; if (/^GIRAR/.test(t)) return 'gira'; if (/^(COMEÇAR|DAR AS CARTAS|PRÓXIMA MÃO|ABRIR APOSTAS|DE NOVO)/.test(t)) return 'comeca';
    if (/^(VOLTAR|FECHAR)/.test(r) || /quiet-cancel|undo|floating-back/.test(b.className)) return 'volta'; if (/\bbad\b/.test(b.className)) return 'ruim';
    if (/score-side|win-hand/.test(b.className)) return 'ponto'; if (/cta-wide|gold-button|spin-cta|\bgood\b/.test(b.className)) return 'segue'; return 'toque';
  }
  document.addEventListener('click', (e) => { liga(); const b = e.target.closest?.('button, .splash-screen'); if (!b || b.disabled) return; const n = qualSom(b); if (n) toca(n); }, true);
  ['pointerup', 'touchend', 'keydown'].forEach((n) => document.addEventListener(n, liga, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });

  window.CapsSom = {
    toca, liga, prefs, qual: qualSom, efeitos: Object.keys(EFEITO), atualiza: toque, ligado: () => ctx?.state === 'running',
    define(p) { localStorage.setItem(CHAVE, JSON.stringify({ ...prefs(), ...p })); toque(); window.dispatchEvent(new Event('capsbet:prefs')); },
    telao(sim) { telao = sim; toque(); },
    /* só para conferir sem ouvir: desenha um efeito ou um trecho da trilha num arquivo na memória */
    async prova(nome, seg) { const antes = [ctx, saida, sala, bMus, bSom, feitos], o = new OfflineAudioContext(2, 44100 * seg, 44100); try { ctx = o; feitos = {}; const c = o.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; c.connect(o.destination); saida = c; monta(); if (nome === 'trilha') { bMus.gain.value = VOL.musica; for (const e of roteiro.ev) if (e[0] * COLCHEIA < seg) nota(e, 0.01 + e[0] * COLCHEIA, bMus); } else EFEITO[nome](0.01); const p = o.startRendering(); [ctx, saida, sala, bMus, bSom, feitos] = antes; return await p; } finally { [ctx, saida, sala, bMus, bSom, feitos] = antes; } },
    duracao: roteiro.fim * COLCHEIA,
  };
})();
