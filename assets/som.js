/* Sons do CAPS BET: tudo é gravação de verdade (pasta assets/audio).
   Trilha: duas músicas chinesas, uma depois da outra. Efeitos: um gongo, tambores e notas de cítara.
   Uso: CapsSom.toca('gongo'); CapsSom.define({ musica: false }); */
(() => {
  const CHAVE = 'capsbet:prefs', PASTA = './assets/audio/';
  const TRILHA = [{ arq: 'trilha-calma', v: 1 }, { arq: 'trilha-festa', v: 0.42, auge: 15 }]; // v iguala o volume das duas
  const VOL = { musica: 0.34, telao: 0.7, sons: 0.8 };
  const PADRAO = { sons: true, musica: true, vibrar: true };
  let ctx, saida, bMus, bSom, el, els = [], faixa = 0, telao = false, quieto = 0;
  const prefs = () => { try { return { ...PADRAO, ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }; } catch { return { ...PADRAO }; } };

  /* ---------- gravações: baixadas e preparadas antes do primeiro toque ---------- */
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext, GRAV = {};
  const carrega = (n) => (GRAV[n] ??= fetch(PASTA + n + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then((b) => new Promise((ok, ruim) => new Off(1, 44100, 44100).decodeAudioData(b, ok, ruim))).then((b) => {
    // acha o ataque da nota e iguala o volume
    let pico = 0; const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) pico = Math.max(pico, Math.abs(d[i])); let i = 0; while (i < d.length && Math.abs(d[i]) < pico * (n === 'tambor-forte' ? 0.5 : 0.12)) i++;
    return { b, de: Math.max(0, i / b.sampleRate - 0.012), ganho: 0.9 / (pico || 1) };
  }).catch(() => { delete GRAV[n]; return null; }));
  const NOMES = ['gongo', 'tambor', 'tambor-forte', 'tambores', 'nota-1', 'nota-2', 'nota-aguda', 'acorde', 'corrida'];
  if (Off) NOMES.forEach(carrega);

  function liga() {
    if (ctx) { if (ctx.state !== 'running' && !document.hidden) ctx.resume(); if (el?.paused && prefs().musica && !document.hidden) el.play().catch(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {}
    ctx = new A(); monta(ctx.destination); ctx.resume?.();
    els = TRILHA.map(({ arq }) => { const a = new Audio(); a.preload = 'none'; a.src = PASTA + arq + '.mp3'; a.addEventListener('ended', () => poeFaixa(faixa + 1)); a.addEventListener('timeupdate', nivel); ctx.createMediaElementSource(a).connect(bMus); return a; });
    el = els[0]; prepara(); musica();
  }
  function monta(destino) {
    const c = ctx.createDynamicsCompressor(); c.threshold.value = -10; c.ratio.value = 6; const g = ctx.createGain(); g.gain.value = 0.92; c.connect(g).connect(destino); saida = c;
    bMus = ctx.createGain(); bMus.gain.value = 0; bMus.connect(saida); bSom = ctx.createGain(); bSom.gain.value = VOL.sons; bSom.connect(saida);
  }
  function prepara() { const f = els[1]; if (telao && f && f.preload === 'none') { f.preload = 'auto'; f.load(); f.addEventListener('loadedmetadata', () => { if (faixa !== 1) f.currentTime = TRILHA[1].auge; }, { once: true }); } } // no telão, a música da virada já fica no ponto
  function poeFaixa(i, de = 0) { el.pause(); faixa = i % TRILHA.length; el = els[faixa]; try { if (Math.abs(el.currentTime - de) > 0.3) el.currentTime = de; } catch {} nivel(); if (prefs().musica) el.play().catch(() => {}); }
  function nivel() { // sobe e desce suave, e abaixa um pouco enquanto um efeito grande toca
    if (!ctx || !bMus) return; const t = ctx.currentTime, alvo = prefs().musica ? (telao ? VOL.telao : VOL.musica) * TRILHA[faixa].v * (t < quieto ? 0.4 : 1) : 0; bMus.gain.cancelScheduledValues(t); bMus.gain.setTargetAtTime(alvo, t, alvo < bMus.gain.value ? 0.12 : 0.7);
  }
  function musica() { if (!el) return; nivel(); if (prefs().musica) { if (!document.hidden) el.play().catch(() => {}); } else setTimeout(() => !prefs().musica && el.pause(), 500); }

  /* ---------- efeitos: [gravação, começa em (s), volume, velocidade, duração (s)] ---------- */
  const EFEITO = {
    toque: [['tambor', 0, 0.13, 2.7, 0.1]],
    volta: [['tambor', 0, 0.13, 2, 0.12]],
    ponto: [['tambor', 0, 0.5, 1.35, 0.3], ['nota-aguda', 0.07, 0.3, 1, 0.85]],
    segue: [['tambor', 0, 0.42, 1.2, 0.35], ['nota-2', 0.03, 0.3, 1, 1.1]],
    ruim: [['tambor-forte', 0, 0.5, 0.75, 0.9]],
    comeca: [['tambores', 0, 0.62, 1, 2.1], ['gongo', 1.75, 0.6, 1.25, 3]],
    truco: [['tambor-forte', 0, 1, 1, 0.75], ['gongo', 0.04, 0.65, 1.6, 2.2], ['tambor', 0.36, 0.7, 1, 0.45]],
    gira: Array.from({ length: 16 }, (_, i) => ['tambor', 2.7 * (i / 16) ** 1.7, 0.26, i % 2 ? 2.1 : 2.4, 0.12]),
    gongo: [['gongo', 0, 0.85, 1, 4.2]],
    entrada: [['gongo', 0, 0.75, 1, 4.2], ['nota-1', 0.55, 0.42, 1, 2.5]],
    cortina: [['gongo', 0, 0.3, 0.9, 4.4]],
    faixa: [['tambor-forte', 0, 0.35, 1, 0.75], ['corrida', 0.15, 0.4, 1, 2.1]],
    ganhou: [['gongo', 0, 0.8, 1, 4.2], ['corrida', 0.35, 0.55, 1, 2.1], ['acorde', 1.9, 0.5, 1, 1.3]],
    virada: [['gongo', 0, 1, 1, 4.2], ['tambores', 0.35, 0.8, 1, 2.1]],
  };
  const GRANDE = { gongo: 3, entrada: 3, ganhou: 3, comeca: 3, truco: 1.6 };
  function agenda(partes, quando) {
    return Promise.all(partes.map(async ([n, q, v, r, dur]) => {
      const g = await carrega(n); if (!g || !ctx) return; const t = Math.max(ctx.currentTime, quando + q), s = ctx.createBufferSource(), k = ctx.createGain(), fim = Math.min(dur, (g.b.duration - g.de) / r); // dur em segundos ouvidos
      s.buffer = g.b; s.playbackRate.value = r; k.gain.setValueAtTime(v * g.ganho, t); k.gain.setValueAtTime(v * g.ganho, t + fim * 0.65); k.gain.linearRampToValueAtTime(0, t + fim); s.connect(k).connect(bSom); s.start(t, g.de); s.stop(t + fim + 0.02);
    }));
  }
  function toca(nome) {
    if (!ctx || !prefs().sons || !EFEITO[nome] || document.hidden) return false; if (ctx.state !== 'running') ctx.resume();
    if (GRANDE[nome]) { quieto = ctx.currentTime + GRANDE[nome]; nivel(); setTimeout(nivel, GRANDE[nome] * 1000 + 60); }
    agenda(EFEITO[nome], ctx.currentTime + 0.01);
    if (nome === 'virada' && telao && prefs().musica) { quieto = 0; el.pause(); setTimeout(() => poeFaixa(1, TRILHA[1].auge), 1700); } // um gongo, e a música de festa já entra no auge
    return true;
  }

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
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { el.pause(); ctx.suspend(); } else { ctx.resume(); musica(); } });

  window.CapsSom = {
    toca, liga, prefs, qual: qualSom, efeitos: Object.keys(EFEITO), atualiza: musica, ligado: () => ctx?.state === 'running',
    define(p) { localStorage.setItem(CHAVE, JSON.stringify({ ...prefs(), ...p })); musica(); window.dispatchEvent(new Event('capsbet:prefs')); },
    telao(sim) { telao = sim; if (ctx) prepara(); nivel(); },
    agora: () => el && { faixa: TRILHA[faixa].arq, tempo: el.currentTime, dura: el.duration, parada: el.paused, volume: bMus.gain.value, erro: el.error?.message },
    /* só para conferir sem ouvir: desenha um efeito na memória */
    async prova(nome, seg) { const antes = [ctx, saida, bMus, bSom], o = new Off(2, 44100 * seg, 44100); await Promise.all(NOMES.map(carrega)); try { ctx = o; monta(o.destination); await agenda(EFEITO[nome], 0.01); } finally { [ctx, saida, bMus, bSom] = antes; } return o.startRendering(); },
    gravacoes: async () => Object.fromEntries(await Promise.all(NOMES.map(async (n) => { const g = await carrega(n); return [n, g && [+g.b.duration.toFixed(2), +g.de.toFixed(3), +g.ganho.toFixed(1)]]; }))),
  };
})();
