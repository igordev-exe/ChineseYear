/* Teatro chinês de papel do telão. Tudo é desenhado aqui, em camadas de "papel" com sombra.
   Uso: const t = CapsTeatro.monta(canvas, { aoAbrir, aoCair }); t.festa(true); t.sai(); */
(() => {
  const W = 1200, H = 900, VOLTA = 66; // palco virtual e duração do espetáculo (s)
  const TAU = Math.PI * 2, { sin, cos, abs, min, max, floor, PI } = Math;
  const lim = (v, a = 0, b = 1) => min(b, max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const suave = (t) => ((t = lim(t)), t * t * (3 - 2 * t));
  const passa = (t, a, b) => suave((t - a) / (b - a));
  const janela = (t, a, b, c, d) => passa(t, a, b) * (1 - passa(t, c, d));
  const quica = (t) => { t = lim(t); const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
  const sorte = (n) => { const x = sin(n * 127.1 + 311.7) * 43758.5453; return x - floor(x); };

  const COR = {
    ouro: '#f0b93f', ouroClaro: '#ffe6a0', ouroEscuro: '#a96a12', laca: '#c4161f', lacaClara: '#e5392f', vinho: '#7a0c17', escuro: '#3a0610',
    creme: '#fff1d2', jade: '#2a8c78', jadeEscuro: '#14594f', noite: '#0d1838',
  };

  function monta(tela, op = {}) {
    const base = op.base ?? './assets'; let ctx = tela.getContext('2d');
    const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let S = 1, Q = 1, perto = null, segura = null, VISTA = 1180, fig = {}, fotos = {}, vivo = true, quadro = 0, t0 = null, volta = -1, caiu = -1, emFesta = !!op.festa, festaEm = 0, teto = 2;

    /* ---------- papel ---------- */
    const folha = (w, h) => { const c = document.createElement('canvas'); c.width = max(1, Math.ceil(w * S)); c.height = max(1, Math.ceil(h * S)); const g = c.getContext('2d'); g.scale(S, S); g.lineJoin = g.lineCap = 'round'; return [c, g]; };
    const grao = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 220; const g = c.getContext('2d'), d = g.createImageData(220, 220);
      for (let i = 0; i < d.data.length; i += 4) { const v = Math.random(); d.data[i] = d.data[i + 1] = d.data[i + 2] = v > 0.5 ? 255 : 0; d.data[i + 3] = abs(v - 0.5) * 30; }
      g.putImageData(d, 0, 0);
      for (let i = 0; i < 90; i++) { g.strokeStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(40,10,0,.07)'; g.lineWidth = 0.7; g.beginPath(); const x = Math.random() * 220, y = Math.random() * 220, a = Math.random() * 6; g.moveTo(x, y); g.quadraticCurveTo(x + cos(a) * 9, y + sin(a) * 9, x + cos(a + 0.7) * 20, y + sin(a + 0.7) * 20); g.stroke(); }
      return c;
    })();
    /* recorta: desenha a peça, põe textura, a borda clara do corte e a sombra em baixo */
    function recorta(w, h, desenha, { sombra = 12, dy = 7, alfa = 0.55, borda = 1.7, corBorda = '#fff3d6', textura = true } = {}) {
      const m = sombra * 2 + 6, [c1, g1] = folha(w + m * 2, h + m * 2);
      g1.translate(m, m); desenha(g1);
      if (textura) { g1.setTransform(1, 0, 0, 1, 0, 0); g1.globalCompositeOperation = 'source-atop'; g1.fillStyle = g1.createPattern(grao, 'repeat'); g1.fillRect(0, 0, c1.width, c1.height); }
      const [c2, g2] = folha(w + m * 2, h + m * 2); g2.setTransform(1, 0, 0, 1, 0, 0);
      if (borda) {
        const [b, gb] = folha(w + m * 2, h + m * 2); gb.setTransform(1, 0, 0, 1, 0, 0); gb.drawImage(c1, 0, 0); gb.globalCompositeOperation = 'source-in'; gb.fillStyle = corBorda; gb.fillRect(0, 0, b.width, b.height);
        g2.shadowColor = `rgba(8,0,6,${alfa})`; g2.shadowBlur = sombra * S; g2.shadowOffsetY = dy * S; g2.drawImage(b, -borda * 0.5 * S, -borda * S);
        g2.shadowColor = 'transparent';
      } else { g2.shadowColor = `rgba(8,0,6,${alfa})`; g2.shadowBlur = sombra * S; g2.shadowOffsetY = dy * S; }
      g2.drawImage(c1, 0, 0);
      return { c: c2, w: w + m * 2, h: h + m * 2, m };
    }
    /* poe: desenha a peça com o ponto (ax, ay) dela em x, y */
    function poe(f, x, y, { ax = 0.5, ay = 0.5, r = 0, sx = 1, sy = sx, a = 1 } = {}) {
      if (!f || a <= 0.003) return;
      ctx.save(); ctx.translate(x, y); if (r) ctx.rotate(r); if (sx !== 1 || sy !== 1) ctx.scale(sx, sy); if (a < 1) ctx.globalAlpha = a;
      const w = f.w - f.m * 2, h = f.h - f.m * 2; ctx.drawImage(f.c, -f.m - w * ax, -f.m - h * ay, f.w, f.h); ctx.restore();
    }

    /* ---------- desenhos ---------- */
    const caminho = (g, pts, fecha = true) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (fecha) g.closePath(); };
    function nuvemRedonda(g, r, n, giro = 0) { g.beginPath(); for (let i = 0; i < n; i++) { const a = giro + (i / n) * TAU, b = giro + ((i + 1) / n) * TAU, k = r * (1 + 0.05 * sin(i * 2.3)); g.arc(cos((a + b) / 2) * k * 0.94, sin((a + b) / 2) * k * 0.94, (r * PI) / n * 1.16, a - 1.25, b + 1.25); } g.closePath(); }
    const grega = (g, x, y, w, t, cor) => { g.strokeStyle = cor; g.lineWidth = t * 0.13; g.lineJoin = 'miter'; const n = max(1, Math.round(w / t)), p = w / n; for (let i = 0; i < n; i++) { g.save(); g.translate(x + i * p, y); g.scale(p / t, 1); g.beginPath(); g.moveTo(0, t * 0.92); g.lineTo(t * 0.08, t * 0.92); g.lineTo(t * 0.08, t * 0.08); g.lineTo(t * 0.86, t * 0.08); g.lineTo(t * 0.86, t * 0.68); g.lineTo(t * 0.34, t * 0.68); g.lineTo(t * 0.34, t * 0.38); g.lineTo(t * 0.6, t * 0.38); g.stroke(); g.beginPath(); g.moveTo(t * 0.08, t * 0.92); g.lineTo(t, t * 0.92); g.stroke(); g.restore(); } };
    function telhado(g, x, y, w, h, beira, cor, risco) {
      // telhado de templo, com as pontas viradas para cima
      g.beginPath(); g.moveTo(x - w / 2 - beira, y - h * 0.16); g.quadraticCurveTo(x - w / 2 + beira * 0.2, y + h * 0.02, x - w * 0.27, y - h);
      g.lineTo(x + w * 0.27, y - h); g.quadraticCurveTo(x + w / 2 - beira * 0.2, y + h * 0.02, x + w / 2 + beira, y - h * 0.16);
      g.quadraticCurveTo(x + w / 2 + beira * 0.35, y + h * 0.18, x + w * 0.4, y + h * 0.2); g.lineTo(x - w * 0.4, y + h * 0.2); g.quadraticCurveTo(x - w / 2 - beira * 0.35, y + h * 0.18, x - w / 2 - beira, y - h * 0.16); g.closePath();
      g.fillStyle = cor; g.fill(); g.save(); g.clip(); g.strokeStyle = risco; g.lineWidth = min(3, max(1.2, w * 0.008)); const n = max(5, Math.round(w / 21));
      for (let i = 0; i <= n; i++) { const k = i / n * 2 - 1; g.beginPath(); g.moveTo(x + k * w * 0.27, y - h); g.quadraticCurveTo(x + k * w * 0.36, y - h * 0.3, x + k * (w / 2 + beira * 0.6), y + h * 0.25); g.stroke(); } g.restore();
      g.strokeStyle = COR.ouro; g.lineWidth = max(2, h * 0.085); g.beginPath(); g.moveTo(x - w / 2 - beira, y - h * 0.16); g.quadraticCurveTo(x - w / 2 - beira * 0.35, y + h * 0.18, x - w * 0.4, y + h * 0.2); g.lineTo(x + w * 0.4, y + h * 0.2); g.quadraticCurveTo(x + w / 2 + beira * 0.35, y + h * 0.18, x + w / 2 + beira, y - h * 0.16); g.stroke();
      g.lineWidth = max(2.5, h * 0.12); g.beginPath(); g.moveTo(x - w * 0.29, y - h); g.lineTo(x + w * 0.29, y - h); g.stroke();
    }
    // morro de pedra e grama que segura o templo; desce até ficar atrás das ondas
    function morro(g, x, topo, w, h) {
      const forma = () => { g.beginPath(); g.moveTo(x - w / 2, topo + h); g.bezierCurveTo(x - w * 0.46, topo + h * 0.5, x - w * 0.4, topo + h * 0.16, x - w * 0.29, topo + 6); g.quadraticCurveTo(x - w * 0.2, topo - 9, x, topo - 6); g.quadraticCurveTo(x + w * 0.2, topo - 9, x + w * 0.29, topo + 6); g.bezierCurveTo(x + w * 0.4, topo + h * 0.16, x + w * 0.46, topo + h * 0.5, x + w / 2, topo + h); g.closePath(); };
      forma(); g.fillStyle = '#1d6a5a'; g.fill(); g.save(); forma(); g.clip();
      for (let k = 1; k < 7; k++) { g.strokeStyle = k % 2 ? 'rgba(143,214,190,.5)' : 'rgba(240,190,90,.45)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - w * 0.62, topo + h + k * 22); g.bezierCurveTo(x - w * 0.4, topo + k * 25, x - w * 0.25, topo + k * 21 - 8, x, topo + k * 21 - 6); g.bezierCurveTo(x + w * 0.25, topo + k * 21 - 8, x + w * 0.4, topo + k * 25, x + w * 0.62, topo + h + k * 22); g.stroke(); }
      for (let k = 0; k < 9; k++) { const l = 30 + k * 5; g.fillStyle = k % 2 ? '#d9c08a' : '#f0dcae'; g.fillRect(x - l / 2 + sin(k * 0.7) * 7, topo + 2 + k * 13, l, 9); } g.restore(); // escada
      [[-0.27, 15], [-0.21, 11], [0.22, 12], [0.28, 16]].forEach(([k, r]) => { g.fillStyle = '#2f8f74'; g.beginPath(); g.arc(x + w * k, topo + 2, r, PI, 0); g.fill(); g.strokeStyle = 'rgba(255,236,180,.45)'; g.lineWidth = 2; g.beginPath(); g.arc(x + w * k, topo + 2, r * 0.6, PI, 0); g.stroke(); });
    }
    // palácio imperial: terraço, dois andares e telhados de ouro
    function palacio(g) {
      const X = 370, telha = '#d58a1e', risco = 'rgba(110,34,0,.45)';
      [[0, 300, 740, 50, '#c9a56a'], [34, 270, 672, 36, '#e6cb96']].forEach(([x, y, w, h, c]) => { g.fillStyle = c; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(122,60,20,.35)'; g.fillRect(x, y + h - 6, w, 6); for (let i = x + 14; i < x + w - 8; i += 26) { g.fillStyle = '#fff1d2'; g.fillRect(i, y - 13, 7, 16); } g.fillRect(x + 6, y - 15, w - 12, 5); });
      g.fillStyle = '#f3dfb4'; caminho(g, [[X - 62, 258], [X + 62, 258], [X + 96, 350], [X - 96, 350]]); g.fill(); g.fillStyle = COR.laca; caminho(g, [[X - 34, 258], [X + 34, 258], [X + 54, 350], [X - 54, 350]]); g.fill(); g.strokeStyle = 'rgba(90,20,10,.4)'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const y = 262 + i * 10, k = (y - 258) / 92; g.beginPath(); g.moveTo(X - mix(62, 96, k), y); g.lineTo(X + mix(62, 96, k), y); g.stroke(); }
      const andar = (w, y, h, n) => { g.fillStyle = '#8f101c'; g.fillRect(X - w / 2, y, w, h); const p = w / n; for (let i = 0; i < n; i++) { const x = X - w / 2 + i * p; g.fillStyle = '#ffd268'; g.fillRect(x + p * 0.2, y + h * 0.24, p * 0.6, h * 0.76); g.strokeStyle = '#7a0c17'; g.lineWidth = 2; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x + p * (0.2 + k * 0.15), y + h * 0.24); g.lineTo(x + p * (0.2 + k * 0.15), y + h); g.stroke(); } for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x + p * 0.2, y + h * (0.24 + k * 0.19)); g.lineTo(x + p * 0.8, y + h * (0.24 + k * 0.19)); g.stroke(); } } for (let i = 0; i <= n; i++) { g.fillStyle = COR.lacaClara; g.fillRect(X - w / 2 + i * p - 6, y, 12, h); g.fillStyle = COR.ouro; g.fillRect(X - w / 2 + i * p - 7, y + h - 6, 14, 6); } g.fillStyle = COR.jadeEscuro; g.fillRect(X - w / 2 - 8, y - 2, w + 16, 12); g.fillStyle = COR.ouro; for (let i = 0; i < n * 3; i++) g.fillRect(X - w / 2 + (i + 0.35) * (w / n / 3), y + 1, 5, 6); };
      andar(540, 176, 84, 7); telhado(g, X, 172, 610, 66, 34, telha, risco); andar(330, 84, 34, 5); telhado(g, X, 80, 400, 62, 34, telha, risco);
      [-1, 1].forEach((k) => { g.fillStyle = COR.ouro; g.beginPath(); g.moveTo(X + k * 116, 20); g.quadraticCurveTo(X + k * 150, 12, X + k * 138, -12); g.quadraticCurveTo(X + k * 120, -4, X + k * 104, 18); g.fill(); });
      g.fillStyle = '#17305f'; g.fillRect(X - 34, 92, 68, 30); g.strokeStyle = COR.ouro; g.lineWidth = 3; g.strokeRect(X - 34, 92, 68, 30); texto(g, '大吉', X, 109, 25, COR.ouroClaro, { fonte: HAN });
    }
    // número gigante de ouro, com espessura
    function numerao(g, n) {
      g.translate(118, 148); for (let k = 16; k > 0; k -= 2) texto(g, n, 0, k, 268, k > 12 ? '#4a0510' : '#8f101c', { contorno: k > 12 ? '#4a0510' : '#8f101c' });
      texto(g, n, 0, 0, 268, '#fff1d2', { contorno: '#fff1d2' }); g.lineWidth = 16; g.strokeStyle = COR.laca; g.font = '268px "Changa One", Impact, sans-serif'; g.strokeText(n, 0, 0); texto(g, n, 0, 0, 268, gradOuro(g, -105, 95));
      g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,255,255,.2)'; caminho(g, [[-120, -120], [120, -120], [120, -40], [-120, 24]]); g.fill(); g.restore();
    }
    // lanterna que sobe ao céu
    function balao(g) { const d = g.createLinearGradient(0, 0, 0, 78); d.addColorStop(0, '#ff9a3c'); d.addColorStop(0.7, '#ffd873'); d.addColorStop(1, '#fff6cf'); g.fillStyle = d; g.beginPath(); g.moveTo(14, 78); g.bezierCurveTo(-2, 40, 0, 4, 32, 2); g.bezierCurveTo(64, 4, 66, 40, 50, 78); g.closePath(); g.fill(); g.strokeStyle = 'rgba(190,70,10,.45)'; g.lineWidth = 2; [22, 42].forEach((x) => { g.beginPath(); g.moveTo(x, 78); g.quadraticCurveTo(x - 32 < 0 ? x - 8 : x + 8, 36, 32, 3); g.stroke(); }); g.fillStyle = '#a3400f'; g.fillRect(13, 75, 38, 6); }
    // lanterna em forma de flor, que boia no rio
    function lotus(g) { [[-26, 0.5, '#f27a8a'], [26, -0.5, '#f27a8a'], [-14, 0.24, '#ff9fa6'], [14, -0.24, '#ff9fa6'], [0, 0, '#ffc9c4']].forEach(([x, a, c]) => { g.save(); g.translate(42 + x, 54); g.rotate(-a * 1.5); g.fillStyle = c; g.beginPath(); g.moveTo(0, 4); g.bezierCurveTo(-20, -8, -12, -34, 0, -46); g.bezierCurveTo(12, -34, 20, -8, 0, 4); g.fill(); g.strokeStyle = 'rgba(180,40,60,.35)'; g.lineWidth = 1.5; g.stroke(); g.restore(); }); g.fillStyle = '#ffe27a'; g.beginPath(); g.ellipse(42, 36, 9, 13, 0, 0, TAU); g.fill(); g.fillStyle = COR.jade; g.beginPath(); g.ellipse(42, 58, 38, 8, 0, 0, TAU); g.fill(); }
    function pipa(g, cor, asa) { g.translate(70, 60); g.fillStyle = asa; g.beginPath(); g.moveTo(0, -8); g.bezierCurveTo(-26, -58, -70, -44, -64, -14); g.bezierCurveTo(-60, 8, -26, 10, 0, 4); g.bezierCurveTo(26, 10, 60, 8, 64, -14); g.bezierCurveTo(70, -44, 26, -58, 0, -8); g.fill(); g.fillStyle = cor; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-20, 8, -46, 14, -34, 36); g.bezierCurveTo(-22, 50, -8, 28, 0, 12); g.bezierCurveTo(8, 28, 22, 50, 34, 36); g.bezierCurveTo(46, 14, 20, 8, 0, 0); g.fill(); [-1, 1].forEach((k) => { g.fillStyle = COR.ouroClaro; g.beginPath(); g.arc(k * 40, -24, 11, 0, TAU); g.fill(); g.fillStyle = cor; g.beginPath(); g.arc(k * 40, -24, 5, 0, TAU); g.fill(); }); g.fillStyle = COR.escuro; g.beginPath(); g.ellipse(0, 2, 5, 22, 0, 0, TAU); g.fill(); }
    function pagode(g, x, chao, andares, w, h) {
      for (let i = 0; i < andares; i++) {
        const lw = w * (1 - i * 0.135), y = chao - i * h; g.fillStyle = i % 2 ? '#a3121b' : COR.laca; g.fillRect(x - lw * 0.33, y - h * 0.72, lw * 0.66, h * 0.72);
        const n = 3; for (let k = 0; k < n; k++) { const jw = lw * 0.13, jx = x + (k - 1) * lw * 0.21; g.fillStyle = '#ffcf5c'; g.beginPath(); g.moveTo(jx - jw / 2, y - 3); g.lineTo(jx - jw / 2, y - h * 0.34); g.arc(jx, y - h * 0.34, jw / 2, PI, 0); g.lineTo(jx + jw / 2, y - 3); g.fill(); g.strokeStyle = COR.vinho; g.lineWidth = 1.6; g.beginPath(); g.moveTo(jx, y - 3); g.lineTo(jx, y - h * 0.44); g.moveTo(jx - jw / 2, y - h * 0.2); g.lineTo(jx + jw / 2, y - h * 0.2); g.stroke(); }
        g.fillStyle = COR.ouro; g.fillRect(x - lw * 0.38, y - 4, lw * 0.76, 5);
        telhado(g, x, y - h * 0.62, lw * 0.86, h * 0.42, lw * 0.08, COR.jadeEscuro, 'rgba(255,230,160,.28)');
      }
      const y = chao - andares * h; g.strokeStyle = COR.ouro; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y + h * 0.05); g.lineTo(x, y - h * 0.5); g.stroke(); g.fillStyle = COR.ouro; [0.02, -0.14, -0.28].forEach((k, i) => { g.beginPath(); g.ellipse(x, y + h * k, 11 - i * 3, 5 - i, 0, 0, TAU); g.fill(); });
    }
    function serra(g, w, h, picos, cor, veio) {
      g.beginPath(); g.moveTo(0, h); let x = 0; g.lineTo(0, h - picos[0][1] * 0.35);
      picos.forEach(([lw, ph], i) => { const p = picos[i + 1]?.[1] ?? picos[0][1], vale = h - min(ph, p) * 0.38; g.bezierCurveTo(x + lw * 0.22, h - ph * 0.45, x + lw * 0.26, h - ph, x + lw * 0.5, h - ph); g.bezierCurveTo(x + lw * 0.72, h - ph, x + lw * 0.74, h - ph * 0.5, x + lw, vale); x += lw; });
      g.lineTo(w, h); g.closePath(); g.fillStyle = cor; g.fill(); g.save(); g.clip(); g.strokeStyle = veio; x = 0;
      picos.forEach(([lw, ph]) => { for (let k = 1; k < 5; k++) { g.lineWidth = 3.4 - k * 0.5; g.globalAlpha = 0.75 - k * 0.14; g.beginPath(); g.moveTo(x + lw * (0.06 + k * 0.03), h - ph * 0.1 + k * 26); g.bezierCurveTo(x + lw * 0.26, h - ph * 0.45 + k * 20, x + lw * 0.3, h - ph + k * 19, x + lw * 0.5, h - ph + k * 19); g.bezierCurveTo(x + lw * 0.7, h - ph + k * 19, x + lw * 0.7, h - ph * 0.5 + k * 20, x + lw * (0.94 - k * 0.03), h - ph * 0.1 + k * 26); g.stroke(); } x += lw; });
      g.restore();
    }
    function onda(g, w, h, r, cores) {
      const n = Math.ceil(w / (r * 1.5)) + 1;
      const fila = (y, dx) => { for (let i = -1; i <= n; i++) { const x = i * r * 1.5 + dx; cores.forEach((c, k) => { g.beginPath(); g.arc(x, y, r * (1 - k * 0.19), PI, 0); g.closePath(); g.fillStyle = c; g.fill(); }); } };
      g.fillStyle = cores[0]; g.fillRect(0, r * 1.1, w, h); for (let y = r, k = 0; y < h + r; y += r * 0.52, k++) fila(y, k % 2 ? r * 0.75 : 0);
      g.clearRect(0, h, w, h);
    }
    const escama = (g, w, h, cor, claro) => {
      g.fillStyle = COR.ouro; g.beginPath(); g.moveTo(-w * 0.3, -h * 0.42); g.quadraticCurveTo(-w * 0.12, -h * 0.98, w * 0.02, -h * 0.72); g.quadraticCurveTo(w * 0.12, -h * 0.86, w * 0.34, -h * 0.4); g.fill();
      g.beginPath(); g.ellipse(0, 0, w * 0.5, h * 0.5, 0, 0, TAU); g.fillStyle = cor; g.fill(); g.save(); g.clip();
      g.fillStyle = '#ffd98a'; g.beginPath(); g.ellipse(0, h * 0.52, w * 0.52, h * 0.26, 0, 0, TAU); g.fill(); g.strokeStyle = claro; g.lineWidth = 2.6;
      for (let r = 0; r < 3; r++) for (let i = -2; i < 3; i++) { g.beginPath(); g.arc(i * w * 0.24 + (r % 2 ? w * 0.12 : 0), -h * 0.34 + r * h * 0.21, w * 0.13, 0, PI); g.stroke(); } g.restore();
    };
    function cabecaDragao(g) {
      // olha para a direita; centro do pescoço em (62, 118)
      const chama = (x, y, a, t, cor) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = cor; g.beginPath(); g.moveTo(0, -t * 0.24); g.bezierCurveTo(-t * 0.5, -t * 0.42, -t * 0.7, -t * 0.02, -t, -t * 0.26); g.bezierCurveTo(-t * 0.82, t * 0.22, -t * 0.4, t * 0.34, 0, t * 0.24); g.fill(); g.restore(); };
      [[80, 70, 0.75], [62, 92, 0.35], [56, 118, 0], [62, 142, -0.35], [82, 160, -0.75]].forEach(([x, y, a]) => chama(x, y, a, 62, COR.ouro));
      [[86, 78, 0.6], [72, 100, 0.2], [70, 126, -0.12], [84, 148, -0.5]].forEach(([x, y, a]) => chama(x, y, a, 46, '#ef6a26'));
      // chifres
      g.strokeStyle = COR.ouroClaro; g.lineWidth = 10; g.beginPath(); g.moveTo(112, 62); g.bezierCurveTo(100, 34, 78, 30, 62, 8); g.moveTo(92, 34); g.quadraticCurveTo(96, 18, 90, 6); g.stroke(); g.strokeStyle = COR.ouroEscuro; g.lineWidth = 2; g.stroke();
      // queixo e boca
      g.fillStyle = COR.vinho; g.beginPath(); g.moveTo(110, 122); g.quadraticCurveTo(160, 128, 214, 118); g.lineTo(196, 150); g.quadraticCurveTo(150, 166, 112, 150); g.fill();
      g.fillStyle = COR.laca; g.beginPath(); g.moveTo(92, 134); g.quadraticCurveTo(138, 158, 204, 142); g.quadraticCurveTo(212, 156, 196, 164); g.quadraticCurveTo(140, 184, 92, 158); g.closePath(); g.fill();
      g.fillStyle = '#ff8a5c'; g.beginPath(); g.moveTo(134, 148); g.quadraticCurveTo(168, 132, 208, 136); g.quadraticCurveTo(180, 144, 160, 156); g.fill();
      g.fillStyle = COR.creme; [146, 164, 182].forEach((x) => { caminho(g, [[x, 150], [x + 6, 138], [x + 12, 149]]); g.fill(); });
      // cara
      g.fillStyle = COR.lacaClara; g.beginPath(); g.moveTo(78, 142); g.bezierCurveTo(66, 92, 88, 58, 124, 58); g.bezierCurveTo(152, 58, 158, 78, 182, 82); g.bezierCurveTo(206, 70, 232, 80, 230, 102); g.bezierCurveTo(230, 120, 214, 124, 200, 124); g.quadraticCurveTo(152, 132, 118, 126); g.quadraticCurveTo(112, 148, 78, 142); g.fill();
      g.fillStyle = COR.creme; [138, 158, 178, 198].forEach((x, i) => { caminho(g, [[x, 125 - i], [x + 6, 139 - i], [x + 12, 124 - i]]); g.fill(); });
      g.fillStyle = COR.ouro; g.beginPath(); g.ellipse(212, 94, 13, 10, -0.2, 0, TAU); g.fill(); g.fillStyle = COR.vinho; g.beginPath(); g.ellipse(216, 95, 5, 4, 0, 0, TAU); g.fill();
      g.strokeStyle = COR.ouro; g.lineWidth = 4; g.beginPath(); g.moveTo(98, 130); g.bezierCurveTo(84, 124, 86, 104, 100, 106); g.bezierCurveTo(110, 108, 108, 120, 100, 118); g.moveTo(152, 104); g.quadraticCurveTo(172, 112, 192, 106); g.moveTo(158, 94); g.quadraticCurveTo(174, 100, 190, 95); g.stroke();
      // olho e sobrancelha
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(136, 86, 17, 16, 0, 0, TAU); g.fill(); g.fillStyle = '#1b0a10'; g.beginPath(); g.arc(141, 87, 9, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(144, 83, 3, 0, TAU); g.fill();
      g.fillStyle = COR.jade; g.beginPath(); g.moveTo(108, 78); g.bezierCurveTo(112, 56, 142, 50, 164, 74); g.bezierCurveTo(144, 66, 126, 68, 108, 78); g.fill();
      chama(108, 166, -1.25, 34, COR.ouroClaro); chama(128, 170, -1.45, 30, COR.ouro);
    }
    function roseta(g, r, cores) {
      cores.forEach((c, k) => { const rr = r * (1 - k * 0.27), n = 14 - k * 2; g.fillStyle = c; for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * TAU + k * 0.2); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(rr * 0.12, -rr * 0.4, rr * 0.19, -rr * 0.8, 0, -rr); g.bezierCurveTo(-rr * 0.19, -rr * 0.8, -rr * 0.12, -rr * 0.4, 0, 0); g.fill(); g.restore(); } });
      g.fillStyle = COR.creme; for (let i = 0; i < 14; i++) { const a = (i / 14 + 1 / 28) * TAU; g.beginPath(); g.arc(cos(a) * r * 0.93, sin(a) * r * 0.93, r * 0.035, 0, TAU); g.fill(); } g.beginPath(); g.arc(0, 0, r * 0.12, 0, TAU); g.fill();
    }
    function lanterna(g, w, h, letra) {
      const cx = w / 2, c = h * 0.36, rx = w * 0.47, ry = h * 0.255, d = g.createRadialGradient(cx, c, 4, cx, c, rx * 1.15); d.addColorStop(0, '#ff8a4a'); d.addColorStop(0.45, '#e8322c'); d.addColorStop(1, '#a50f1a');
      g.strokeStyle = COR.ouro; g.lineWidth = w * 0.03; for (let i = -2; i < 3; i++) { g.beginPath(); g.moveTo(cx + i * w * 0.035, h * 0.68); g.quadraticCurveTo(cx + i * w * 0.05, h * 0.84, cx + i * w * 0.055, h * 0.98); g.stroke(); }
      g.beginPath(); g.ellipse(cx, c, rx, ry, 0, 0, TAU); g.fillStyle = d; g.fill(); g.save(); g.clip(); g.strokeStyle = 'rgba(255,214,120,.6)'; g.lineWidth = 2; [0.25, 0.58, 0.85].forEach((k) => { g.beginPath(); g.ellipse(cx, c, rx * k, ry, 0, 0, TAU); g.stroke(); }); g.restore();
      g.fillStyle = COR.ouro; g.fillRect(cx - rx * 0.52, c - ry - h * 0.025, rx * 1.04, h * 0.045); g.fillRect(cx - rx * 0.52, c + ry - h * 0.02, rx * 1.04, h * 0.045); g.beginPath(); g.arc(cx, h * 0.675, w * 0.06, 0, TAU); g.fill();
      if (letra) texto(g, letra, cx, c + 3, w * 0.5, COR.ouroClaro, { fonte: HAN });
    }
    const flor = (g, x, y, r, a, cor = '#ffe3dc') => { g.save(); g.translate(x, y); g.rotate(a); for (let i = 0; i < 5; i++) { g.save(); g.rotate((i / 5) * TAU); g.beginPath(); g.ellipse(0, -r * 0.62, r * 0.46, r * 0.5, 0, 0, TAU); g.fillStyle = cor; g.fill(); g.strokeStyle = '#e8868a'; g.lineWidth = 1.3; g.stroke(); g.restore(); } g.strokeStyle = '#c4263a'; g.lineWidth = 1.4; for (let i = 0; i < 7; i++) { const b = (i / 7) * TAU; g.beginPath(); g.moveTo(0, 0); g.lineTo(cos(b) * r * 0.48, sin(b) * r * 0.48); g.stroke(); g.fillStyle = COR.ouro; g.beginPath(); g.arc(cos(b) * r * 0.52, sin(b) * r * 0.52, r * 0.085, 0, TAU); g.fill(); } g.fillStyle = '#c4263a'; g.beginPath(); g.arc(0, 0, r * 0.16, 0, TAU); g.fill(); g.restore(); };
    function galho(g) { // ameixeira em flor, nasce no canto de cima
      const ramo = (p, l0, l1) => { for (let i = 0; i < 26; i++) { const k = i / 26, m = (i + 1) / 26, b = (t) => [0, 1].map((j) => (1 - t) ** 3 * p[0][j] + 3 * (1 - t) ** 2 * t * p[1][j] + 3 * (1 - t) * t * t * p[2][j] + t ** 3 * p[3][j]), [x0, y0] = b(k), [x1, y1] = b(m); g.strokeStyle = '#5b2417'; g.lineWidth = mix(l0, l1, k); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } };
      ramo([[-10, 30], [70, 20], [120, 90], [250, 70]], 17, 5); ramo([[78, 48], [110, 100], [90, 130], [130, 175]], 9, 3); ramo([[150, 72], [180, 40], [210, 30], [236, 22]], 7, 2.5); ramo([[20, 30], [30, 90], [10, 120], [36, 165]], 9, 3);
      [[60, 34, 19], [112, 78, 23], [168, 78, 18], [214, 74, 22], [252, 68, 15], [100, 122, 18], [130, 172, 17], [192, 34, 17], [236, 22, 14], [24, 92, 19], [36, 162, 16], [146, 48, 14]].forEach(([x, y, r], i) => flor(g, x, y, r, i * 1.1, i % 3 ? '#ffe3dc' : '#ffb9b4'));
      [[84, 92], [118, 148], [182, 58], [272, 64], [16, 128], [222, 40], [48, 140]].forEach(([x, y]) => { g.fillStyle = '#e4495a'; g.beginPath(); g.arc(x, y, 6.5, 0, TAU); g.fill(); });
    }
    function nuvemPapel(g, w, cor, veio) {
      const k = w / 300, bolhas = [[62, 92, 34], [104, 62, 44], [160, 50, 48], [212, 74, 40], [248, 98, 27], [150, 96, 40]];
      g.scale(k, k); g.fillStyle = cor; g.beginPath(); g.moveTo(0, 124); g.quadraticCurveTo(30, 100, 62, 104); g.lineTo(250, 104); g.quadraticCurveTo(284, 106, 300, 118); g.quadraticCurveTo(270, 122, 240, 126); g.quadraticCurveTo(150, 142, 70, 128); g.quadraticCurveTo(30, 122, 0, 124); g.fill();
      bolhas.forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }); g.strokeStyle = veio; g.lineWidth = 4.5;
      [[104, 62, 34, 1], [160, 52, 38, -1], [212, 76, 30, 1], [64, 94, 24, -1]].forEach(([x, y, r, d]) => { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = (d > 0 ? PI : 0) + d * (i / 40) * TAU * 1.35, q = r * (1 - i / 48); g.lineTo(x + cos(a) * q, y + sin(a) * q); } g.stroke(); });
      g.beginPath(); g.moveTo(24, 118); g.quadraticCurveTo(110, 122, 150, 118); g.quadraticCurveTo(220, 110, 276, 116); g.stroke();
    }
    function garca(g) { // corpo da garça, voando para a direita
      g.fillStyle = '#fffaf0'; g.beginPath(); g.moveTo(8, 60); g.quadraticCurveTo(50, 34, 92, 44); g.quadraticCurveTo(126, 44, 150, 22); g.quadraticCurveTo(160, 12, 170, 18); g.lineTo(196, 24); g.lineTo(168, 28); g.quadraticCurveTo(140, 58, 100, 66); g.quadraticCurveTo(60, 76, 8, 60); g.fill();
      g.fillStyle = '#22252e'; g.beginPath(); g.moveTo(40, 50); g.quadraticCurveTo(10, 48, 0, 66); g.quadraticCurveTo(30, 74, 56, 66); g.fill(); g.strokeStyle = '#22252e'; g.lineWidth = 6; g.beginPath(); g.moveTo(112, 52); g.quadraticCurveTo(140, 44, 156, 23); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(20, 64); g.lineTo(-22, 76); g.moveTo(30, 67); g.lineTo(-14, 84); g.stroke();
      g.fillStyle = COR.lacaClara; g.beginPath(); g.ellipse(163, 15, 8, 5, -0.2, 0, TAU); g.fill(); g.fillStyle = COR.ouro; caminho(g, [[172, 18], [200, 25], [170, 25]]); g.fill();
    }
    function asa(g) { g.fillStyle = '#fffaf0'; g.beginPath(); g.moveTo(74, 100); g.quadraticCurveTo(50, 40, 0, 6); g.quadraticCurveTo(60, 6, 104, 46); g.quadraticCurveTo(122, 72, 110, 100); g.fill(); g.strokeStyle = '#d8c7a4'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(84 + i * 7, 96); g.quadraticCurveTo(70 + i * 8, 52, 26 + i * 16, 16 + i * 5); g.stroke(); } g.fillStyle = '#22252e'; g.beginPath(); g.moveTo(0, 6); g.quadraticCurveTo(34, 22, 52, 52); g.quadraticCurveTo(48, 26, 66, 16); g.quadraticCurveTo(34, 4, 0, 6); g.fill(); }
    function junco(g) { // barco chinês
      const vela = (x, y, w, h, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w * 0.75, y - h * 0.02, x + w, y + h * 0.3); g.quadraticCurveTo(x + w * 1.08, y + h * 0.7, x + w * 0.92, y + h); g.lineTo(x - w * 0.12, y + h * 0.94); g.closePath(); g.fill(); g.strokeStyle = COR.ouro; g.lineWidth = 2.4; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(x - w * 0.12 * (i / 6), y + h * 0.94 * (i / 6)); g.lineTo(x + w * mix(0.86, 1.02, sin(i / 6 * PI)), y + h * (0.08 + 0.92 * i / 6)); g.stroke(); } };
      g.strokeStyle = '#5b2417'; g.lineWidth = 6; g.beginPath(); g.moveTo(66, 60); g.lineTo(66, 188); g.moveTo(134, 10); g.lineTo(134, 188); g.moveTo(206, 66); g.lineTo(206, 188); g.stroke(); vela(40, 62, 58, 96, '#e5662f'); vela(94, 12, 92, 144, COR.lacaClara); vela(186, 68, 50, 90, '#e5662f');
      g.fillStyle = '#6b2b18'; g.beginPath(); g.moveTo(6, 158); g.quadraticCurveTo(20, 178, 44, 176); g.lineTo(214, 176); g.quadraticCurveTo(250, 172, 262, 142); g.quadraticCurveTo(260, 200, 226, 218); g.lineTo(58, 218); g.quadraticCurveTo(20, 206, 6, 158); g.fill(); g.strokeStyle = COR.ouro; g.lineWidth = 4; g.beginPath(); g.moveTo(12, 168); g.quadraticCurveTo(26, 186, 48, 185); g.lineTo(216, 185); g.quadraticCurveTo(246, 182, 258, 158); g.stroke(); g.fillStyle = COR.ouroClaro; [80, 120, 160, 200].forEach((x) => { g.beginPath(); g.arc(x, 201, 6, 0, TAU); g.fill(); });
    }
    function carpa(g) { // nada para a direita, com o corpo em arco
      g.fillStyle = '#ffb27a'; g.beginPath(); g.moveTo(30, 62); g.quadraticCurveTo(2, 44, -4, 20); g.quadraticCurveTo(18, 30, 26, 46); g.quadraticCurveTo(20, 74, 0, 92); g.quadraticCurveTo(26, 90, 40, 70); g.fill(); g.beginPath(); g.moveTo(78, 30); g.quadraticCurveTo(84, 4, 116, 6); g.quadraticCurveTo(108, 20, 112, 34); g.fill(); g.beginPath(); g.moveTo(92, 72); g.quadraticCurveTo(82, 96, 62, 98); g.quadraticCurveTo(74, 82, 74, 70); g.fill();
      g.fillStyle = '#fff4e4'; g.beginPath(); g.moveTo(24, 60); g.quadraticCurveTo(60, 14, 118, 26); g.quadraticCurveTo(152, 36, 158, 56); g.quadraticCurveTo(132, 82, 92, 76); g.quadraticCurveTo(54, 76, 24, 60); g.fill(); g.save(); g.clip(); g.fillStyle = '#ef5a26'; [[62, 40, 24, 20], [106, 34, 22, 18], [146, 40, 16, 14]].forEach(([x, y, a, b]) => { g.beginPath(); g.ellipse(x, y, a, b, 0.2, 0, TAU); g.fill(); }); g.strokeStyle = 'rgba(190,60,20,.5)'; g.lineWidth = 1.6; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(48 + i * 13 + (j % 2) * 6, 34 + j * 12, 7, -1.2, 1.2); g.stroke(); } g.restore(); g.fillStyle = '#1b0a10'; g.beginPath(); g.arc(142, 50, 4.5, 0, TAU); g.fill(); g.strokeStyle = COR.ouro; g.lineWidth = 2.5; g.beginPath(); g.moveTo(156, 58); g.quadraticCurveTo(168, 62, 166, 74); g.stroke();
    }
    const texto = (g, t, x, y, tam, cor, { fonte = '"Changa One", Impact, sans-serif', contorno, esp = 0 } = {}) => { g.font = `${tam}px ${fonte}`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (contorno) { g.strokeStyle = contorno; g.lineWidth = tam * 0.14; g.strokeText(t, x, y + esp); } g.fillStyle = cor; g.fillText(t, x, y + esp); };
    const HAN = '"Ma Shan Zheng", "KaiTi", "STKaiti", "Noto Serif CJK SC", "Microsoft YaHei", serif';
    const gradOuro = (g, y0, y1) => { const d = g.createLinearGradient(0, y0, 0, y1); d.addColorStop(0, '#fff0b8'); d.addColorStop(0.45, COR.ouro); d.addColorStop(1, '#b87416'); return d; };

    // marionete: o desenho como veio, só com a sombra do papel (sem borda branca). px, py = onde ficam os pés
    const POSES = { 'cabra-aberta': [0.501, 1, 543], 'cabra-pulo': [0.459, 1, 561], 'cabra-aceno': [0.479, 0.995, 550], 'cabra-lanterna': [0.45, 0.994, 544], 'cabra-gongo': [0.356, 0.993, 545], 'cabra-viva': [0.502, 0.996, 549], 'tigre-aberto': [0.502, 0.998, 544], 'tigre-chute': [0.544, 0.996, 546], 'tigre-lingote': [0.49, 0.994, 540], 'tigre-tambor': [0.463, 0.951, 568], 'tigre-bombinha': [0.531, 0.994, 543], 'tigre-viva': [0.502, 0.998, 548] };
    function adesivo(n) { const img = fotos[n], [px, py, a] = POSES[n], alt = a * 0.5, w = alt * (img.naturalWidth / img.naturalHeight); return Object.assign(recorta(w, alt, (g) => { g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, alt); }, { sombra: 12, dy: 8, alfa: 0.55, borda: 0, textura: false }), { px, py }); }

    function prepara() {
      const f = (fig = {});
      const aneis = [[720, 26, '#13234c'], [590, 24, '#1a3262'], [468, 22, '#234777'], [356, 20, '#336488'], [262, 18, '#5f8f92']];
      f.aneis = aneis.map(([r, n, c]) => recorta(r * 2.2, r * 2.2, (g) => { g.translate(r * 1.1, r * 1.1); nuvemRedonda(g, r, n); g.fillStyle = c; g.fill(); }, { sombra: 22, dy: 6, alfa: 0.6, corBorda: 'rgba(255,240,205,.55)' }));
      f.lua = recorta(420, 420, (g) => { g.translate(210, 210); g.fillStyle = COR.ouro; g.beginPath(); for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; g.lineTo(cos(a) * 208, sin(a) * 208); g.lineTo(cos(a + TAU / 80) * 190, sin(a + TAU / 80) * 190); } g.fill(); const d = g.createRadialGradient(-40, -50, 20, 0, 0, 190); d.addColorStop(0, '#fffbe6'); d.addColorStop(1, '#ffdc8c'); g.fillStyle = d; g.beginPath(); g.arc(0, 0, 182, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(214,140,40,.55)'; g.lineWidth = 3; for (let i = 0; i < 32; i++) { g.save(); g.rotate((i / 32) * TAU); g.beginPath(); g.arc(0, -160, 13, 0, PI); g.stroke(); g.beginPath(); g.arc(0, -160, 6, 0, PI); g.stroke(); g.restore(); } g.beginPath(); g.arc(0, 0, 138, 0, TAU); g.stroke(); texto(g, '羊', 0, 6, 190, 'rgba(206,60,34,.42)', { fonte: HAN }); }, { sombra: 34, dy: 4, alfa: 0.4 });
      f.serra1 = recorta(1300, 420, (g) => serra(g, 1300, 420, [[230, 250], [190, 350], [240, 230], [210, 300], [230, 400], [200, 270]], '#2f6f86', '#8fd0c4'), { sombra: 18, alfa: 0.5 });
      f.serra2 = recorta(1300, 330, (g) => serra(g, 1300, 330, [[260, 290], [230, 170], [270, 130], [260, 180], [280, 310]], '#1f5870', '#e0b862'), { sombra: 20, alfa: 0.55 });
      f.serra3 = recorta(1300, 210, (g) => serra(g, 1300, 210, [[330, 190], [330, 90], [320, 80], [320, 185]], '#153f56', '#d59d42'), { sombra: 20, alfa: 0.6 });
      f.pagode = recorta(460, 650, (g) => { morro(g, 230, 512, 450, 138); pagode(g, 230, 512, 5, 270, 88); }, { sombra: 16 });
      f.pagodinho = recorta(380, 520, (g) => { morro(g, 190, 324, 370, 196); pagode(g, 190, 324, 4, 180, 68); }, { sombra: 12 });
      f.ondas = [['#0f5563', '#e9d39a', '#17707a', '#e9d39a', '#1f8a8c'], ['#0c4552', '#fff1d2', '#12616e', '#f0c668', '#187983'], ['#08313f', '#f0b93f', '#0d4a58', '#ffe6a0', '#126070']].map((c, i) => recorta(1420, 220, (g) => onda(g, 1420, 220, 62 + i * 9, c), { sombra: 16, dy: -5, alfa: 0.5 }));
      f.corpo = [[COR.lacaClara, '#ffb43f'], [COR.laca, '#f59a2f']].map(([c, k]) => recorta(100, 110, (g) => { g.translate(50, 62); escama(g, 92, 86, c, k); }, { sombra: 9 }));
      f.cauda = recorta(130, 100, (g) => { g.translate(120, 50); [[0.35, 92, COR.ouro], [-0.35, 92, COR.ouro], [0, 112, '#ef6a26']].forEach(([a, t, c]) => { g.save(); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, -18); g.bezierCurveTo(-t * 0.5, -34, -t * 0.7, -4, -t, -16); g.bezierCurveTo(-t * 0.8, 16, -t * 0.4, 30, 0, 18); g.fill(); g.restore(); }); }, { sombra: 9 });
      f.cabeca = recorta(250, 200, cabecaDragao, { sombra: 11 });
      f.perola = recorta(80, 80, (g) => { g.translate(40, 40); g.fillStyle = COR.ouro; for (let i = 0; i < 9; i++) { g.save(); g.rotate(i / 9 * TAU); g.beginPath(); g.moveTo(-8, -20); g.quadraticCurveTo(-6, -36, 8, -39); g.quadraticCurveTo(2, -28, 9, -20); g.fill(); g.restore(); } g.fillStyle = '#fffdf2'; g.beginPath(); g.arc(0, 0, 24, 0, TAU); g.fill(); g.strokeStyle = COR.lacaClara; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 13, 0.4, 5); g.stroke(); }, { sombra: 10 });
      f.fogos = [['#ffd35a', '#f0552d', '#ffe9ab'], ['#ff7a8a', '#c4161f', '#ffd35a'], ['#5fd3b4', '#17806f', '#ffe9ab'], ['#ffe9ab', '#f0a63a', '#c4161f']].map((c) => recorta(260, 260, (g) => { g.translate(130, 130); roseta(g, 124, c); }, { sombra: 10, alfa: 0.4 }));
      f.moeda = recorta(44, 44, (g) => { g.fillStyle = gradOuro(g, 0, 44); g.beginPath(); g.arc(22, 22, 21, 0, TAU); g.rect(28, 16, -12, 12); g.fill('evenodd'); g.strokeStyle = COR.ouroEscuro; g.lineWidth = 2; g.beginPath(); g.arc(22, 22, 17, 0, TAU); g.stroke(); g.strokeRect(14.5, 14.5, 15, 15); }, { sombra: 5, dy: 3 });
      f.petala = recorta(20, 16, (g) => { g.fillStyle = '#ffd9d3'; g.beginPath(); g.moveTo(2, 8); g.bezierCurveTo(4, -2, 16, 0, 18, 8); g.bezierCurveTo(16, 16, 4, 18, 2, 8); g.fill(); }, { sombra: 3, dy: 2, borda: 0.8, textura: false });
      f.papeis = [COR.lacaClara, COR.ouro, '#ffe9ab', '#38b195'].map((c) => recorta(15, 22, (g) => { g.fillStyle = c; g.fillRect(0, 0, 15, 22); }, { sombra: 3, dy: 2, borda: 0, textura: false }));
      f.faixas = ['FELIZ ANO NOVO  ·  新年快乐', '2027 CHEGOU!', 'ANO DA CABRA  ·  羊年大吉'].map((frase) => recorta(640, 92, (g) => { g.fillStyle = COR.vinho; caminho(g, [[0, 24], [70, 24], [70, 88], [0, 88], [24, 56]]); g.fill(); caminho(g, [[640, 24], [570, 24], [570, 88], [640, 88], [616, 56]]); g.fill(); g.fillStyle = COR.lacaClara; g.fillRect(44, 4, 552, 70); g.strokeStyle = COR.ouro; g.lineWidth = 3; g.strokeRect(52, 12, 536, 54); texto(g, frase, 320, 41, frase.length < 14 ? 48 : 37, COR.ouroClaro, { fonte: `"Changa One", ${HAN}` }); }, { sombra: 12 }));
      f.aviso = recorta(520, 84, (g) => { g.fillStyle = COR.jadeEscuro; caminho(g, [[0, 20], [60, 20], [60, 80], [0, 80], [22, 50]]); g.fill(); caminho(g, [[520, 20], [460, 20], [460, 80], [520, 80], [498, 50]]); g.fill(); g.fillStyle = COR.jade; g.fillRect(38, 4, 444, 62); g.strokeStyle = COR.ouro; g.lineWidth = 3; g.strokeRect(45, 11, 430, 48); texto(g, 'A VIRADA VEM AÍ', 260, 37, 38, COR.ouroClaro); }, { sombra: 12 });
      f.pipas = [[COR.lacaClara, '#ffb43f'], ['#2a8c78', '#ffe2a6'], ['#d9503f', '#8fd0c4']].map((c) => recorta(140, 112, (g) => pipa(g, ...c), { sombra: 9 }));
      f.lotus = recorta(84, 68, lotus, { sombra: 8 });
      /* cenário secreto da virada */
      f.aneisF = [[730, 26, '#1b0930'], [610, 24, '#390d40'], [490, 22, '#6b1145'], [380, 20, '#a51a3b'], [275, 18, '#d8432f']].map(([r, n, c]) => recorta(r * 2.2, r * 2.2, (g) => { g.translate(r * 1.1, r * 1.1); nuvemRedonda(g, r, n); g.fillStyle = c; g.fill(); }, { sombra: 22, dy: 6, alfa: 0.55, corBorda: 'rgba(255,214,120,.8)' }));
      f.numeros = ['2', '0', '2', '7'].map((n) => recorta(236, 300, (g) => numerao(g, n), { sombra: 18, dy: 10 }));
      f.palacio = recorta(740, 350, palacio, { sombra: 18 });
      f.balao = recorta(64, 82, balao, { sombra: 6, dy: 3, borda: 1.2 });
      f.nuvensF = [[430, '#ffe2a6', '#c4161f'], [380, '#f7c768', '#8f101c']].map(([w, c, v]) => recorta(w, w * 0.47, (g) => nuvemPapel(g, w, c, v), { sombra: 16, dy: 8, alfa: 0.5 }));
      f.ondasF = [['#7a0c17', '#ffd98a', '#a3121b', '#ffd98a', '#d2342c'], ['#5c0711', '#fff1d2', '#8a0e1a', '#f0c668', '#b5141f'], ['#3a0610', '#f0b93f', '#6d0a15', '#ffe6a0', '#8f101c']].map((c, i) => recorta(1420, 220, (g) => onda(g, 1420, 220, 62 + i * 9, c), { sombra: 16, dy: -5, alfa: 0.5 }));

      /* cortina: pregas, com barra dourada */
      f.cortina = recorta(600, 780, (g) => { for (let i = 0; i < 12; i++) { const d = g.createLinearGradient(i * 50, 0, i * 50 + 50, 0); d.addColorStop(0, '#6d0a15'); d.addColorStop(0.38, '#d8262a'); d.addColorStop(0.6, '#b5141f'); d.addColorStop(1, '#5a0812'); g.fillStyle = d; g.beginPath(); g.rect(i * 50, 0, 51, 742); g.arc(i * 50 + 25, 742, 25, 0, PI); g.fill(); } g.fillStyle = COR.ouro; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(i * 50 + 25, 742, 25, 0, PI); g.arc(i * 50 + 25, 728, 25, PI, 0, true); g.fill(); } g.globalAlpha = 0.5; for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) texto(g, '福', x * 100 + 25 + (y % 2) * 50, y * 145 + 90, 44, '#f5b942', { fonte: HAN }); }, { sombra: 18, dy: 4 });
      f.sanefa = recorta(1060, 130, (g) => { for (let i = 0; i < 9; i++) { const x = i * 117.8; const d = g.createLinearGradient(x, 0, x + 118, 0); d.addColorStop(0, '#7a0c17'); d.addColorStop(0.5, '#dc2b2c'); d.addColorStop(1, '#7a0c17'); g.fillStyle = COR.ouro; g.beginPath(); g.ellipse(x + 59, 40, 60, 82, 0, 0, PI); g.fill(); g.fillStyle = d; g.beginPath(); g.rect(x, 0, 118, 42); g.ellipse(x + 59, 40, 57, 70, 0, 0, PI); g.fill(); g.strokeStyle = 'rgba(70,4,12,.45)'; g.lineWidth = 3; for (let k = 1; k < 4; k++) { g.beginPath(); g.ellipse(x + 59, 30, 57 - k * 3, 70 - k * 18, 0, 0, PI); g.stroke(); } } }, { sombra: 14 });

      /* moldura: templo com colunas de treliça */
      f.moldura = recorta(W + 60, H + 60, (g) => {
        g.translate(30, 30); const vao = () => { g.beginPath(); g.moveTo(112, 800); g.lineTo(112, 236); g.bezierCurveTo(112, 190, 150, 196, 160, 168); g.lineTo(1040, 168); g.bezierCurveTo(1050, 196, 1088, 190, 1088, 236); g.lineTo(1088, 800); g.closePath(); };
        const d = g.createLinearGradient(0, 0, W, 0); d.addColorStop(0, '#7f0d18'); d.addColorStop(0.06, '#c91c25'); d.addColorStop(0.5, '#b3131d'); d.addColorStop(0.94, '#c91c25'); d.addColorStop(1, '#7f0d18'); g.fillStyle = d; g.fillRect(14, 96, W - 28, H - 104);
        // colunas
        [14, 1096].forEach((x) => { g.fillStyle = '#5a0812'; g.fillRect(x + 12, 196, 66, 560); g.strokeStyle = COR.ouro; g.lineWidth = 3; g.strokeRect(x + 12, 196, 66, 560);
          g.save(); g.beginPath(); g.rect(x + 14, 198, 62, 556); g.clip(); g.lineWidth = 3; g.strokeStyle = COR.ouro; for (let y = 226; y < 780; y += 62) { g.save(); g.translate(x + 45, y); g.beginPath(); g.arc(0, 0, 22, 0, TAU); g.moveTo(-40, -31); g.lineTo(-15, -15); g.moveTo(40, -31); g.lineTo(15, -15); g.moveTo(-40, 31); g.lineTo(-15, 15); g.moveTo(40, 31); g.lineTo(15, 15); g.stroke(); g.fillStyle = COR.lacaClara; for (let i = 0; i < 5; i++) { g.save(); g.rotate(i / 5 * TAU); g.beginPath(); g.ellipse(0, -9, 5.5, 8, 0, 0, TAU); g.fill(); g.restore(); } g.fillStyle = COR.ouroClaro; g.beginPath(); g.arc(0, 0, 4.5, 0, TAU); g.fill(); g.restore(); } g.restore(); });
        // base com grega e nuvens
        g.fillStyle = '#6a0a14'; g.fillRect(0, 800, W, 92); g.fillStyle = COR.ouro; g.fillRect(0, 800, W, 6); g.fillRect(0, 886, W, 7); grega(g, 26, 822, W - 52, 46, COR.ouro);
        // testeira e telhado
        g.fillStyle = COR.jadeEscuro; g.fillRect(30, 118, W - 60, 40); g.strokeStyle = COR.ouro; g.lineWidth = 3; g.strokeRect(30, 118, W - 60, 40); for (let x = 72; x < W - 40; x += 66) { g.fillStyle = COR.ouro; g.save(); g.translate(x, 138); g.rotate(PI / 4); g.fillRect(-9, -9, 18, 18); g.fillStyle = COR.laca; g.fillRect(-5, -5, 10, 10); g.restore(); }
        telhado(g, W / 2, 96, W - 90, 82, 62, '#1b6a5e', 'rgba(255,232,170,.2)');
        g.globalCompositeOperation = 'destination-out'; vao(); g.fill(); g.globalCompositeOperation = 'source-over'; vao(); g.strokeStyle = COR.ouro; g.lineWidth = 7; g.stroke(); vao(); g.strokeStyle = COR.vinho; g.lineWidth = 2; g.stroke();
      }, { sombra: 26, dy: 12, alfa: 0.75 });
      f.letreiro = recorta(420, 112, (g) => { g.fillStyle = COR.ouro; g.beginPath(); g.roundRect(0, 0, 420, 112, 22); g.fill(); g.fillStyle = COR.escuro; g.beginPath(); g.roundRect(9, 9, 402, 94, 16); g.fill(); g.strokeStyle = COR.ouro; g.lineWidth = 2; g.beginPath(); g.roundRect(17, 17, 386, 78, 11); g.stroke(); texto(g, 'CAPS BET', 210, 60, 70, gradOuro(g, 28, 92), { contorno: '#5c0711' }); }, { sombra: 14 });

      const I = fotos;
      f.lanterna = recorta(100, 168, (g) => lanterna(g, 100, 168, '福'), { sombra: 12 }); f.lanterninha = recorta(64, 108, (g) => lanterna(g, 64, 108), { sombra: 9 });
      f.ameixa = recorta(300, 200, galho, { sombra: 11 });
      f.nuvens = [[290, '#fff1d2', '#d9503f'], [230, '#ffe2a6', '#c23a35'], [310, '#fff6e2', '#4b9aa0'], [180, '#f7d58f', '#2d6f84']].map(([w, c, v]) => recorta(w, w * 0.47, (g) => nuvemPapel(g, w, c, v), { sombra: 12, dy: 8, alfa: 0.45 }));
      f.garca = recorta(230, 100, (g) => { g.translate(26, 8); garca(g); }, { sombra: 8 }); f.asa = recorta(124, 104, asa, { sombra: 8 });
      f.junco = recorta(270, 224, junco, { sombra: 12 }); f.carpa = recorta(180, 104, (g) => { g.translate(8, 0); carpa(g); }, { sombra: 8 });
      f.pose = Object.fromEntries(Object.keys(POSES).map((n) => [n, adesivo(n)]));
      f.brilho = { c: (() => { const [c, g] = folha(160, 160), d = g.createRadialGradient(80, 80, 2, 80, 80, 80); d.addColorStop(0, 'rgba(255,190,90,1)'); d.addColorStop(1, 'rgba(255,140,50,0)'); g.fillStyle = d; g.fillRect(0, 0, 160, 160); return c; })(), w: 160, h: 160, m: 0 };
    }

    /* ---------- cena ---------- */
    const vareta = (x, y0, y1, l = 6) => { ctx.strokeStyle = 'rgba(10,2,4,.35)'; ctx.lineWidth = l; ctx.beginPath(); ctx.moveTo(x + 5, y0 + 5); ctx.lineTo(x + 5, y1); ctx.stroke(); ctx.strokeStyle = '#7b4a1d'; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke(); ctx.strokeStyle = 'rgba(255,214,140,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 1.5, y0); ctx.lineTo(x - 1.5, y1); ctx.stroke(); };
    function marionete(poses, i, k, x, y, sobe, t, fase, pulo, e = 1) {
      // troca de pose virando a figura, como um cartão
      const virada = lim(k), larg = abs(cos(virada * PI)), pose = poses[virada > 0.5 ? (i + 1) % poses.length : i % poses.length], salto = abs(sin(t * 2.6 + fase)) * 26 * pulo, yy = y + (1 - quica(sobe)) * 520 - salto;
      if (sobe <= 0) return; const r = sin(t * 1.3 + fase) * 0.05 + sin(t * 2.6 + fase) * 0.035 * pulo;
      vareta(x, yy - 40, 860, 8); poe(pose, x, yy, { ax: pose.px, ay: pose.py, r, sx: max(0.04, larg) * e, sy: e });
    }
    // volta fechada, medida em distância para o corpo não embolar nas pontas
    const RODA = (() => { const p = [[0, 0]]; let d = 0; for (let k = 1; k <= 400; k++) { const a = (k / 400) * TAU, b = ((k - 1) / 400) * TAU; d += Math.hypot((cos(a) - cos(b)) * 455, (sin(a) - sin(b)) * 172); p.push([d, a]); } return p; })();
    const rodaAng = (d) => { const T = RODA[400][0]; d = ((d % T) + T) % T; let a = 0, b = 400; while (b - a > 1) { const m = (a + b) >> 1; RODA[m][0] <= d ? (a = m) : (b = m); } return mix(RODA[a][1], RODA[b][1], (d - RODA[a][0]) / (RODA[b][0] - RODA[a][0])); };
    function dragaoRoda(t, frente) {
      if (t < 0) return; const N = 23, longe = mix(2.6, 1, passa(t, 0, 2.4)), d0 = -500 + t * 235;
      const q = (i) => rodaAng(d0 - i * 57), p = (i) => { const a = q(i); return [600 + cos(a) * 455 * longe, 392 + sin(a) * 172 * longe + cos(a) * 26]; };
      const ang = (i) => { const a = p(i + 0.35), b = p(i - 0.35); return Math.atan2(b[1] - a[1], b[0] - a[0]); }, naFrente = (i) => sin(q(i)) > 0;
      const peca = (f, i, e = 1, o = {}) => { if (naFrente(i) !== frente) return; const [x, y] = p(i), a = ang(i), v = 1 + 0.13 * sin(q(i)); ctx.save(); ctx.translate(x, y + sin(t * 5 - i * 0.55) * 6); ctx.rotate(a); if (cos(a) < 0) ctx.scale(1, -1); poe(f, 0, 0, { sx: e * v, ...o }); ctx.restore(); };
      peca(fig.cauda, N, 0.8, { ax: 0.92 }); for (let i = N - 1; i > 0; i--) peca(fig.corpo[i % 2], i, i > N - 7 ? mix(0.5, 1, (N - i) / 7) : 1, { ay: 0.56 });
      if (!naFrente(0) === frente) return; peca(fig.cabeca, 0, 1.25, { ax: 0.28, ay: 0.6 });
      const [x, y] = p(0), a = ang(0), esq = cos(a) < 0; ctx.save(); ctx.translate(x, y + sin(t * 5) * 7); ctx.rotate(a); if (esq) ctx.scale(1, -1); ctx.scale(1.13, 1.13); ctx.strokeStyle = COR.ouroClaro; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; [0, 1].forEach((k) => { ctx.beginPath(); ctx.moveTo(152, -18 + k * 8); ctx.bezierCurveTo(180, 16 + k * 14 + sin(t * 3 + k) * 12, 128, 60 + k * 10, 92 - k * 26, 62 + sin(t * 3.4 + k * 2) * 22); ctx.stroke(); }); ctx.restore();
    }
    function foguete(t, ini, x, y, tipo, tam) {
      const u = t - ini; if (u < 0 || u > 3.1) return;
      if (u < 0.65) { const k = u / 0.65, yy = mix(760, y, 1 - (1 - k) ** 2); ctx.strokeStyle = `rgba(255,226,150,${0.9 - k * 0.4})`; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x, yy + 60 * (1 - k * 0.6)); ctx.stroke(); return; }
      const v = u - 0.65, abre = quica(v / 0.55), some = 1 - passa(v, 1.7, 2.4), e = tam * abre * (0.55 + 0.45 * some);
      ctx.fillStyle = COR.ouroClaro; for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, d = 150 * tam * (1 - (1 - lim(v / 1.5)) ** 3); ctx.globalAlpha = some; ctx.beginPath(); ctx.arc(x + cos(a) * d, y + sin(a) * d + v * v * 9, 4 * tam, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
      poe(fig.fogos[tipo], x, y, { sx: e, r: v * 0.35 + tipo, a: some });
    }
    const chuva = (lista, n, t, vel, giro, a = 1) => { for (let i = 0; i < n; i++) { const s1 = sorte(i + 1), s2 = sorte(i + 77), s3 = sorte(i + 191), y = ((s1 * 900 + t * vel * (0.7 + s3 * 0.6)) % 860) - 20, x = 110 + s2 * 980 + sin(t * (0.6 + s3) + i) * 34; poe(lista[i % lista.length], x, y, { r: t * giro * (s1 - 0.5) + i, sx: cos(t * (1.4 + s2 * 2) + i) || 0.05, sy: 1, a }); } };

    let ceuC = null, ceuEm = -9;
    function ceuPronto(tt) {
      const w = Math.ceil(1000 * S), h = Math.ceil(660 * S); if (ceuC && ceuC.width === w && abs(tt - ceuEm) < 0.12) return ceuC;
      ceuC ??= document.createElement('canvas'); if (ceuC.width !== w || ceuC.height !== h) { ceuC.width = w; ceuC.height = h; } ceuEm = tt;
      const palco = ctx; ctx = ceuC.getContext('2d'); ctx.setTransform(S, 0, 0, S, -100 * S, -150 * S);
      ctx.fillStyle = COR.noite; ctx.fillRect(100, 150, 1000, 660);
      ctx.fillStyle = '#ffe9b0'; for (let i = 0; i < 34; i++) { ctx.globalAlpha = 0.35 + 0.5 * abs(sin(tt * 0.8 + i * 1.7)); const x = 110 + sorte(i + 5) * 980, y = 165 + sorte(i + 40) * 320, r = 1.4 + sorte(i + 9) * 2; ctx.beginPath(); ctx.moveTo(x, y - r * 2.4); ctx.quadraticCurveTo(x, y, x + r * 2.4, y); ctx.quadraticCurveTo(x, y, x, y + r * 2.4); ctx.quadraticCurveTo(x, y, x - r * 2.4, y); ctx.quadraticCurveTo(x, y, x, y - r * 2.4); ctx.fill(); } ctx.globalAlpha = 1;
      fig.aneis.forEach((f, i) => poe(f, 600, 400, { r: tt * 0.012 * (i % 2 ? -1 : 1) + i, sx: 1 + 0.012 * sin(tt * 0.5 + i) }));
      poe(fig.lua, 600, 392 + sin(tt * 0.4) * 5, { r: sin(tt * 0.12) * 0.05 });
      ctx = palco; return ceuC;
    }
    /* a cena que só aparece no 00:00:00 */
    function cenaVirada(tt, tf) {
      ctx.fillStyle = '#12061f'; ctx.fillRect(100, 150, 1000, 660);
      fig.aneisF.forEach((a, i) => { const k = quica((tf - 0.2 - (4 - i) * 0.12) / 1.1); poe(a, 600 + sin(tt * 0.3 + i) * (10 - i), 470 + cos(tt * 0.24 + i) * 6, { sx: max(0.05, k), r: tt * 0.012 * (i % 2 ? -1 : 1) }); });
      // raios de luz girando
      const ra = passa(tf, 0.4, 2); [[20, 0.05, 'rgba(255,205,96,.17)'], [14, -0.035, 'rgba(255,236,170,.12)']].forEach(([n, v, c]) => { ctx.save(); ctx.translate(600, 470); ctx.rotate(tt * v); ctx.fillStyle = c; ctx.beginPath(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, l = (TAU / n) * 0.24; ctx.moveTo(0, 0); ctx.lineTo(cos(a - l) * 820 * ra, sin(a - l) * 820 * ra); ctx.lineTo(cos(a + l) * 820 * ra, sin(a + l) * 820 * ra); } ctx.fill(); ctx.restore(); });
      for (let i = 0; i < 9; i++) { const c = 3.4, k = floor(tt / c + i / 9), n = k * 7 + i; if (tt - (k - i / 9) * c > tf - 0.6) continue; foguete(tt, (k - i / 9) * c, 170 + sorte(n) * 860, 225 + sorte(n + 3) * 190, n % 4, 0.75 + sorte(n + 8) * 0.6); }
      const sobe = (i0, n, e0, v) => { for (let i = i0; i < i0 + n; i++) { const e = e0 * (0.8 + sorte(i) * 0.45), u = (((tt * v * (0.7 + sorte(i + 9) * 0.6)) / 760 + sorte(i + 20)) % 1), x = 125 + sorte(i + 40) * 950 + sin(tt * 0.7 + i) * 18, y = 840 - u * 740, a = passa(tf, 1.2, 3) * passa(u, 0, 0.06); poe(fig.brilho, x, y + 12 * e, { sx: e, a: 0.5 * a }); poe(fig.balao, x, y, { sx: e, r: sin(tt * 0.9 + i) * 0.08, a }); } };
      sobe(0, 15, 0.5, 34);
      const td = tf - 2.4; dragaoRoda(td, false);
      // 2027 sobe por trás do palácio
      fig.numeros.forEach((n, i) => { const k = quica((tf - 0.9 - i * 0.2) / 0.85); if (tf > 0.9 + i * 0.2) poe(n, 600 + (i - 1.5) * 214, mix(760, 338, k) + sin(tt * 1.5 + i * 0.7) * 7, { r: sin(tt * 1.1 + i) * 0.022, sx: 1 + 0.018 * sin(tt * 3 + i) }); });
      poe(fig.palacio, 600, 800 + (1 - quica((tf - 0.45) / 1)) * 420, { ay: 1, sx: 0.9 });
      dragaoRoda(td, true);
      const nv = passa(tf, 0.5, 1.9); poe(fig.nuvensF[0], mix(-240, 196, nv) + sin(tt * 0.4) * 12, 655); poe(fig.nuvensF[1], mix(1440, 1010, nv) - sin(tt * 0.36) * 12, 668, { sx: -1, sy: 1 });
      poe(fig.ondasF[0], 600 + sin(tt * 0.55) * 60, 726 + sin(tt * 0.9) * 6, { ay: 0 });
      sobe(60, 5, 0.95, 62); // por trás dos personagens e da faixa
      // mensagem, abaixo do dragão
      const n = max(0, tf - 2.6) / 5, i = floor(n), g = n - i, abre = i ? passa(g, 0, 0.09) : passa(tf, 2.6, 3.2), fecha = passa(g, 0.91, 1), sy = abre * (1 - fecha); if (sy > 0.02) poe(fig.faixas[i % 3], 600, 668 + sin(tt * 1.1) * 4, { sx: 0.92, sy: sy * 0.92 });
      const p = fig.pose, cp = [p['cabra-gongo'], p['cabra-viva'], p['cabra-pulo'], p['cabra-lanterna']], tp = [p['tigre-tambor'], p['tigre-viva'], p['tigre-chute'], p['tigre-bombinha']], ps = 4.6, pc = floor(tt / ps), pt = floor((tt + 2.1) / ps), vc = lim((tt / ps - pc) * 6.5), vt = lim(((tt + 2.1) / ps - pt) * 6.5);
      marionete(cp, pc, vc, 262, 768, lim((tf - 1.5) / 0.9), tt, 0, 1.35, 0.94); marionete(tp, pt, vt, 938, 768, lim((tf - 1.75) / 0.9), tt, 1.3, 1.35, 0.94);
      poe(fig.ondasF[1], 600 - sin(tt * 0.6 + 0.8) * 70, 748 + sin(tt * 1.1 + 1) * 6, { ay: 0 }); poe(fig.ondasF[2], 600 + sin(tt * 0.7 + 1.9) * 80, 782 + sin(tt * 1.2 + 2) * 5, { ay: 0 });
      chuva([fig.moeda], 12, tt, 135, 3, passa(tf, 1, 2) * 0.95); chuva(fig.papeis, 80, tt, 120, 5, passa(tf, 0.8, 1.6));
      const lz = ctx.createRadialGradient(600, 430, 260, 600, 470, 680); lz.addColorStop(0, 'rgba(255,196,96,.08)'); lz.addColorStop(1, 'rgba(20,0,16,.55)'); ctx.fillStyle = lz; ctx.fillRect(100, 150, 1000, 660);
    }
    function cena(t, festa, tf) {
      const T = t % VOLTA, tt = t;
      ctx.save(); ctx.beginPath(); ctx.rect(104, 158, 992, 650); ctx.clip();
      if (festa) cenaVirada(tt, tf);
      else {
      ctx.drawImage(ceuPronto(tt), 100, 150, 1000, 660);
      const ceu = (i, x0, y, v) => poe(fig.nuvens[i], ((x0 + tt * v + 220) % 1640) - 220, y + sin(tt * 0.5 + i) * 7);
      ceu(3, 200, 250, 9); ceu(1, 900, 315, 7);
      const bal = sin(tt * 0.35);
      poe(fig.serra1, 600 + bal * 6, 740, { ay: 1 }); ceu(2, 520, 512, 13);
      poe(fig.serra2, 600 - bal * 9, 770, { ay: 1 }); poe(fig.pagodinho, 985 - bal * 9, 836, { ay: 1 }); poe(fig.pagode, 232 - bal * 11, 822, { ay: 1 });
      const voa = (x, y, e, f) => { const b = sin(tt * 4.2 + f), yy = y + sin(tt * 0.9 + f) * 16 - b * 4; poe(fig.asa, x + 4 * e, yy - 6 * e, { ax: 0.74, ay: 0.95, sx: e * 0.92, sy: e * (0.25 + 0.75 * b), a: 0.94 }); poe(fig.garca, x, yy, { sx: e, r: -0.06 }); poe(fig.asa, x - 8 * e, yy - 2 * e, { ax: 0.74, ay: 0.95, sx: e, sy: e * (0.3 + 0.8 * b) || 0.02 }); };
      { const g = (T - 4) * 74; voa(-60 + g, 330 - g * 0.05, 0.72, 0); voa(-190 + g, 372 - g * 0.05, 0.56, 1.1); voa(-250 + g, 300 - g * 0.05, 0.5, 2.3); }
      poe(fig.junco, 1330 - ((tt * 17) % 1560), 716 + sin(tt * 0.8) * 4, { ay: 1, sx: -0.82, sy: 0.82, r: sin(tt * 0.9) * 0.03 });
      // pipas
      [[12, 0, 300, 1], [15.5, 1, 390, 0.8], [18.5, 2, 268, 0.9]].forEach(([ini, i, y, e]) => { const u = (T - ini) / 19; if (u < 0 || u > 1) return; const x = mix(-90, 1290, u), yy = y + sin(tt * 1.1 + i * 2) * 38, a = sin(tt * 1.4 + i) * 0.22; ctx.strokeStyle = 'rgba(255,236,190,.55)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, yy); ctx.quadraticCurveTo(x - 60, yy + 190, x - 170, 780); ctx.stroke(); [-1, 1].forEach((k) => { ctx.strokeStyle = k > 0 ? COR.lacaClara : COR.ouro; ctx.lineWidth = 4 * e; ctx.beginPath(); ctx.moveTo(x + k * 12 * e, yy + 34 * e); ctx.bezierCurveTo(x + k * 12 - 26, yy + 74 * e, x + k * 16 + sin(tt * 4 + i + k) * 22, yy + 104 * e, x - 40 + k * 14 + sin(tt * 3.4 + i) * 20, yy + 146 * e); ctx.stroke(); }); poe(fig.pipas[i], x, yy, { sx: e, r: a }); });
      ceu(0, 1240, 505, 17);
      poe(fig.serra3, 600 + bal * 13, 800, { ay: 1 });
      // anoitece no rio, com lanternas de flor boiando
      const desce = janela(T, 40, 41.5, 60.5, 61.8), noite = janela(T, 39, 43, 59.5, 62.5);
      if (noite > 0) { ctx.fillStyle = `rgba(9,10,48,${0.5 * noite})`; ctx.fillRect(100, 150, 1000, 660); const lu = ctx.createRadialGradient(600, 400, 40, 600, 400, 330); lu.addColorStop(0, `rgba(255,226,150,${0.5 * noite})`); lu.addColorStop(0.55, `rgba(255,205,110,${0.3 * noite})`); lu.addColorStop(1, 'rgba(255,190,90,0)'); ctx.fillStyle = lu; ctx.fillRect(100, 150, 1000, 660); for (let i = 0; i < 34; i++) { ctx.fillStyle = `rgba(255,240,200,${noite * (0.35 + 0.5 * abs(sin(tt * 1.3 + i * 1.7)))})`; ctx.beginPath(); ctx.arc(120 + sorte(i) * 960, 215 + sorte(i + 50) * 210, 1.2 + sorte(i + 90) * 2, 0, TAU); ctx.fill(); } }
      if (desce > 0) poe(fig.aviso, 600, 300 + sin(tt * 1.1) * 4, { sx: max(0.02, desce), sy: 1 });
      // marionetes
      const sc = janela(T, 2.4, 3.8, 61.5, 62.8), st = janela(T, 25, 26.4, 61.7, 63), pul = 0.45;
      const p = fig.pose, cp = [p['cabra-aceno'], p['cabra-pulo'], p['cabra-lanterna'], p['cabra-aberta']], tp = [p['tigre-lingote'], p['tigre-chute'], p['tigre-aberto'], p['tigre-bombinha']], pc = floor(tt / 5), vc = lim((tt / 5 - pc) * 7), pt = floor((tt + 2.4) / 5.5), vt = lim(((tt + 2.4) / 5.5 - pt) * 7.7);
      poe(fig.ondas[0], 600 + sin(tt * 0.55) * 60, 690 + sin(tt * 0.9) * 6, { ay: 0 });
      const cx = 415 + sin(tt * 0.45) * 30;
      marionete(cp, pc, vc, cx, 748, sc, tt, 0, pul); marionete(tp, pt, vt, 790 + sin(tt * 0.5 + 2) * 24, 748, st, tt, 1.3, pul);
      if (T > 29 && T < 39) { const a = janela(T, 29, 30, 37.5, 39); for (let i = 0; i < 20; i++) { const u = ((T - 29) * 0.55 + sorte(i) * 1.7) % 1.7; if ((T - 29) * 0.55 < 0.1) break; poe(fig.moeda, 790 + (sorte(i + 30) - 0.5) * 520 * u, 560 - u * 420 + u * u * 430, { sx: cos(T * 5 + i) || 0.05, sy: 1, r: i, a }); } }
      [[0, 262], [2.9, 930], [5.3, 610]].forEach(([d, x], i) => { const u = ((tt + d) % 8.4) / 1.5; if (u < 1) poe(fig.carpa, x + (u - 0.5) * 210 * (i % 2 ? -1 : 1), 800 - sin(u * PI) * 190, { sx: i % 2 ? -0.72 : 0.72, sy: 0.72, r: (i % 2 ? -1 : 1) * (u - 0.5) * 2.1 }); });
      poe(fig.ondas[1], 600 - sin(tt * 0.6 + 0.8) * 70, 728 + sin(tt * 1.1 + 1) * 6, { ay: 0 });
      if (noite > 0) for (let i = 0; i < 7; i++) { const x = ((sorte(i) * 1100 + tt * (14 + i * 2)) % 1180) + 10, y = 742 + (i % 3) * 14 + sin(tt * 1.4 + i) * 6, d = ctx.createRadialGradient(x, y - 14, 3, x, y - 14, 74); d.addColorStop(0, `rgba(255,196,96,${0.55 * noite})`); d.addColorStop(1, 'rgba(255,150,60,0)'); ctx.fillStyle = d; ctx.fillRect(x - 80, y - 90, 160, 160); poe(fig.lotus, x, y, { sx: 0.95, r: sin(tt * 1.6 + i) * 0.07, a: noite }); }
      poe(fig.ondas[2], 600 + sin(tt * 0.7 + 1.9) * 80, 768 + sin(tt * 1.2 + 2) * 5, { ay: 0 });
      // galhos e lanternas da frente
      poe(fig.ameixa, 132, 196, { ax: 0, ay: 0.12, r: 0.1 + sin(tt * 0.7) * 0.02 }); poe(fig.ameixa, 1068, 196, { ax: 0, ay: 0.12, sx: -0.92, sy: 0.92, r: -0.1 - sin(tt * 0.7 + 1) * 0.02 });
      [[372, 92, 1, 0], [828, 92, 1, 1.4], [492, 40, 0, 2.2], [708, 40, 0, 3.4]].forEach(([x, l, g, f]) => { const r = sin(tt * 1.05 + f) * 0.075; ctx.save(); ctx.translate(x, 232 - desce * 260); ctx.rotate(r); ctx.strokeStyle = COR.ouro; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, -80); ctx.lineTo(0, l * 0.5); ctx.stroke(); const b = 0.2 + 0.05 * sin(tt * 5 + f * 3), h = g ? 95 : 64, d = ctx.createRadialGradient(0, l * 0.5 + h * 0.5, 4, 0, l * 0.5 + h * 0.5, h * 1.5); d.addColorStop(0, `rgba(255,190,90,${b * 1.6})`); d.addColorStop(1, 'rgba(255,150,60,0)'); ctx.fillStyle = d; ctx.fillRect(-160, -60, 320, 360); poe(g ? fig.lanterna : fig.lanterninha, 0, l * 0.5, { ay: 0 }); ctx.restore(); });
      chuva([fig.petala], 16, tt, 34, 1.2, 0.95);
      // luz de lanterna sobre a cena e sombra nas beiradas
      const lz = ctx.createRadialGradient(600, 430, 220, 600, 470, 660); lz.addColorStop(0, 'rgba(255,196,96,.10)'); lz.addColorStop(0.6, 'rgba(60,0,20,.04)'); lz.addColorStop(1, 'rgba(12,0,10,.55)'); ctx.fillStyle = lz; ctx.fillRect(100, 150, 1000, 660);
      }
      // cortina
      const ts = segura == null ? 0 : (performance.now() - segura) / 1000, ab = festa ? passa(tf, 0.15, 1.3) : passa(T, 0.5, 3.1) * (1 - passa(T, 62.8, 65.4)) * (1 - passa(ts, 0, 1.4)), lar = mix(1, 0.085, ab), bal2 = sin(tt * 0.9) * 0.012;
      poe(fig.cortina, 100, 150, { ax: 0, ay: 0, sx: lar * 0.85 + bal2, sy: 0.875 }); poe(fig.cortina, 1100, 150, { ax: 1, ay: 0, sx: lar * 0.85 + bal2, sy: 0.875 });
      // suspense: escurece, a luz pulsa a cada segundo e vaza cada vez mais pela fresta da cortina
      if (ts > 0 && !festa) { const k = passa(ts, 0.6, 2), pulso = 1 - (ts % 1), l = (6 + ts * 5) * (0.8 + pulso * 0.4); ctx.fillStyle = `rgba(14,0,8,${0.5 * k})`; ctx.fillRect(100, 150, 1000, 660); const h = ctx.createRadialGradient(600, 470, 20, 600, 470, 400 + pulso * 60); h.addColorStop(0, `rgba(255,190,90,${(0.24 + 0.2 * pulso) * k})`); h.addColorStop(1, 'rgba(255,150,60,0)'); ctx.fillStyle = h; ctx.fillRect(100, 150, 1000, 660); const d = ctx.createLinearGradient(600 - l, 0, 600 + l, 0); d.addColorStop(0, 'rgba(255,200,90,0)'); d.addColorStop(0.5, `rgba(255,246,205,${0.95 * k})`); d.addColorStop(1, 'rgba(255,200,90,0)'); ctx.fillStyle = d; ctx.fillRect(600 - l, 150, l * 2, 660); }
      if (festa && tf < 1.6) { const k = 1 - passa(tf, 0.25, 1.6), d = ctx.createRadialGradient(600, 460, 10, 600, 460, 700); d.addColorStop(0, `rgba(255,252,230,${k})`); d.addColorStop(0.5, `rgba(255,206,100,${0.8 * k})`); d.addColorStop(1, `rgba(255,120,40,${0.35 * k})`); ctx.fillStyle = d; ctx.fillRect(100, 150, 1000, 660); }
      poe(fig.sanefa, 600, 150, { ay: 0, sx: 0.96, sy: 0.74 });
      ctx.restore();
      poe(fig.moldura, 600, 450); poe(fig.letreiro, 600, 84 + sin(tt * 0.8) * 1.5, { r: sin(tt * 0.8) * 0.006 });
    }

    /* ---------- peças em volta do palco (ranking, fortunas e contagem) ---------- */
    const U = 320; // largura da peça em unidades; no CSS, 1 unidade = 100cqw / 320
    function pavilhao(g, h) { // casinha do ranking: telhado, colunas, papel e base iguais aos do palco
      const d = g.createLinearGradient(0, 0, U, 0); d.addColorStop(0, '#7f0d18'); d.addColorStop(0.08, '#c91c25'); d.addColorStop(0.5, '#b3131d'); d.addColorStop(0.92, '#c91c25'); d.addColorStop(1, '#7f0d18'); g.fillStyle = d; g.fillRect(12, 72, U - 24, h - 82);
      g.fillStyle = COR.jadeEscuro; g.fillRect(18, 80, U - 36, 17); g.strokeStyle = COR.ouro; g.lineWidth = 1.5; g.strokeRect(18, 80, U - 36, 17); for (let x = 34; x < U - 20; x += 28) { g.save(); g.translate(x, 88.5); g.rotate(PI / 4); g.fillStyle = COR.ouro; g.fillRect(-4, -4, 8, 8); g.fillStyle = COR.laca; g.fillRect(-2, -2, 4, 4); g.restore(); }
      telhado(g, U / 2, 69, U - 32, 60, 15, '#1b6a5e', 'rgba(255,232,170,.2)');
      const vao = () => { const a = 24, b = U - 24, y0 = 105, y1 = h - 36; g.beginPath(); g.moveTo(a, y1); g.lineTo(a, y0 + 22); g.bezierCurveTo(a, y0 + 8, a + 13, y0 + 10, a + 15, y0); g.lineTo(b - 15, y0); g.bezierCurveTo(b - 13, y0 + 10, b, y0 + 8, b, y0 + 22); g.lineTo(b, y1); g.closePath(); };
      vao(); const p = g.createLinearGradient(0, 105, 0, h - 36); p.addColorStop(0, '#fbe6bd'); p.addColorStop(0.2, '#fff3d9'); p.addColorStop(1, '#f6dcae'); g.fillStyle = p; g.fill();
      g.save(); vao(); g.clip(); g.shadowColor = 'rgba(60,8,4,.7)'; g.shadowBlur = 12 * S; g.shadowOffsetY = 4 * S; g.strokeStyle = COR.ouro; g.lineWidth = 5; vao(); g.stroke(); g.restore(); // o papel fica no fundo da moldura
      g.strokeStyle = COR.ouro; g.lineWidth = 3; vao(); g.stroke();
      g.fillStyle = '#6a0a14'; g.fillRect(2, h - 30, U - 4, 30); g.fillStyle = COR.ouro; g.fillRect(2, h - 30, U - 4, 2.5); g.fillRect(2, h - 2.5, U - 4, 2.5); grega(g, 10, h - 23, U - 20, 16, COR.ouro);
      const placa = (r, c, m) => { g.fillStyle = c; g.beginPath(); g.roundRect(62 + m, 30 + m, 196 - m * 2, 50 - m * 2, r); g.fill(); }; g.save(); g.shadowColor = 'rgba(8,0,6,.6)'; g.shadowBlur = 7 * S; g.shadowOffsetY = 3 * S; placa(10, COR.ouro, 0); g.restore(); placa(7, COR.escuro, 4); g.strokeStyle = COR.ouro; g.lineWidth = 1; g.beginPath(); g.roundRect(69.5, 37.5, 181, 35, 5); g.stroke();
    }
    function placaPendurada(g, h) { // placa da contagem, pendurada na base do palco por dois cordões
      [46, U - 46].forEach((x) => { g.strokeStyle = COR.ouro; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 22); g.stroke(); g.fillStyle = COR.laca; g.beginPath(); g.arc(x, 12, 5, 0, TAU); g.fill(); g.strokeStyle = COR.ouroClaro; g.lineWidth = 1.2; g.stroke(); });
      g.fillStyle = COR.ouro; g.beginPath(); g.roundRect(14, 20, U - 28, h - 22, 15); g.fill(); const d = g.createLinearGradient(0, 24, 0, h); d.addColorStop(0, '#c91c25'); d.addColorStop(1, '#8a0e1a'); g.fillStyle = d; g.beginPath(); g.roundRect(20, 26, U - 40, h - 34, 11); g.fill(); g.strokeStyle = COR.ouro; g.lineWidth = 1.5; g.beginPath(); g.roundRect(25.5, 31.5, U - 51, h - 45, 8); g.stroke();
    }
    if (op.peca) {
      const caixa = tela.parentElement; const risca = () => { const r = caixa.getBoundingClientRect(); if (!vivo || r.width < 40) return; const dpr = min(devicePixelRatio || 1, 2), u = caixa.clientWidth / U, h = caixa.clientHeight / u; S = u * dpr; const f = recorta(U, h, (g) => (op.peca === 'placa' ? placaPendurada : pavilhao)(g, h), { sombra: 9, dy: 6, alfa: 0.7, borda: 1 }); tela.width = f.c.width; tela.height = f.c.height; ctx.drawImage(f.c, 0, 0); Object.assign(tela.style, { left: -f.m * u + 'px', top: -f.m * u + 'px', width: f.w * u + 'px', height: f.h * u + 'px' }); };
      const o = new ResizeObserver(risca); o.observe(caixa); return { sai() { vivo = false; o.disconnect(); } };
    }

    /* ---------- pátio do templo, atrás dos três prédios ---------- */
    if (op.patio) {
      const main = tela.parentElement; let noite = !op.festa;
      const risca = () => {
        const alvo = main.querySelector('.tv-caixa'); if (!vivo || !alvo) return; const M = main.getBoundingClientRect(), C = alvo.getBoundingClientRect(), dpr = min(devicePixelRatio || 1, 2), L = M.width, A = M.height, u = C.width / W, cx = C.left - M.left + C.width / 2, chao = C.top - M.top + C.width * 0.735, g = ctx;
        S = u * dpr; tela.width = Math.round(L * dpr); tela.height = Math.round(A * dpr); const l = L / 2 / u, topo = -chao / u, fim = (A - chao) / u; // em unidades: 0,0 = chão no meio
        g.setTransform(S, 0, 0, S, cx * dpr, chao * dpr);
        const ceu = g.createLinearGradient(0, topo, 0, 0); (noite ? [[0, '#0b1233'], [0.45, '#1b2a5a'], [0.8, '#4a3f6e'], [1, '#a4544d']] : [[0, '#3a0a2c'], [0.4, '#8a1838'], [0.75, '#d8502f'], [1, '#f3a64a']]).forEach(([k, c]) => ceu.addColorStop(k, c)); g.fillStyle = ceu; g.fillRect(-l, topo, l * 2, -topo + 4);
        // céu em anéis de papel, como no palco
        (noite ? [[1010, 26, '#16224d'], [860, 24, '#1d2f63'], [720, 22, '#294277']] : [[1010, 26, '#5d1034'], [860, 24, '#8f1c3a'], [720, 22, '#c23a30']]).forEach(([r, n, c]) => poe(recorta(r * 2.2, r * 2.2, (q) => { q.translate(r * 1.1, r * 1.1); nuvemRedonda(q, r, n); q.fillStyle = c; q.fill(); }, { sombra: 22, alfa: 0.45, corBorda: 'rgba(255,220,150,.35)' }), 0, -430));
        for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,238,196,${0.25 + sorte(i) * 0.6})`; g.beginPath(); g.arc((sorte(i + 7) * 2 - 1) * l, topo * (0.45 + sorte(i + 31) * 0.55), 1 + sorte(i + 3) * 1.8, 0, TAU); g.fill(); }
        // serras
        const mt = (w, h, cor, veio, n, f) => recorta(w, h, (q) => { const m = () => { q.beginPath(); q.moveTo(0, h); for (let i = 0; i <= n * 10; i++) { const k = i / (n * 10); q.lineTo(k * w, h * (0.52 - 0.36 * abs(sin(k * PI * n + f)) ** 1.6 - 0.1 * sin(k * 9 + f))); } q.lineTo(w, h); q.closePath(); }; m(); q.fillStyle = cor; q.fill(); m(); q.save(); q.clip(); q.strokeStyle = veio; q.lineWidth = 2.5; for (let j = 1; j < 9; j++) { q.save(); q.translate(0, j * 24); m(); q.stroke(); q.restore(); } q.restore(); }, { sombra: 14, dy: -3, alfa: 0.45 });
        const [m1, m2] = noite ? ['#2b4a74', '#1f3a5c'] : ['#a92f3a', '#7d1c34']; poe(mt(l * 2 + 80, 430, m1, 'rgba(160,205,215,.28)', 5, 0.6), 0, 20, { ay: 1 }); poe(mt(l * 2 + 80, 320, m2, 'rgba(240,190,90,.28)', 7, 1.9), 0, 20, { ay: 1 });
        // torres do templo atrás das casinhas
        const lado = max(700, (600 + l) / 2), tor = min(330, (l - 600) * 0.95), andar = min(150, (-topo - 40) / 6.6);
        const torre = recorta(tor + 60, andar * 6.6, (q) => pagode(q, tor / 2 + 30, andar * 6.55, 6, tor * 1.08, andar), { sombra: 16 });
        if (tor > 90) [-1, 1].forEach((k) => { poe(torre, k * lado, 6, { ay: 1 }); });
        if (tor > 90) { g.save(); g.globalCompositeOperation = 'source-atop'; const nev = g.createLinearGradient(0, topo, 0, 0); nev.addColorStop(0, noite ? 'rgba(18,28,70,.62)' : 'rgba(90,16,40,.5)'); nev.addColorStop(1, noite ? 'rgba(60,40,84,.42)' : 'rgba(190,70,40,.4)'); g.fillStyle = nev; g.fillRect(-l, topo, l * 2, -topo); g.restore(); }
        // nuvens
        const cn = noite ? [['#8fa3c4', '#2d4a7a'], ['#c9a9a0', '#7a3a4a']] : [['#ffe2a6', '#c4161f'], ['#f7c768', '#8f101c']], nv = cn.map(([c, v]) => recorta(300, 141, (q) => nuvemPapel(q, 300, c, v), { sombra: 12, alfa: 0.4 })); poe(nv[0], -l + 120, topo * 0.68, { sx: 0.95 }); poe(nv[1], l - 130, topo * 0.76, { sx: 0.8 }); poe(nv[0], l - 60, topo * 0.5, { sx: 0.7 }); poe(nv[1], -l + 60, topo * 0.45, { sx: 0.62 });
        if (!noite) { const b = recorta(64, 82, balao, { sombra: 6, dy: 3, borda: 1.2 }); for (let i = 0; i < 16; i++) { const k = i % 2 ? 1 : -1; poe(b, k * (610 + sorte(i + 5) * (l - 620)), topo * (0.35 + sorte(i + 60) * 0.6), { sx: 0.5 + sorte(i) * 0.45, r: sorte(i + 9) * 0.2 - 0.1 }); } }
        // muralha que liga os três prédios
        const mur = recorta(l * 2 + 60, 190, (q) => { q.fillStyle = '#7d1019'; q.fillRect(0, 44, l * 2 + 60, 146); for (let x = 20; x < l * 2 + 60; x += 92) { q.fillStyle = '#4b0911'; q.fillRect(x + 12, 72, 60, 82); q.fillStyle = noite ? '#e8a945' : '#ffd268'; q.fillRect(x + 16, 76, 52, 74); q.strokeStyle = '#5a0a12'; q.lineWidth = 3; for (let k = 1; k < 4; k++) { q.beginPath(); q.moveTo(x + 16 + k * 13, 76); q.lineTo(x + 16 + k * 13, 150); q.moveTo(x + 16, 76 + k * 18.5); q.lineTo(x + 68, 76 + k * 18.5); q.stroke(); } q.fillStyle = '#a3121b'; q.fillRect(x - 8, 44, 12, 146); } q.fillStyle = COR.jadeEscuro; q.fillRect(0, 8, l * 2 + 60, 38); q.strokeStyle = 'rgba(255,232,170,.22)'; q.lineWidth = 2; for (let x = 0; x < l * 2 + 60; x += 14) { q.beginPath(); q.moveTo(x, 8); q.lineTo(x, 44); q.stroke(); } q.fillStyle = COR.ouro; q.fillRect(0, 3, l * 2 + 60, 7); q.fillRect(0, 42, l * 2 + 60, 5); }, { sombra: 14 }); poe(mur, 0, 4, { ay: 1 });
        // terraço de pedra, escadaria e piso
        const pd = noite ? ['#6f5a6b', '#5a4759', '#463648', '#8d7682'] : ['#b9825c', '#99653f', '#7c4c30', '#dba877'];
        const piso = g.createLinearGradient(0, 0, 0, fim); piso.addColorStop(0, pd[1]); piso.addColorStop(1, pd[2]); g.fillStyle = piso; g.fillRect(-l, 0, l * 2, fim + 4); g.strokeStyle = 'rgba(20,6,20,.3)'; g.lineWidth = 2; for (let i = -16; i <= 16; i++) { g.beginPath(); g.moveTo(i * 95, 62); g.lineTo(i * 150, fim + 10); g.stroke(); } for (let y = 62, d = 22; y < fim; y += d, d *= 1.35) { g.beginPath(); g.moveTo(-l, y); g.lineTo(l, y); g.stroke(); }
        poe(recorta(l * 2 + 60, 62, (q) => { const w = l * 2 + 60; q.fillStyle = pd[3]; q.fillRect(0, 0, w, 14); q.fillStyle = pd[0]; q.fillRect(0, 14, w, 48); grega(q, 0, 24, w, 26, 'rgba(255,226,160,.42)'); q.fillStyle = pd[2]; q.fillRect(0, 56, w, 6); }, { sombra: 12 }), 0, 0, { ay: 0 });
        poe(recorta(620, 118, (q) => { for (let i = 0; i < 7; i++) { const x = 60 - i * 9; q.fillStyle = i % 2 ? pd[0] : pd[3]; q.fillRect(x, i * 17, 620 - x * 2, 17); q.fillStyle = 'rgba(20,6,20,.28)'; q.fillRect(x, i * 17 + 13, 620 - x * 2, 4); } q.fillStyle = COR.laca; caminho(q, [[230, 0], [390, 0], [420, 118], [200, 118]]); q.fill(); q.strokeStyle = COR.ouro; q.lineWidth = 4; q.beginPath(); q.moveTo(236, 0); q.lineTo(208, 118); q.moveTo(384, 0); q.lineTo(412, 118); q.stroke(); }, { sombra: 12 }), 0, 0, { ay: 0 });
        // lampiões de pedra acesos e pinheiros em vaso
        const lamp = recorta(80, 150, (q) => { q.fillStyle = pd[0]; q.fillRect(12, 136, 56, 14); q.fillRect(31, 84, 18, 54); q.fillRect(16, 74, 48, 12); q.fillStyle = '#ffd268'; q.fillRect(22, 40, 36, 34); q.strokeStyle = pd[2]; q.lineWidth = 5; q.strokeRect(22, 40, 36, 34); q.beginPath(); q.moveTo(40, 40); q.lineTo(40, 74); q.stroke(); telhado(q, 40, 38, 62, 24, 7, pd[1], 'rgba(255,232,170,.25)'); q.fillStyle = COR.ouro; q.beginPath(); q.arc(40, 9, 6, 0, TAU); q.fill(); }, { sombra: 10 });
        const pinho = recorta(190, 190, (q) => { q.fillStyle = '#a3121b'; caminho(q, [[55, 142], [135, 142], [122, 190], [68, 190]]); q.fill(); q.fillStyle = COR.ouro; q.fillRect(50, 138, 90, 8); q.strokeStyle = '#5b2f1c'; q.lineWidth = 12; q.beginPath(); q.moveTo(94, 140); q.bezierCurveTo(70, 110, 120, 90, 92, 40); q.stroke(); [[52, 92, 44], [140, 84, 42], [60, 48, 36], [122, 38, 42], [90, 20, 30]].forEach(([x, y, r], i) => { q.fillStyle = i % 2 ? '#1f6f5c' : '#2a8c78'; q.beginPath(); for (let k = 0; k < 5; k++) q.ellipse(x + (k - 2) * r * 0.42, y - (2 - abs(k - 2)) * r * 0.14, r * 0.36, r * 0.32, 0, 0, TAU); q.fill(); q.strokeStyle = 'rgba(255,232,170,.4)'; q.lineWidth = 2; for (let k = 0; k < 5; k++) { q.beginPath(); q.arc(x + (k - 2) * r * 0.42, y + 4 - (2 - abs(k - 2)) * r * 0.14, r * 0.2, PI, 0); q.stroke(); } }); }, { sombra: 11 });
        const br = (x, y, r, a) => { const d = g.createRadialGradient(x, y, 4, x, y, r); d.addColorStop(0, `rgba(255,196,96,${a})`); d.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); };
        [-1, 1].forEach((k) => { poe(lamp, k * 372, 168, { ay: 1, sx: 0.92 }); br(k * 372, 82, 130, 0.5); poe(pinho, k * 505, 178, { ay: 1, sx: k * 0.8, sy: 0.8 }); });
        const v = g.createRadialGradient(0, topo * 0.45, 500, 0, topo * 0.45, max(l * 1.25, 900)); v.addColorStop(0, 'rgba(10,2,14,0)'); v.addColorStop(1, 'rgba(10,2,14,.55)'); g.fillStyle = v; g.fillRect(-l, topo, l * 2, A / u + 4);
        Object.assign(tela.style, { width: L + 'px', height: A + 'px' });
      };
      let espera = 0; const jaja = () => { clearTimeout(espera); espera = setTimeout(risca, 60); }; const o = new ResizeObserver(jaja); o.observe(main); const cx0 = main.querySelector('.tv-caixa'); cx0 && o.observe(cx0); document.fonts?.ready.then(jaja);
      return { risca, festa(sim) { if (sim === !noite) return; noite = !sim; jaja(); }, sai() { vivo = false; o.disconnect(); clearTimeout(espera); } };
    }

    /* ---------- relógio ---------- */
    function mede() { const r = tela.getBoundingClientRect(), dpr = min(devicePixelRatio || 1, teto), w = max(280, min(2560, Math.round(r.width * dpr))), h = Math.round(perto ? (w * r.height) / r.width : (w * H) / W);
      if (abs(w - tela.width) < 3 && abs(h - tela.height) < 3 && fig.lua) return; tela.width = w; tela.height = h; if (perto) return;
      Q = w / W; const s = op.zoom && innerWidth > innerHeight * 1.15 ? max(Q, min(2560, innerWidth * dpr) / VISTA) : Q; // peças já no tamanho do zoom, para não borrar
      if (s === S && fig.lua) return; S = s; ceuC = null; prepara();
    }
    /* câmera: na virada, sai do lugar do palco na página e entra pela boca de cena até encher a tela */
    function camera() {
      if (!perto) return [Q, 0, 0]; const p = tela.parentElement.getBoundingClientRect(), VW = innerWidth, VH = innerHeight, px = tela.width / VW, a0 = p.width / W, a1 = VW / VISTA, alt = VH / a1;
      const u = lim((performance.now() - perto.em) / perto.dura), e = u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2, k = perto.volta ? 1 - e : e, a = a0 * (a1 / a0) ** k, m = (a - a0) / (a1 - a0 || 1);
      const s = perto.volta ? 0 : 1 + 0.006 * (1 - cos((performance.now() - perto.em) / 5200)) * k, z = s || 1; // respira de leve
      if (perto.volta && u >= 1) { solta(); return [Q, 0, 0]; }
      const x = mix(p.left, -((W - VISTA) / 2) * a1, m), y = mix(p.top, -(max(484 - alt / 2, 0)) * a1, m); return [a * z * px, (x - (VW / 2 - x) * (z - 1)) * px, (y - (VH / 2 - y) * (z - 1)) * px];
    }
    function solta() { perto = null; tela.classList.remove('cheio'); mede(); }
    function pinta(t, festa = emFesta, tf = festa ? t - festaEm : 0) { const [a, x, y] = camera(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, tela.width, tela.height); ctx.setTransform(a, 0, 0, a, x, y); cena(max(0, t), festa, max(0, tf)); }
    let ult = 0;
    function anda(agora) {
      if (!vivo) return; quadro = requestAnimationFrame(anda); if (agora - ult < 15) return; const dt = agora - ult; ult = agora; t0 ??= agora; const t = (agora - t0) / 1000;
      const v = floor(t / VOLTA); if (!emFesta && segura == null && v !== volta && t - v * VOLTA > 0.5) { volta = v; op.aoAbrir?.(v); } if (!emFesta && segura == null && v !== caiu && t - v * VOLTA > 40) { caiu = v; op.aoCair?.(v); }
      pinta(t);
    }
    const carrega = (n, src) => new Promise((ok) => { const i = new Image(); i.onload = () => { fotos[n] = i; ok(); }; i.onerror = () => { const c = document.createElement('canvas'); c.width = c.height = 2; Object.defineProperties(c, { naturalWidth: { value: 2 }, naturalHeight: { value: 2 } }); fotos[n] = c; ok(); }; i.src = `${base}/${src}`; });
    const obs = new ResizeObserver(() => fig.lua && vivo && (mede(), parado && pinta(52)));
    const pronto = Promise.all([...Object.keys(POSES).map((n) => carrega(n, `palco/${n}.webp`)), document.fonts?.load('70px "Changa One"', 'CAPS').catch(() => {}), document.fonts?.load('52px "Ma Shan Zheng"', '羊福恭喜发财羊年大吉新年快乐').catch(() => {})]).then(() => { if (!vivo) return; mede(); obs.observe(tela); if (op.parado) return; if (parado) pinta(52); else quadro = requestAnimationFrame(anda); });
    return {
      pronto, pinta,
      festa(sim) { if (sim === emFesta) return; emFesta = sim; festaEm = t0 == null ? 0 : (performance.now() - t0) / 1000; },
      /* suspense(true): a cortina fecha para a contagem final */
      suspense(sim) { if (sim === (segura != null)) return; segura = sim ? performance.now() : null; },
      /* perto(true): entra no palco; perto(false): volta para a página */
      perto(sim) { if (parado || !fig.lua || !!perto === sim && !perto?.volta || (!sim && !perto)) return; if (sim) { tela.classList.add('cheio'); perto = { em: performance.now(), dura: 2600 }; mede(); } else perto = { em: performance.now(), dura: 1500, volta: true }; pinta(t0 == null ? 0 : (performance.now() - t0) / 1000); },
      sai() { vivo = false; cancelAnimationFrame(quadro); obs.disconnect(); fig = {}; },
    };
  }
  window.CapsTeatro = { monta, VOLTA };
})();
