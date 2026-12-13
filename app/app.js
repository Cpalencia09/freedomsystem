/* =====================================================================
   FREEDOM SYSTEM · TRADING HUB — lógica de la app
   La cuenta, la asistencia y el rango usan Supabase. El diario completo se guarda en este dispositivo.
   ===================================================================== */
'use strict';

/* ---------------- Utilidades ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n, sign = true) => {
  const v = Number(n) || 0;
  const s = Math.abs(v).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (v < 0 ? '−$' : (sign && v > 0 ? '+$' : '$')) + s;
};
const pct = n => (isFinite(n) ? (n * 100).toFixed(1).replace('.', ',') + '%' : '—');
const num = (n, d = 2) => (isFinite(n) ? Number(n).toFixed(d).replace('.', ',') : '—');
const cls = n => (n > 0 ? 'pos' : n < 0 ? 'neg' : 'mut');
const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const nowHM = () => new Date().toTimeString().slice(0, 5);
const dayKey = ts => { const d = new Date(ts); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const DOW = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/* ---------------- Catálogo de emociones ---------------- */
const EMOTIONS = {
  calma:       { n: 'Calma',        e: '😌', c: '#00ff41', v: 1,  game: 'zen',     why: 'Mantén este estado: un rastrillado corto en el jardín lo ancla.' },
  confianza:   { n: 'Confianza',    e: '😎', c: '#3d8bff', v: 1,  game: 'breath',  why: 'Confianza sí, exceso no: 2 minutos de respiración antes de subir tamaño.' },
  enfoque:     { n: 'Enfoque',      e: '🎯', c: '#22d3ee', v: 1,  game: 'flow',    why: 'Estás en flujo. Si necesitas una pausa, que sea una que no lo rompa.' },
  euforia:     { n: 'Euforia',      e: '🤩', c: '#ffd23d', v: 0,  game: 'breath',  why: 'La euforia infla el tamaño de posición. Baja pulsaciones antes de la siguiente.' },
  ansiedad:    { n: 'Ansiedad',     e: '😰', c: '#b06bff', v: -1, game: 'breath',  why: 'La respiración resonante (≈6 por minuto) es la vía más directa para bajar la activación.' },
  miedo:       { n: 'Miedo',        e: '😨', c: '#8b5cf6', v: -1, game: 'gems',    why: 'Un reto suave y sin reloj saca la mente del bucle de «¿y si…?».' },
  frustracion: { n: 'Frustración',  e: '😤', c: '#ff8a3d', v: -1, game: 'bubbles', why: 'Descarga física primero: revienta burbujas, luego vuelve a mirar el gráfico.' },
  ira:         { n: 'Revancha',     e: '😡', c: '#ff2442', v: -1, game: 'bubbles', why: 'Quieres recuperar ya. Cierra la plataforma y descarga la tensión antes de nada.' },
  fomo:        { n: 'FOMO',         e: '🏃', c: '#ff4fd8', v: -1, game: 'zen',     why: 'El mercado no se acaba. El jardín zen te obliga a ir despacio.' },
  aburrimiento:{ n: 'Aburrimiento', e: '🥱', c: '#8aa08a', v: 0,  game: 'flow',    why: 'El aburrimiento fabrica operaciones malas. Dale a la mente un reto en vez de al gráfico.' },
  cansancio:   { n: 'Cansancio',    e: '😴', c: '#5b7cff', v: -1, game: 'breath',  why: 'Con cansancio, la mejor operación suele ser ninguna. Respira y valora parar.' },
  duda:        { n: 'Duda',         e: '🤔', c: '#a3a3ff', v: 0,  game: 'gems',    why: 'Despeja con algo de lógica sencilla y vuelve a tu checklist.' },
  estres:      { n: 'Estrés',       c: '#aaf5d3', v: -1, game: 'tones', why: 'Ordena seis tonos a tu ritmo durante una pausa sin reloj.' },
  dispersion:  { n: 'Falta de enfoque', c: '#aaf5d3', v: 0, game: 'circuit', why: 'Concéntrate en una sola tarea: cerrar un recorrido.' },
};
const featuredMoods = ['ansiedad', 'estres', 'frustracion', 'ira', 'dispersion', 'euforia'];
const signals = {
  ansiedad:'<path d="M15 22v-4l2-2a7 7 0 1 0-12-6l-2 4 3 1v4h4v3"/><path d="M9 8c0-3 5-3 5 0 3-1 4 3 1 4-1 3-5 2-5 0-3 0-3-3-1-4z"/>',
  estres:'<path d="M14 2 4 14h7l-1 8 10-12h-7l1-8Z"/>',
  frustracion:'<circle cx="12" cy="12" r="9"/><path d="m7 8 3 2m7-2-3 2m-6 6q4-5 8 0"/>',
  ira:'<path d="M4 10a8 8 0 0 1 14-4l2 3m0-5v5h-5M20 14a8 8 0 0 1-14 4l-2-3m0 5v-5h5"/>',
  dispersion:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
  euforia:'<path d="m12 7 1.5 3.2 3.5.4-2.6 2.4.7 3.5-3.1-1.7-3.1 1.7.7-3.5L7 10.6l3.5-.4ZM12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
};
function moodSignal(id) {
  const fallback = ['enfoque','duda'].includes(id) ? 'dispersion' : ['miedo','fomo'].includes(id) ? 'ansiedad' : null;
  const shape = (Object.hasOwn(signals, id) ? signals[id] : signals[fallback]) || '<path d="M2 12h4l3-5 4 10 3-5h6"/>';
  return `<svg class="mood-signal" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shape}</svg>`;
}
const moodLabel = id => id === 'ira' ? 'Impulso de recuperar' : EMOTIONS[id]?.n || 'Sin indicar';
const TRIGGERS = ['Pérdida reciente', 'Racha ganadora', 'Noticias / volatilidad', 'Fuera del plan', 'Poco sueño', 'Presión económica', 'Redes sociales', 'Distracciones'];
const DEFAULT_SETUPS = ['Ruptura', 'Pullback', 'Reversión', 'Rango', 'Tendencia', 'Noticias'];

/* ---------------- Almacenamiento ---------------- */
const KEY = 'fs-hub-v1';
let accountUser = null, appReady = false, stopBoot = null;
function readLocalData(key) {
  try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
}
const store = (() => {
  let key, data;
  return {
    use(user) {
      key = user ? KEY + ':' + user.id : null;
      data = key ? readLocalData(key) : {};
      data.trades ||= []; data.emotions ||= []; data.zen ||= [];
      data.settings ||= { sound: true, name: '' };
    },
    get d() { return data; },
    save() { if (key) try { localStorage.setItem(key, JSON.stringify(data)); } catch { toast('No se pudo guardar en este navegador'); } },
  };
})();
const trades = () => [...store.d.trades].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

/* ---------------- Sonido (Web Audio, sin archivos) ---------------- */
const Sound = (() => {
  let ctx, ambience, resuming;
  const ac = () => (ctx ||= new (window.AudioContext || window.webkitAudioContext)());
  const on = () => store.d.settings.sound;
  function resumeMenu(create = false) {
    if (!on() || (!create && !ctx) || resuming) return;
    try {
      const context = ac();
      if (context.state === 'running') return;
      resuming = context.resume().then(syncMenuSound).catch(() => {}).finally(() => { resuming = null; });
    } catch { /* El menú sigue disponible cuando el navegador no admite audio. */ }
  }
  function tone(freq, t0, dur, { type = 'sine', vol = .15, attack = .02 } = {}) {
    const c = ac(), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, c.currentTime + t0);
    g.gain.linearRampToValueAtTime(vol, c.currentTime + t0 + attack);
    g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + t0 + dur);
    o.connect(g).connect(c.destination); o.start(c.currentTime + t0); o.stop(c.currentTime + t0 + dur + .05);
  }
  return {
    resumeMenu,
    menu(play, immediate = false) {
      if (!play) { ambience?.stop(immediate); return; }
      if (ctx?.state !== 'running') return;
      ambience ||= createMenuAmbience(ctx);
      ambience.play();
    },
    pop() { if (!on()) return; const c = ac(); c.resume();
      const len = .06, buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4);
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 900; g.gain.value = .5;
      s.buffer = buf; s.connect(f).connect(g).connect(c.destination); s.start();
    },
    tick(f = 660) { if (on()) { ac().resume(); tone(f, 0, .12, { vol: .05, type: 'triangle' }); } },
    chime(f = 523.25) { if (on()) { ac().resume(); tone(f, 0, 1.4, { vol: .06 }); tone(f * 1.5, .08, 1.2, { vol: .03 }); } },
    swell(up, dur) { if (!on()) return; const c = ac(); c.resume();
      const o = c.createOscillator(), g = c.createGain(), base = up ? 196 : 261.6;
      o.frequency.setValueAtTime(base, c.currentTime); o.frequency.linearRampToValueAtTime(up ? 261.6 : 196, c.currentTime + dur);
      g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(.035, c.currentTime + dur * .4); g.gain.linearRampToValueAtTime(0, c.currentTime + dur);
      o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + dur + .1);
    },
    get on() { return on(); },
  };
})();
window.Sound = Sound;

/* ---------------- Toast / modal ---------------- */
let toastT, modalClosed;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }
function openModal(html, onMount, onClose) {
  modalClosed = onClose;
  $('#modal-body').innerHTML = html; $('#modal').hidden = false;
  syncMenuSound();
  onMount?.($('#modal-body'));
  setTimeout(() => $('#modal-body').querySelector('input,select,button')?.focus(), 50);
}
function closeModal() {
  const onClose = modalClosed;
  modalClosed = null;
  $('#modal').hidden = true;
  $('#modal-body').innerHTML = '';
  onClose?.();
  syncMenuSound();
}
document.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });
window.toast = toast;

const installGuideKey = 'fs-hub-install-guide-seen';
let installGuideSeen = false;

function phonePlatform() {
  if (/iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(navigator.userAgent) || navigator.userAgentData?.platform === 'Android') return 'android';
  return null;
}

function showInstallGuide({ firstVisit = false } = {}) {
  const platform = phonePlatform();
  if (firstVisit) {
    const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    if (!platform || installed || installGuideSeen) return false;
    try { if (localStorage.getItem(installGuideKey)) return false; } catch {}
    installGuideSeen = true;
    try { localStorage.setItem(installGuideKey, '1'); } catch {}
  }

  const opener = document.activeElement;
  const owner = accountUser;
  $('#app').inert = true;
  openModal(`<section class="install-guide">
    <header><img src="freedom-system-192.png" width="52" height="52" alt="">
      <div><p class="eyebrow">Freedom System</p><h2 class="h1" id="modal-title">Instala la app en tu teléfono</h2></div>
    </header>
    <div class="install-platforms" role="group" aria-label="Tipo de teléfono">
      <button type="button" class="chip" data-platform="ios" aria-pressed="false">iPhone</button>
      <button type="button" class="chip" data-platform="android" aria-pressed="false">Android</button>
    </div>
    <ol class="install-steps" aria-live="polite"></ol>
    <div><button class="btn" type="button" data-close>Entendido</button></div>
  </section>`, root => {
    const steps = {
      ios: [
        'Abre <strong>Freedom System</strong> en <strong>Safari</strong>.',
        'Pulsa <strong>Compartir</strong>. Si no ves el botón, abre el menú de la página y selecciona <strong>Compartir</strong>.',
        'Elige <strong>Añadir a pantalla de inicio</strong>. Si aparece <strong>Abrir como app web</strong>, actívalo y pulsa <strong>Añadir</strong>.',
      ],
      android: [
        'Abre <strong>Freedom System</strong> en <strong>Chrome</strong>.',
        'Pulsa los <strong>tres puntos</strong> junto a la barra de direcciones.',
        'Elige <strong>Instalar aplicación</strong> o <strong>Añadir a pantalla de inicio</strong> y confirma con <strong>Instalar</strong>.',
      ],
    };
    const buttons = $$('[data-platform]', root);
    const select = key => {
      for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.platform === key));
      $('.install-steps', root).innerHTML = steps[key].map(step => `<li>${step}</li>`).join('');
    };
    buttons.forEach(button => button.addEventListener('click', () => select(button.dataset.platform)));
    select(platform || 'ios');
  }, () => {
    if (!appReady || owner !== accountUser) return;
    $('#app').inert = false;
    opener?.focus({ preventScroll: true });
    if (firstVisit && current === 'zen') rerender();
    setTimeout(() => { if (owner === accountUser) checkPresence(); }, 80);
  });
  return true;
}

function boot() {
  const overlay = $('#boot');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let started = false;
  overlay.hidden = false;
  overlay.classList.remove('leave', 'portal-opening');
  document.body.classList.add('booting');

  function stop() {
    controller.abort();
    overlay.hidden = true;
    document.body.classList.remove('booting', 'boot-revealing');
  }

  function leave() {
    controller.abort();
    overlay.classList.add('leave');
    document.body.classList.remove('booting', 'boot-revealing');
    $('#app').inert = false;
    appReady = true;
    syncRank();
    if (!reduce && !overlay.classList.contains('portal-opening')) $('#app').classList.add('enter');
    if (overlay.contains(document.activeElement)) $('#view').focus({ preventScroll: true });
    setTimeout(() => { if (overlay.classList.contains('leave')) overlay.hidden = true; }, reduce ? 0 : 420);
    const guided = showInstallGuide({ firstVisit: true });
    rerender();
    if (!guided) checkPresence();
  }

  function enter() {
    if (started) return;
    started = true;
    Sound.resumeMenu(true);
    if (reduce) { leave(); return; }
    overlay.classList.add('portal-opening');
    document.body.classList.add('boot-revealing');
    overlay.addEventListener('animationend', event => {
      if (event.target === overlay && event.animationName === 'fs-open-iris') leave();
    }, options);
    setTimeout(() => { if (!controller.signal.aborted) leave(); }, 4250);
  }

  $('#app').inert = true;
  $('#boot-press').addEventListener('click', () => enter(), options);
  window.addEventListener('keydown', event => {
    if (event.target.closest?.('button')) return;
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); enter(); }
  }, options);
  return stop;
}

/* =====================================================================
   ESTADÍSTICAS
   ===================================================================== */
function stats(list) {
  const n = list.length, wins = list.filter(t => t.pnl > 0), losses = list.filter(t => t.pnl < 0);
  const gw = wins.reduce((s, t) => s + t.pnl, 0), gl = -losses.reduce((s, t) => s + t.pnl, 0);
  const net = gw - gl;
  let eq = 0, peak = 0, maxDD = 0, curve = [], dd = [];
  let streak = 0, bestStreak = 0, worstStreak = 0, cur = 0;
  for (const t of list) {
    eq += t.pnl; peak = Math.max(peak, eq); maxDD = Math.max(maxDD, peak - eq);
    curve.push(eq); dd.push(eq - peak);
    if (t.pnl > 0) cur = cur > 0 ? cur + 1 : 1; else if (t.pnl < 0) cur = cur < 0 ? cur - 1 : -1;
    bestStreak = Math.max(bestStreak, cur); worstStreak = Math.min(worstStreak, cur);
  }
  streak = cur;
  const avgW = wins.length ? gw / wins.length : 0, avgL = losses.length ? gl / losses.length : 0;
  const rs = list.filter(t => isFinite(t.r) && t.r !== null);
  const planned = list.filter(t => t.plan);
  return {
    n, wins: wins.length, losses: losses.length, net, gw, gl,
    wr: n ? wins.length / n : NaN, pf: gl ? gw / gl : (gw ? Infinity : NaN),
    exp: n ? net / n : NaN, avgW, avgL, payoff: avgL ? avgW / avgL : NaN,
    maxDD, curve, dd, streak, bestStreak, worstStreak,
    best: n ? Math.max(...list.map(t => t.pnl)) : 0, worst: n ? Math.min(...list.map(t => t.pnl)) : 0,
    avgR: rs.length ? rs.reduce((s, t) => s + t.r, 0) / rs.length : NaN,
    plan: n ? planned.length / n : NaN,
  };
}
function groupBy(list, fn) {
  const m = new Map();
  for (const t of list) { const k = fn(t); if (k == null || k === '') continue; if (!m.has(k)) m.set(k, []); m.get(k).push(t); }
  return [...m.entries()].map(([k, arr]) => ({ k, arr, net: arr.reduce((s, t) => s + t.pnl, 0), wr: arr.filter(t => t.pnl > 0).length / arr.length, n: arr.length }));
}

/* =====================================================================
   GRÁFICOS SVG (hechos a mano, sin librerías)
   ===================================================================== */
function lineChart(vals, { w = 760, h = 240, color = '#00ff41', area = true, labels = [], zero = true, id = 'lc' + uid() } = {}) {
  if (vals.length < 2) return `<div class="empty"><b>Sin datos aún</b>Registra al menos dos operaciones.</div>`;
  const pad = { l: 56, r: 12, t: 14, b: 24 };
  const min = Math.min(0, ...vals), max = Math.max(0, ...vals), span = max - min || 1;
  const X = i => pad.l + (i / (vals.length - 1)) * (w - pad.l - pad.r);
  const Y = v => pad.t + (1 - (v - min) / span) * (h - pad.t - pad.b);
  const pts = vals.map((v, i) => [X(i), Y(v)]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const ticks = 4, grid = Array.from({ length: ticks + 1 }, (_, i) => min + (span * i) / ticks);
  const last = pts[pts.length - 1];
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Curva de capital">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>
    <filter id="${id}g"><feGaussianBlur stdDeviation="3"/></filter></defs>
    ${grid.map(v => `<line x1="${pad.l}" x2="${w - pad.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(0,255,65,.07)"/><text x="${pad.l - 8}" y="${Y(v) + 3}" text-anchor="end">${Math.round(v).toLocaleString('de-DE')}</text>`).join('')}
    ${zero ? `<line x1="${pad.l}" x2="${w - pad.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="rgba(232,255,232,.25)" stroke-dasharray="3 4"/>` : ''}
    ${area ? `<path d="${d}L${last[0]},${Y(min)}L${pad.l},${Y(min)}Z" fill="url(#${id})" style="animation:fadeIn 1.4s ease .5s both"/>` : ''}
    <path d="${d}" fill="none" stroke="${color}" stroke-width="5" opacity=".35" filter="url(#${id}g)" class="draw" style="--len:${len}"/>
    <path d="${d}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round" class="draw" style="--len:${len}"/>
    <circle cx="${last[0]}" cy="${last[1]}" r="5" fill="${color}" style="animation:fadeIn .4s ease 1.7s both"><animate attributeName="r" values="4;7;4" dur="2s" repeatCount="indefinite"/></circle>
    ${labels.length ? `<text x="${pad.l}" y="${h - 4}">${esc(labels[0])}</text><text x="${w - pad.r}" y="${h - 4}" text-anchor="end">${esc(labels[1])}</text>` : ''}
  </svg>`;
}
function sparkline(vals, color = '#00ff41') {
  if (vals.length < 2) return '';
  const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
  const d = vals.map((v, i) => (i ? 'L' : 'M') + (i / (vals.length - 1) * 100).toFixed(1) + ',' + (38 - (v - min) / span * 34).toFixed(1)).join('');
  return `<svg class="spark" viewBox="0 0 100 40" preserveAspectRatio="none"><path d="${d}L100,40L0,40Z" fill="${color}" opacity=".12"/><path d="${d}" fill="none" stroke="${color}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
}
function barChart(items, { w = 520, h = 210 } = {}) {
  if (!items.length) return `<div class="empty">Sin datos</div>`;
  const pad = { l: 46, r: 8, t: 12, b: 26 };
  const max = Math.max(1, ...items.map(i => Math.abs(i.v)));
  const hasNeg = items.some(i => i.v < 0), hasPos = items.some(i => i.v > 0);
  const zeroY = hasNeg && hasPos ? pad.t + (h - pad.t - pad.b) / 2 : hasNeg ? pad.t : h - pad.b;
  const scale = hasNeg && hasPos ? (h - pad.t - pad.b) / 2 / max : (h - pad.t - pad.b) / max;
  const bw = (w - pad.l - pad.r) / items.length;
  return `<svg class="chart" viewBox="0 0 ${w} ${h}">
    <line x1="${pad.l}" x2="${w - pad.r}" y1="${zeroY}" y2="${zeroY}" stroke="rgba(232,255,232,.2)"/>
    <text x="${pad.l - 6}" y="${pad.t + 8}" text-anchor="end">${hasPos ? Math.round(max).toLocaleString('de-DE') : 0}</text>
    ${items.map((it, i) => {
      const bh = Math.abs(it.v) * scale, x = pad.l + i * bw + bw * .18, y = it.v >= 0 ? zeroY - bh : zeroY;
      const c = it.v >= 0 ? '#00ff41' : '#ff2442';
      return `<rect class="bar ${it.v < 0 ? 'dn' : ''}" style="--i:${i}" x="${x}" y="${y}" width="${bw * .64}" height="${Math.max(bh, 1)}" rx="4" fill="${c}" opacity=".85"><title>${esc(it.k)}: ${money(it.v)}</title></rect>
      <text x="${x + bw * .32}" y="${h - 8}" text-anchor="middle">${esc(it.k)}</text>`;
    }).join('')}
  </svg>`;
}
function hbars(groups, { fmt = g => money(g.net), color = g => (g.net >= 0 ? 'var(--g)' : 'var(--r)'), label = g => esc(g.k) } = {}) {
  if (!groups.length) return `<p class="mut">Sin datos todavía.</p>`;
  const max = Math.max(...groups.map(g => Math.abs(g.net))) || 1;
  return `<div class="hbars">${groups.map((g, i) => `<div class="hbar"><span>${label(g)}</span>
    <div class="track"><div class="fill" style="width:${Math.abs(g.net) / max * 100}%;background:${color(g)};animation-delay:${i * 60}ms;transform-origin:left"></div></div>
    <span class="num ${cls(g.net)}">${fmt(g)}</span></div>`).join('')}</div>`;
}
function ringChart(v, label, color = '#00ff41') {
  const r = 64, C = 2 * Math.PI * r, val = isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
  return `<div class="ring"><svg viewBox="0 0 150 150"><circle cx="75" cy="75" r="${r}" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="11"/>
    <circle class="p" cx="75" cy="75" r="${r}" fill="none" stroke="${color}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - val)}" style="--full:${C};filter:drop-shadow(0 0 6px ${color})"/></svg>
    <div class="c"><b>${pct(v)}</b><small>${label}</small></div></div>`;
}

/* =====================================================================
   VISTAS
   ===================================================================== */
const views = { inicio, asistencia, operaciones, analisis, emociones, zen, rango, cuenta };
let current = 'inicio';
let renderedRoute = null;
function route() {
  if (!accountUser) return;
  const path = location.hash.slice(1) || 'inicio';
  const v = path.split('/')[0];
  current = Object.hasOwn(views, v) ? v : 'inicio';
  const nav = $('.nav');
  const links = $$('a[data-view]', nav);
  const activeIndex = Math.max(0, links.findIndex(link => link.dataset.view === current));
  links.forEach((link, index) => {
    link.classList.toggle('on', index === activeIndex);
    if (index === activeIndex) link.setAttribute('aria-current', link.dataset.view === current ? 'page' : 'location');
    else link.removeAttribute('aria-current');
  });
  nav.style.setProperty('--nav-index', activeIndex);
  const entering = appReady && renderedRoute !== path;
  if (appReady) renderedRoute = path;
  const main = $('#view');
  main.dataset.view = current;
  main.classList.toggle('view-enter', entering);
  main.innerHTML = views[current]();
  main.querySelectorAll('.card').forEach((c, i) => c.style.setProperty('--i', i));
  bind[current]?.(main);
  syncSoundBtn();
  window.scrollTo({ top: 0 });
}
const bind = {};
const rerender = () => route();
addEventListener('hashchange', route);

/* ---------------- INICIO ---------------- */
function lastEmotion() { return [...store.d.emotions].sort((a, b) => b.ts - a.ts)[0]; }
function coolDown() {
  const t = trades(), last2 = t.slice(-2), le = lastEmotion();
  const recentNeg = le && Date.now() - le.ts < 3 * 3600e3 && EMOTIONS[le.emo]?.v < 0 && le.int >= 7;
  const twoLosses = last2.length === 2 && last2.every(x => x.pnl < 0) && last2[1].date === todayISO();
  return recentNeg ? { why: `Registraste ${EMOTIONS[le.emo].n.toLowerCase()} con intensidad ${Number(le.int)}/10`, game: EMOTIONS[le.emo].game }
    : twoLosses ? { why: 'Llevas dos pérdidas seguidas hoy', game: 'breath' } : null;
}
function insights(list) {
  const out = [];
  if (list.length < 5) return [{ ic: '🧭', t: '<b>Empieza a construir tu historial.</b> Con 5 operaciones aparecerán aquí los patrones de tu mente y tu método.' }];
  const byEmo = groupBy(list, t => t.emoBefore).filter(g => g.n >= 2).sort((a, b) => a.net / a.n - b.net / b.n);
  if (byEmo.length) {
    const w = byEmo[0], b = byEmo[byEmo.length - 1];
    if (w.net < 0) out.push({ ic: EMOTIONS[w.k]?.e || '⚠️', t: `Cuando entras con <b>${EMOTIONS[w.k]?.n || w.k}</b> pierdes de media <b class="neg">${money(w.net / w.n)}</b> por operación (${w.n} ops).` });
    if (b.net > 0 && b !== w) out.push({ ic: EMOTIONS[b.k]?.e || '✅', t: `Tu mejor estado es <b>${EMOTIONS[b.k]?.n || b.k}</b>: <b class="pos">${money(b.net / b.n)}</b> de media por operación.` });
  }
  const pl = list.filter(t => t.plan), np = list.filter(t => !t.plan);
  if (pl.length && np.length) {
    const a = pl.reduce((s, t) => s + t.pnl, 0) / pl.length, c = np.reduce((s, t) => s + t.pnl, 0) / np.length;
    out.push({ ic: '📐', t: `Siguiendo el plan: <b class="${cls(a)}">${money(a)}</b> por operación. Fuera del plan: <b class="${cls(c)}">${money(c)}</b>.` });
  }
  const days = groupBy(list, t => DOW[new Date(t.date + 'T12:00').getDay()]).sort((a, b) => a.net - b.net);
  if (days.length > 2 && days[0].net < 0) out.push({ ic: '📅', t: `El <b>${days[0].k}</b> es tu peor día (${money(days[0].net)} acumulado). ¿Vale la pena operar menos ese día?` });
  return out.slice(0, 4);
}
function inicio() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en', { timeZone: 'America/Caracas', year: 'numeric', month: '2-digit' }).formatToParts(now);
  const part = type => parts.find(item => item.type === type).value;
  const month = part('year') + '-' + part('month');
  const result = stats(trades().filter(t => t.date.startsWith(month)));
  const period = new Intl.DateTimeFormat('es-VE', { timeZone: 'America/Caracas', month: 'long', year: 'numeric' }).format(now);
  const date = new Intl.DateTimeFormat('es-VE', { timeZone: 'America/Caracas', weekday: 'short', day: 'numeric', month: 'short' }).format(now);
  return `<div class="gym-home home-menu">
    <header class="home-top">
      <div><p class="home-date">${date}</p><span class="home-title">Trading Hub</span></div>
      <div class="home-actions"><a class="chip" href="#cuenta">Mi cuenta</a><button class="chip" type="button" data-sound-toggle aria-label="Sonido de la app" aria-pressed="true">♪ Sonido</button></div>
    </header>
    <section class="home-feature">
      <div class="home-feature-copy">
        <h1>Gym del <span>Trading</span></h1>
        <p>Haz una pausa y elige un juego según cómo te sientes.</p>
        <a class="btn home-primary" href="#zen/gimnasio">Entrar al gimnasio <span aria-hidden="true">↗</span></a>
      </div>
      <div class="home-art" aria-hidden="true">
        <span class="home-orbit home-orbit-outer"></span>
        <span class="home-orbit home-orbit-inner"></span>
        <span class="home-art-sweep"></span>
        <span class="home-emblem"><img src="halcon.png" width="512" height="512" alt=""></span>
      </div>
    </section>
    <div class="home-grid">
      <section class="home-panel home-rank"><h2 class="h2">Mi rango</h2>
        <div id="home-rank-status">${rankCard()}</div>
        <a class="home-panel-link" href="#rango">Ver progreso <span aria-hidden="true">↗</span></a>
      </section>
      <section class="home-panel home-attendance">
        <h2 class="h2">Asistencia diaria</h2>
        <div class="home-attendance-status"><span class="home-panel-icon" aria-hidden="true">✓</span>
          <p id="home-presence">${attendanceSummary()}</p></div>
        <a class="home-panel-link" href="#asistencia">Abrir asistencia <span aria-hidden="true">↗</span></a>
      </section>
      <section class="home-panel home-journal">
        <div class="gym-section-title"><h2 class="h2">Operaciones</h2><span class="mut">${period}</span></div>
        <dl class="gym-month"><div><dt>Ganancias</dt><dd class="pos">${money(result.gw)}</dd></div><div><dt>Pérdidas</dt><dd class="neg">${money(result.gl)}</dd></div><div><dt>Neto</dt><dd class="${cls(result.net)}">${money(result.net)}</dd></div></dl>
        <div class="quick"><button class="btn" data-act="new-trade">Registrar operación</button><a class="btn ghost" href="#operaciones">Ver registro</a></div>
      </section>
    </div>
  </div>`;
}

function rankBadge(level){
  return `<span class="rank-badge" style="--metal:${level.color}" aria-hidden="true"><i>${level.mark}</i></span>`;
}
function rankStreak(days){
  return `${days} ${days===1?'día':'días'} de racha`;
}
let rankState = null;
function syncRank() {
  const state = rankState;
  if (!state || !appReady) return Promise.resolve(false);
  if (state.task) return state.task;
  const isCurrent = () => state === rankState;
  const owner = state.owner;
  const today = Rank.day(Date.now());
  state.task = (async () => {
    try {
      if (state.visitedDay !== today) {
        await Account.activateRank(owner);
        if (!isCurrent()) return false;
        state.visitedDay = today;
      }
      const pending = store.d.rankPending ||= [];
      while (pending.length && isCurrent()) {
        const record = pending[0];
        await Account.rankOperation(owner, record);
        if (!isCurrent()) return false;
        pending.shift();
        store.save();
      }
      if (!isCurrent()) return false;
      const progress = await Account.rank(owner);
      if (!isCurrent()) return false;
      state.progress = progress;
      state.error = false;
      refreshRankView();
      return true;
    } catch {
      if (isCurrent()) {
        state.error = true;
        refreshRankView();
      }
      return false;
    }
  })().then(ok => {
    state.task = null;
    if (ok && isCurrent() && store.d.rankPending?.length) return syncRank();
    return ok;
  });
  return state.task;
}
function queueRankOperation(id, operation) {
  (store.d.rankPending ||= []).push({ id, operation });
  store.save();
  syncRank();
}
const refreshVisibleRank = () => { if (!document.hidden) syncRank(); };
document.addEventListener('visibilitychange', refreshVisibleRank);
window.addEventListener('online', refreshVisibleRank);

function rankCard(){
  const p = rankState?.progress;
  return `<div class="home-rank-status">${rankBadge(p?.level || Rank.levels[0])}<div>
    <strong>${p?.level.name || 'Progreso'}</strong>
    <p>${p ? `${p.score} puntos · ${rankStreak(p.streak)}` : rankState?.error ? 'Sin conexión con el rango.' : 'Cargando tu progreso…'}</p>
    </div></div>`;
}
function refreshRankView() {
  if (current === 'rango') rerender();
  else if (current === 'inicio') {
    const panel = $('#home-rank-status');
    if (panel) panel.innerHTML = rankCard();
  } else if (current === 'cuenta') {
    const summary = $('#account-rank-summary');
    const breakdown = $('#account-rank-breakdown');
    if (summary) summary.innerHTML = accountRankSummary();
    if (breakdown) breakdown.innerHTML = accountRankBreakdown();
  }
}
const rankPointSources = [
  ['Días activos', 'visits'],
  ['Constancia', 'consistency'],
  ['Pausas en juegos', 'games'],
  ['Diario', 'journal'],
  ['Bono positivo', 'positive'],
];
const pointsFormat = new Intl.NumberFormat('es-VE');
function rankMeter(progress) {
  const { level, next, score } = progress;
  if (!next) return '<p>Alcanzaste el rango más alto.</p>';
  return `<progress value="${score - level.min}" max="${next.min - level.min}" aria-label="Progreso al rango ${next.name}"></progress>
    <p>Te faltan ${pointsFormat.format(next.min - score)} puntos para <b>${next.name}</b>.</p>`;
}
function rango(){
  const p=rankState?.progress;
  const breakdown=p?`<dl class="rank-breakdown">${rankPointSources.map(([label,key])=>`<div><dt>${label}</dt><dd>+${p.breakdown[key]}</dd></div>`).join('')}</dl>`:'';
  return `<div class="head"><div><p class="eyebrow">Freedom System</p><h1 class="h1">Mi rango</h1><p class="lead">Progreso personal de tu cuenta</p></div><a class="btn ghost" href="#inicio">Volver a Inicio</a></div>
  <div class="gym-home">${p?`<section class="card rank-profile" style="--metal:${p.level.color}">${rankBadge(p.level)}<div><p class="eyebrow">${esc(accountUser.user_metadata?.display_name || 'Tu cuenta')}</p><h2>${p.level.name}</h2><p><b>${p.score} puntos</b> · ${rankStreak(p.streak)}</p>
    ${rankMeter(p)}</div>${breakdown}</section>`:
  `<section class="card gym-home-card"><p role="status">${rankState?.error?'No se pudo cargar tu rango.':'Cargando tu rango…'}</p></section>`}
  ${rankState?.error?`<div><button class="btn ghost" type="button" id="rank-retry">Actualizar rango</button></div>`:''}
  <section class="card gym-home-card"><h2 class="h2">Rangos</h2><div class="rank-levels">${Rank.levels.map((level,i)=>`<div class="rank-tier ${p?.index===i?'rank-current':''}" style="--metal:${level.color}">${rankBadge(level)}<strong>${level.name}</strong><small>${level.min} pts${p?.index===i?' · Tu rango':''}</small></div>`).join('')}</div></section>
  <section class="card gym-home-card"><h2 class="h2">Cómo sumas puntos</h2><ul class="rank-rules">
    <li><b>Entrada diaria:</b> +10 la primera vez que pulsas para empezar. Cada 7 días seguidos suma +25.</li>
    <li><b>Pausa en un juego:</b> +15 al jugar al menos 20 segundos y pulsar Terminar. Suma +5 si el juego corresponde a la emoción elegida. Hasta 3 juegos distintos al día.</li>
    <li><b>Diario:</b> +5 por operación nueva, sea ganancia o pérdida, hasta 3 al día. Un registro positivo añade un bono fijo de +5 por día.</li></ul>
    <p>Los límites diarios se calculan en hora de Caracas. Al iniciar sesión en otro dispositivo verás el mismo rango.</p></section></div>`;
}
bind.rango = root => {
  $('#rank-retry',root)?.addEventListener('click',syncRank);
};

let presence = null, presencePending = false, presenceBusy = false, presenceError = false, presenceAttemptDay = "";
const weekday = new Intl.DateTimeFormat("es-VE", {weekday:"short", timeZone:"UTC"});
const weekDates = new Intl.DateTimeFormat("es-VE", {dateStyle:"full", timeZone:"UTC"});

function attendanceSummary() {
  if (!presence) return "Confirma tu presencia y empieza una racha.";
  const streak = presence.streak;
  return (presence.marked ? "Presente hoy" : "Pendiente hoy") + " · " + rankStreak(streak);
}

function weekOfPresence(data) {
  const end = Date.parse(data.today + "T12:00:00Z");
  const items = Array.from({length:7}, (_, i) => {
    const date = new Date(end - (6-i)*86400000);
    const day = date.toISOString().slice(0,10);
    const marked = data.recent.includes(day);
    return `<li class="${marked?"marked":""} ${i===6?"today":""}" aria-label="${weekDates.format(date)} · ${marked?"presente":"sin marcar"}"><span>${weekday.format(date)}</span><b>${marked?"✓":date.getUTCDate()}</b></li>`;
  }).join("");
  return `<ul class="presence-week" aria-label="Últimos siete días">${items}</ul>`;
}

function asistencia() {
  const data = presence;
  return `<div class="head"><div><p class="eyebrow">Freedom System</p><h1 class="h1">Asistencia diaria</h1><p class="lead">Confirma tu presencia para mantener la racha.</p></div><a class="btn ghost" href="#inicio">Volver a Inicio</a></div>
  <div class="gym-home"><section class="card presence-summary">
    <h2 class="h2">${data?.marked?"Presente hoy":"Tu registro de hoy"}</h2>
    ${data ? `<div class="presence-reward"><strong>${rankStreak(data.streak)}</strong><span>${data.points} puntos de asistencia</span></div>
    ${weekOfPresence(data)}<p class="mut">Récord de ${data.best} ${data.best===1?"día":"días"} · ${data.total} asistencias confirmadas</p>` : ""}
    <div class="quick">${data?.marked ? "" : '<button class="btn" type="button" data-presence-mark>Estoy presente</button>'}
      <button class="btn ghost" type="button" data-presence-refresh>Actualizar</button></div>
    <p class="account-message" role="status"></p>
  </section><section class="card gym-home-card"><h2 class="h2">Recompensas</h2>
    <p>Ganas 10 puntos por confirmar tu presencia. Cada 7 días seguidos suman 25 puntos extra. El día cambia a medianoche, hora de Caracas.</p>
  </section></div>`;
}

function refreshPresenceView() {
  if (current === "asistencia") rerender();
  else if (current === "inicio") {
    const summary = $("#home-presence");
    if (summary) summary.textContent = attendanceSummary();
  } else if (current === "cuenta") {
    const panel = $("#account-presence-summary");
    if (panel) panel.innerHTML = accountPresenceSummary();
  }
}

function showPendingPresence() {
  if (!appReady || !presencePending || activeGame || !$("#modal").hidden) return;
  presencePending = false;
  if (!presence || presence.marked || presence.today !== Rank.day(Date.now())) return;
  const next = presence.streak + 1;
  const reward = next%7 === 0 ? 35 : 10;
  openModal(`<div class="presence-dialog"><p class="eyebrow">Asistencia diaria</p><h2 class="h1" id="modal-title">¿Estás presente?</h2>
    <p>Confirma la asistencia de hoy para sumar un día a tu racha.</p>
    <div class="presence-reward"><strong>+${reward} puntos</strong><span>${rankStreak(next)} al confirmar</span></div>
    ${weekOfPresence(presence)}<div class="quick"><button class="btn" type="button" data-presence-mark>Estoy presente</button><button class="btn ghost" type="button" data-close>Más tarde</button></div>
    <p class="account-message" role="status"></p></div>`, bindPresence);
}

async function checkPresence() {
  if (!appReady || document.hidden) return;
  showPendingPresence();
  const day = Rank.day(Date.now());
  if (presenceBusy || presenceAttemptDay === day || activeGame || !$("#modal").hidden) return;
  const owner = accountUser;
  presenceBusy = true;
  try {
    const data = await Account.presence("claim");
    if (owner !== accountUser) return;
    presenceAttemptDay = day;
    presenceError = false;
    if (presence?.today !== data.today || !presence.marked) presence = data;
    presencePending = data.claimed && !presence.marked;
    refreshPresenceView();
    showPendingPresence();
  } catch {
    if (owner === accountUser) {
      presenceError = true;
      if (current === "cuenta") refreshPresenceView();
    }
  }
  finally { if (owner === accountUser) presenceBusy = false; }
}

function bindPresence(root) {
  root.addEventListener("click", async event => {
    const button = event.target.closest("[data-presence-mark], [data-presence-refresh]");
    if (!button) return;
    const owner = accountUser, marking = button.hasAttribute("data-presence-mark");
    const message = $(".account-message", root);
    button.disabled = true;
    try {
      const data = await Account.presence(marking ? "mark" : "status");
      if (owner !== accountUser) return;
      presenceError = false;
      if (marking || presence?.today !== data.today || !presence.marked) presence = data;
      if (marking) {
        presencePending = false;
        if ($("#modal-body").contains(button)) closeModal();
        toast("¡Asistencia confirmada! · " + rankStreak(data.streak));
      }
      refreshPresenceView();
    } catch {
      if (owner === accountUser) message.textContent = "No se pudo conectar. Vuelve a intentarlo.";
    } finally { button.disabled = false; }
  });
}
bind.asistencia = bindPresence;
document.addEventListener("visibilitychange", checkPresence);
window.addEventListener("online", checkPresence);
setInterval(checkPresence, 60000);

function accountRankSummary() {
  const progress = rankState?.progress;
  if (!progress) return `<p class="profile-muted" role="status">${rankState?.error ? 'No se pudo consultar el rango.' : 'Cargando tu rango…'}</p>`;
  const { level, score, streak } = progress;
  return `<div class="profile-rank" style="--rank-color:${level.color}">
    <div class="profile-rank-top">${rankBadge(level)}
      <div><h3>${level.name}</h3><p>${pointsFormat.format(score)} puntos de rango</p></div>
    </div>
    <div class="profile-meter">${rankMeter(progress)}</div>
    <p class="profile-run"><b>${streak}</b> ${streak === 1 ? 'día consecutivo entrando' : 'días consecutivos entrando'}</p>
    ${rankState.error ? '<p class="profile-muted" role="status">Mostrando el último rango consultado.</p>' : ''}
  </div>`;
}

function accountRankBreakdown() {
  const progress = rankState?.progress;
  if (!progress) return `<p class="profile-muted" role="status">${rankState?.error ? 'El desglose de puntos no está disponible.' : 'Cargando tus puntos…'}</p>`;
  return `<dl class="profile-points">${rankPointSources.map(([label, key]) => `<div><dt>${label}</dt><dd>+${pointsFormat.format(progress.breakdown[key])}</dd></div>`).join('')}</dl>`;
}

function accountPresenceSummary() {
  const latest = presence;
  if (!latest) return `<p class="profile-muted" role="status">${presenceError ? 'No se pudo consultar la asistencia.' : 'Cargando tu asistencia…'}</p>`;
  const today = Rank.day(Date.now());
  const isToday = latest.today === today;
  return `<p class="profile-today ${isToday && latest.marked ? 'pos' : ''}">${isToday ? latest.marked ? '✓ Asistencia confirmada hoy' : 'Asistencia de hoy pendiente' : 'Última asistencia consultada'}</p>
    <dl class="profile-stats">
      <div><dt>Racha actual</dt><dd>${latest.streak} <small>${latest.streak === 1 ? 'día' : 'días'}</small></dd></div>
      <div><dt>Mejor racha</dt><dd>${latest.best} <small>${latest.best === 1 ? 'día' : 'días'}</small></dd></div>
      <div><dt>Asistencias</dt><dd>${latest.total}</dd></div>
    </dl>
    ${weekOfPresence(latest)}`;
}

function cuenta() {
  const displayName = accountUser.user_metadata?.display_name;
  const name = (typeof displayName === 'string' && displayName.trim()) || 'Trader';
  const initials = name.split(/\s+/u).slice(0, 2).map(word => Array.from(word)[0]).join('').toLocaleUpperCase('es');
  const joined = Date.parse(accountUser.created_at);
  const memberSince = Number.isFinite(joined)
    ? new Intl.DateTimeFormat('es-VE', { month: 'long', year: 'numeric', timeZone: 'America/Caracas' }).format(joined)
    : '';
  const legacy = readLocalData(KEY);
  const hasLegacy = legacy.trades?.length || legacy.emotions?.length || legacy.zen?.length || legacy.rankProfile;
  return `<div class="gym-home profile-home">
    <header class="profile-heading"><h1>Mi cuenta</h1><a class="chip" href="#inicio">Volver a Inicio</a></header>
    <section class="profile-hero profile-block">
      <div class="profile-identity">
        <span class="profile-avatar" aria-hidden="true">${esc(initials)}</span>
        <div><h2>${esc(name)}</h2><p>${esc(accountUser.email)}</p>
          ${memberSince ? `<p class="profile-since">Miembro desde ${memberSince}</p>` : ''}</div>
      </div>
      <div class="profile-rank-panel">
        <div class="profile-card-top"><h2>Mi rango</h2><a class="profile-link" href="#rango">Ver rangos <span aria-hidden="true">↗</span></a></div>
        <div id="account-rank-summary">${accountRankSummary()}</div>
      </div>
    </section>
    <div class="profile-grid">
      <section class="profile-panel profile-block">
        <div class="profile-card-top"><h2>Asistencia diaria</h2><a class="profile-link" href="#asistencia">Ver asistencia <span aria-hidden="true">↗</span></a></div>
        <div id="account-presence-summary">${accountPresenceSummary()}</div>
      </section>
      <section class="profile-panel profile-block">
        <div class="profile-card-top"><h2>Puntos por actividad</h2></div>
        <div id="account-rank-breakdown">${accountRankBreakdown()}</div>
      </section>
    </div>
    <section class="profile-panel profile-block" id="class-notifications">
      <div class="profile-card-top"><h2>Notificaciones de clases</h2></div>
      <p class="profile-muted" data-push-status role="status">Comprobando disponibilidad…</p>
      <div class="quick" style="margin-top:10px"><button class="btn ghost" type="button" data-push-toggle disabled>Activar notificaciones</button></div>
    </section>
    <section class="profile-panel profile-settings profile-block">
      <div><h2>Configuración</h2><p class="profile-muted">El diario completo permanece en este navegador.</p></div>
      <div class="profile-settings-actions">
        <button class="btn ghost" type="button" id="install-help">Cómo instalar la app</button>
        ${hasLegacy ? '<button class="btn ghost" type="button" id="backup-old-data">Descargar datos anteriores</button>' : ''}
        <button class="btn ghost profile-signout" type="button" id="account-signout">Cerrar sesión</button>
      </div>
      ${hasLegacy ? '<p class="profile-muted">Puedes importar esa copia en Operaciones → Restaurar.</p>' : ''}
      <p class="account-message" role="status"></p>
    </section>
  </div>`;
}
bind.cuenta = root => {
  ClassPush.bind($("#class-notifications", root));
  $("#install-help", root).addEventListener("click", () => showInstallGuide());
  $("#account-signout", root).addEventListener("click", async event => {
    event.target.disabled = true;
    try { await Account.signOut(); }
    catch { $(".account-message",root).textContent = "No se pudo cerrar la sesión. Vuelve a intentarlo."; event.target.disabled = false; }
  });
  $("#backup-old-data", root)?.addEventListener("click", () => {
    download(`freedom-system-datos-anteriores-${todayISO()}.json`, JSON.stringify(readLocalData(KEY),null,2), "application/json");
  });
};

function kpiCard(l, v, s, c = '', spark) {
  return `<div class="card kpi"><label>${l}</label><span class="v ${c}">${v}</span><span class="s">${s}</span>${spark ? sparkline(spark, c === 'neg' ? '#ff2442' : '#00ff41') : ''}</div>`;
}

/* ---------------- OPERACIONES ---------------- */
let filter = { q: '', side: 'all' };
function emoOptions(sel) { return `<option value="">—</option>` + Object.keys(EMOTIONS).map(k => `<option value="${k}" ${k === sel ? 'selected' : ''}>${moodLabel(k)}</option>`).join(''); }
function tradeForm(t = {}, day = todayISO()) {
  const setups = [...new Set([...DEFAULT_SETUPS, ...store.d.trades.map(x => x.setup).filter(Boolean)])];
  const symbols = [...new Set(store.d.trades.map(x => x.symbol))];
  return `<p class="eyebrow">${t.id ? 'Editar' : 'Nueva'} operación</p><h2 class="h1" id="modal-title" style="font-size:44px">Registro <em>de trade</em></h2>
  <form class="form" id="trade-form" style="margin-top:16px">
  <label class="f"><span>Fecha</span><input type="date" name="date" required value="${esc(t.date || day)}"></label>
    <label class="f s3"><span>Activo</span><input name="symbol" required placeholder="NQ, EURUSD, BTC…" list="dl-sym" value="${esc(t.symbol || '')}" autocomplete="off"><datalist id="dl-sym">${symbols.map(s => `<option value="${esc(s)}">`).join('')}</datalist></label>
    <div class="f s3"><span>Dirección</span><div class="side">
      <input type="radio" name="side" id="sl" value="long" ${t.side !== 'short' ? 'checked' : ''}><label for="sl">▲ Compra</label>
      <input type="radio" name="side" id="ss" value="short" ${t.side === 'short' ? 'checked' : ''}><label for="ss">▼ Venta</label></div></div>
    <label class="f s3"><span>Resultado neto (USD)</span><input type="number" step="any" name="pnl" required value="${esc(t.pnl ?? '')}" placeholder="Ej. 120 o -45"></label>
    <details class="f s6 journal-trade-details"><summary>Detalles opcionales</summary><div class="form">
    <label class="f s1"><span>Hora</span><input type="time" name="time" value="${esc(t.time || nowHM())}"></label>
    <label class="f s3"><span>Setup / estrategia</span><input name="setup" list="dl-setup" value="${esc(t.setup || '')}" placeholder="Ruptura, pullback…"><datalist id="dl-setup">${setups.map(s => `<option value="${esc(s)}">`).join('')}</datalist></label>
    <label class="f"><span>Entrada</span><input type="number" step="any" name="entry" value="${esc(t.entry ?? '')}"></label>
    <label class="f"><span>Salida</span><input type="number" step="any" name="exit" value="${esc(t.exit ?? '')}"></label>
    <label class="f"><span>Stop loss</span><input type="number" step="any" name="stop" value="${esc(t.stop ?? '')}" placeholder="para calcular R"></label>
    <label class="f"><span>Tamaño</span><input type="number" step="any" name="qty" value="${esc(t.qty ?? 1)}"></label>
    <label class="f"><span>Valor por punto</span><input type="number" step="any" name="mult" value="${esc(t.mult ?? 1)}" title="Futuros: NQ=20, ES=50, MNQ=2…"></label>
    <label class="f"><span>Comisiones</span><input type="number" step="any" name="fees" value="${esc(t.fees ?? 0)}"></label>
    <label class="f s3"><span>Múltiplo R</span><input name="rview" readonly value="${isFinite(t.r) && t.r !== null ? num(t.r) + ' R' : '—'}"></label>
    <label class="f s3"><span>Emoción antes</span><select name="emoBefore">${emoOptions(t.emoBefore || lastEmotion()?.emo)}</select></label>
    <label class="f s3"><span>Emoción después</span><select name="emoAfter">${emoOptions(t.emoAfter)}</select></label>
    <label class="f s6"><span>Notas · qué viste, qué aprendiste</span><textarea name="notes" placeholder="Contexto, gestión, errores…">${esc(t.notes || '')}</textarea></label>
    <label class="check f s6"><input type="checkbox" name="plan" ${t.plan !== false ? 'checked' : ''}> Respeté mi plan de trading (entrada, stop y tamaño)</label>
    </div></details>
    <div class="f s6" style="flex-direction:row;gap:10px;justify-content:flex-end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn">${t.id ? 'Guardar cambios' : 'Registrar operación'}</button></div>
  </form>`;
}
function openTradeForm(t) {
  openModal(tradeForm(t), root => {
    const f = $('#trade-form', root);
    let pnlManual = t?.id != null;
    const calc = () => {
      const v = n => parseFloat(f[n].value), side = f.side.value === 'long' ? 1 : -1;
      const e = v('entry'), x = v('exit'), q = v('qty') || 1, m = v('mult') || 1, fee = v('fees') || 0, st = v('stop');
      if (!pnlManual && isFinite(e) && isFinite(x)) f.pnl.value = ((x - e) * side * q * m - fee).toFixed(2);
      const p = parseFloat(f.pnl.value);
      f.rview.value = isFinite(st) && isFinite(e) && st !== e && isFinite(p) ? num(p / (Math.abs(e - st) * q * m)) + ' R' : '—';
    };
    f.addEventListener('input', e => { if (e.target.name === 'pnl') pnlManual = e.target.value !== ''; calc(); });
    f.addEventListener('change', calc);
    f.addEventListener('submit', e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(f)), n = k => (fd[k] === '' ? null : parseFloat(fd[k]));
      const rec = {
        id: t?.id || uid(), date: fd.date, time: fd.time, symbol: fd.symbol.trim().toUpperCase(), side: fd.side, setup: fd.setup.trim(),
        entry: n('entry'), exit: n('exit'), stop: n('stop'), qty: n('qty'), mult: n('mult'), fees: n('fees') || 0, pnl: n('pnl') || 0,
        emoBefore: fd.emoBefore, emoAfter: fd.emoAfter, notes: fd.notes.trim(), plan: !!fd.plan,
      };
      rec.r = rec.stop != null && rec.entry != null && rec.stop !== rec.entry ? rec.pnl / (Math.abs(rec.entry - rec.stop) * (rec.qty || 1) * (rec.mult || 1)) : null;
      const i = store.d.trades.findIndex(x => x.id === rec.id);
      rec.rankTracked = i < 0 || store.d.trades[i].rankTracked === true;
      i >= 0 ? (store.d.trades[i] = rec) : store.d.trades.push(rec);
      if (rec.rankTracked) {
        const { date, time, symbol, side, pnl } = rec;
        queueRankOperation(rec.id, { date, time, symbol, side, pnl });
      }
      store.save(); closeModal(); rerender();
      Sound.chime(rec.pnl >= 0 ? 659.25 : 392);
      toast(rec.pnl >= 0 ? `✅ ${rec.symbol} ${money(rec.pnl)} registrada` : `Registrada ${rec.symbol} ${money(rec.pnl)}. Respira: una operación no define tu sistema.`);
      if (rec.pnl < 0 && ['ira', 'frustracion', 'ansiedad', 'miedo', 'fomo'].includes(rec.emoAfter))
        setTimeout(() => openModal(`<p class="eyebrow">Pausa sugerida</p><h2 class="h1" style="font-size:44px">Antes de la <em>siguiente</em></h2>
          <p class="lead">Cerraste en pérdida y con ${EMOTIONS[rec.emoAfter].n.toLowerCase()}. Es el momento en que más cuentas se rompen. ${EMOTIONS[rec.emoAfter].why}</p>
          <div class="quick" style="margin-top:18px"><a class="btn" href="#zen/${EMOTIONS[rec.emoAfter].game}" data-close>${GAMES[EMOTIONS[rec.emoAfter].game].icon} Ir a ${GAMES[EMOTIONS[rec.emoAfter].game].name}</a><button class="btn ghost" data-close>Estoy bien</button></div>`), 700);
    });
  });
}
let journalClasses = { rows: [], month: "", scheduler: false, error: false };

function operaciones() {
  return Journal.render(trades(), journalClasses.rows, journalClasses);
}

async function refreshJournal(force = false) {
  const state = journalClasses, owner = accountUser;
  if (!appReady || !owner || current !== "operaciones" || state.loading) return;
  const day = Journal.selected();
  const month = day.slice(0, 7) + "-01";
  if (!force && state.month === month && Date.now() - state.loadedAt < 30000) return;
  state.loading = true;
  const before = JSON.stringify([state.rows, state.scheduler, state.error]);
  try {
    const [rows, scheduler] = await Promise.all([
      Account.calendarClasses(month, Journal.monthMove(day, 1)),
      Account.canSchedule(owner.id).catch(() => false),
    ]);
    if (state !== journalClasses) return;
    state.rows = rows;
    state.scheduler = scheduler;
    state.error = false;
  } catch { if (state === journalClasses) state.error = true; }
  finally {
    state.loading = false;
    state.month = month;
    state.loadedAt = Date.now();
    if (state === journalClasses && current === "operaciones") {
      if (Journal.selected().slice(0, 7) !== month.slice(0, 7)) refreshJournal();
      else if ($("#modal").hidden && before !== JSON.stringify([state.rows, state.scheduler, state.error])) rerender();
    }
  }
}

function scheduleClass(day) {
  if (!journalClasses.scheduler) return;
  const id = crypto.randomUUID();
  const baseDay = day < Rank.day(Date.now()) ? Rank.day(Date.now()) : day;
  openModal(`<h2 class="h1" id="modal-title">Agendar clase</h2>
    <form class="form journal-class-form"><label class="f s6"><span>Título</span><input name="title" maxlength="80" required></label>
    <label class="f s3"><span>Comienza · Caracas</span><input type="datetime-local" name="start" required value="${baseDay}T09:00"></label>
    <label class="f s3"><span>Termina · Caracas</span><input type="datetime-local" name="end" required value="${baseDay}T10:00"></label>
    <div class="f s6"><button class="btn" type="submit">Publicar clase</button><p class="account-message" role="status"></p></div></form>`, root => {
    const form = $("form", root);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const owner = accountUser;
      const fields = Object.fromEntries(new FormData(form));
      const button = $("button", form), status = $("[role=status]", form);
      const title = fields.title.trim();
      const start = Date.parse(fields.start + ":00-04:00"), end = Date.parse(fields.end + ":00-04:00");
      if (!title || !(start > Date.now() && end > start)) {
        status.textContent = "Escribe un título y elige un horario futuro con una hora de finalización posterior.";
        return;
      }
      button.disabled = true;
      try {
        await Account.classNotification({ action: "publish", id, title, start: new Date(start).toISOString(), end: new Date(end).toISOString() });
        if (owner !== accountUser) return;
        closeModal();
        const hash = "#operaciones/" + Rank.day(start);
        if (location.hash !== hash) location.hash = hash;
        journalClasses.loadedAt = 0;
        await refreshJournal(true);
        toast("Clase publicada en el calendario.");
      } catch {
        if (owner === accountUser) status.textContent = "No se pudo publicar la clase. Intenta de nuevo.";
      } finally { button.disabled = false; }
    });
  });
}

bind.operaciones = root => {
  const journal = $(".journal", root);
  journal.addEventListener("click", event => {
    const control = event.target.closest("[data-journal-trade], [data-journal-edit], [data-journal-class], [data-journal-delete]");
    if (!control) return;
    const { journalTrade, journalEdit, journalClass, journalDelete } = control.dataset;
    const day = Journal.selected();
    if (journalTrade !== undefined) openTradeForm(undefined, day);
    if (journalClass !== undefined) scheduleClass(day);
    if (journalEdit) { const trade = store.d.trades.find(item => item.id === journalEdit); if (trade) openTradeForm(trade); }
    if (journalDelete) {
      const trade = store.d.trades.find(item => item.id === journalDelete);
      if (trade && confirm("¿Borrar esta operación? No se puede deshacer.")) {
        store.d.trades = store.d.trades.filter(item => item.id !== trade.id);
        if (trade.rankTracked) queueRankOperation(trade.id, null);
        store.save();
        rerender();
        toast("Operación borrada");
      }
    }
  });
  refreshJournal();
  $('[data-act=restore]', root)?.addEventListener('change', e => {
    const file = e.target.files[0]; if (!file) return;
    const owner = accountUser;
    file.text().then(txt => { if (owner !== accountUser) return; const d = JSON.parse(txt); if (!Array.isArray(d.trades)) throw 0;
      Object.assign(store.d, { trades: d.trades, emotions: d.emotions || [], zen: d.zen || [] });
      store.save(); rerender(); toast('Copia restaurada'); })
      .catch(() => toast('Ese archivo no es una copia válida'));
  });
};


window.addEventListener("online", () => refreshJournal(true));
document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshJournal(true); });
setInterval(() => { if (!document.hidden) refreshJournal(true); }, 45000);
navigator.serviceWorker?.addEventListener("message", event => { if (event.data?.type === "class-published") refreshJournal(true); });

/* ---------------- ANÁLISIS ---------------- */
let period = 'all', calMonth = null;
function analisis() {
  const all = trades();
  const days = { '7': 7, '30': 30, '90': 90, all: Infinity }[period];
  const list = all.filter(t => (Date.now() - new Date(t.date + 'T12:00')) / 864e5 <= days);
  const s = stats(list);
  const dow = [1, 2, 3, 4, 5, 6, 0].map(d => ({ k: DOW[d], v: list.filter(t => new Date(t.date + 'T12:00').getDay() === d).reduce((a, t) => a + t.pnl, 0) }))
    .filter((x, i) => i < 5 || x.v !== 0);
  const hours = groupBy(list, t => t.time ? t.time.slice(0, 2) + 'h' : null).sort((a, b) => a.k.localeCompare(b.k)).map(g => ({ k: g.k, v: g.net }));
  const setups = groupBy(list, t => t.setup).sort((a, b) => b.net - a.net);
  const syms = groupBy(list, t => t.symbol).sort((a, b) => b.net - a.net).slice(0, 8);
  const emo = groupBy(list, t => t.emoBefore).sort((a, b) => b.net - a.net);
  const pl = stats(list.filter(t => t.plan)), np = stats(list.filter(t => !t.plan));
  return `<div class="head"><div><p class="eyebrow">Análisis de rendimiento</p><h1 class="h1">Tus <em>números</em></h1><p class="lead">Lo que funciona, lo que no, y cuánto te cuesta tu estado emocional.</p></div>
    <div class="seg" id="seg-period">${[['7', '7 días'], ['30', '30 días'], ['90', '90 días'], ['all', 'Todo']].map(([k, l]) => `<button data-k="${k}" class="${period === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
  <section class="grid g4" style="margin-bottom:18px">
    ${kpiCard('P/L neto', money(s.net), `${s.n} operaciones`, cls(s.net), s.curve)}
    ${kpiCard('Profit factor', s.pf === Infinity ? '∞' : num(s.pf), `${money(s.gw, false)} / ${money(s.gl, false)}`, s.pf >= 1 ? 'pos' : 'neg')}
    ${kpiCard('Expectativa', money(s.exp), isFinite(s.avgR) ? `R medio ${num(s.avgR)}` : 'por operación', cls(s.exp))}
    ${kpiCard('Drawdown máx.', money(-s.maxDD), 'desde el pico', s.maxDD ? 'neg' : '')}
    ${kpiCard('Ganancia media', money(s.avgW), `Pérdida media ${money(-s.avgL)}`, 'pos')}
    ${kpiCard('Ratio G/P', num(s.payoff), 'ganancia media / pérdida media')}
    ${kpiCard('Mejor / peor', `<span class="pos">${money(s.best)}</span>`, `Peor: <span class="neg">${money(s.worst)}</span>`)}
    ${kpiCard('Rachas', `${s.bestStreak} G`, `Peor racha: ${Math.abs(s.worstStreak)} P`)}
  </section>
  <section class="grid g3" style="margin-bottom:18px">
    <div class="card span2"><div class="h2">Curva de capital <small>${period === 'all' ? 'histórico' : 'últimos ' + period + ' días'}</small></div><div style="margin-top:12px">${lineChart(s.curve, { labels: list.length ? [list[0].date, list[list.length - 1].date] : [] })}</div>
      <div class="h2" style="margin-top:14px;font-size:14px">Drawdown</div>${lineChart(s.dd, { h: 110, color: '#ff2442', zero: false })}</div>
    <div class="card" style="display:grid;gap:14px;align-content:start"><div class="h2">Acierto</div>${ringChart(s.wr, 'WIN RATE')}
      <div class="h2" style="margin-top:6px">Disciplina</div>${ringChart(s.plan, 'EN PLAN', '#3d8bff')}</div>
  </section>
  <section class="grid g2" style="margin-bottom:18px">
    <div class="card"><div class="h2">Por día de la semana</div>${barChart(dow)}</div>
    <div class="card"><div class="h2">Por hora de entrada</div>${barChart(hours)}</div>
  </section>
  <section class="grid g3" style="margin-bottom:18px">
    <div class="card"><div class="h2">🧠 Emoción al entrar <small>P/L medio</small></div><div style="margin-top:14px">${hbars(emo, {
      label: g => `${EMOTIONS[g.k]?.e || ''} ${EMOTIONS[g.k]?.n || g.k}`, fmt: g => money(g.net / g.n), color: g => EMOTIONS[g.k]?.c || 'var(--g)' })}</div></div>
    <div class="card"><div class="h2">Por setup</div><div style="margin-top:14px">${hbars(setups, { fmt: g => `${money(g.net)} · ${Math.round(g.wr * 100)}%` })}</div></div>
    <div class="card"><div class="h2">Por activo</div><div style="margin-top:14px">${hbars(syms)}</div></div>
  </section>
  <section class="grid g3">
    <div class="card"><div class="h2">📐 El coste de saltarte el plan</div>
      <div class="grid g2" style="margin-top:16px"><div class="kpi"><label>En plan · ${pl.n}</label><span class="v ${cls(pl.exp)}">${money(pl.exp)}</span><span class="s">por op · ${pct(pl.wr)} acierto</span></div>
      <div class="kpi"><label>Fuera · ${np.n}</label><span class="v ${cls(np.exp)}">${money(np.exp)}</span><span class="s">por op · ${pct(np.wr)} acierto</span></div></div>
      <p class="science" style="margin-top:16px">${np.n && pl.n ? `Si hubieras operado solo en plan, tu resultado sería <b class="${cls(pl.net)}">${money(pl.net)}</b> en vez de <b class="${cls(s.net)}">${money(s.net)}</b>.` : 'Marca en cada operación si respetaste tu plan.'}</p></div>
    <div class="card span2">${calendar(all)}</div>
  </section>`;
}
function calendar(all) {
  const base = calMonth || (() => { const d = new Date(); return [d.getFullYear(), d.getMonth()]; })();
  const [y, m] = base, first = new Date(y, m, 1), daysIn = new Date(y, m + 1, 0).getDate(), off = (first.getDay() + 6) % 7;
  const byDay = groupBy(all, t => t.date), map = Object.fromEntries(byDay.map(g => [g.k, g]));
  const emoDay = {}; for (const e of store.d.emotions) { const k = dayKey(e.ts); (emoDay[k] ||= []).push(e); }
  const max = Math.max(1, ...byDay.map(g => Math.abs(g.net)));
  const monthNet = byDay.filter(g => g.k.startsWith(`${y}-${String(m + 1).padStart(2, '0')}`)).reduce((s, g) => s + g.net, 0);
  let cells = '';
  for (let i = 0; i < off; i++) cells += '<div></div>';
  for (let d = 1; d <= daysIn; d++) {
    const k = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, g = map[k], em = emoDay[k];
    const a = g ? .15 + .6 * Math.abs(g.net) / max : 0, col = g ? (g.net >= 0 ? `rgba(0,255,65,${a})` : `rgba(255,36,66,${a})`) : '';
    const domE = em ? EMOTIONS[em.sort((p, q) => q.int - p.int)[0].emo]?.e : '';
    cells += `<div class="d ${g ? 'has' : ''} ${k === todayISO() ? 'today' : ''}" style="${g ? `background:${col}` : ''}" title="${k}${g ? ' · ' + money(g.net) + ' · ' + g.n + ' ops' : ''}">
      <span>${d}</span>${g ? `<b class="${g.net >= 0 ? '' : ''}" style="color:#fff">${Math.abs(g.net) >= 1000 ? (g.net / 1000).toFixed(1) + 'k' : Math.round(g.net)}</b>` : ''}<span class="em">${domE || ''}</span></div>`;
  }
  return `<div class="h2">Calendario <small>${MONTHS[m]} ${y} · <span class="${cls(monthNet)}">${money(monthNet)}</span></small>
    <button class="chip" data-cal="-1">‹</button><button class="chip" data-cal="1">›</button></div>
    <div class="cal" style="margin-top:14px">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => `<span class="dow">${d}</span>`).join('')}${cells}</div>
    <p class="legend"><span><i style="background:var(--g)"></i>día ganador</span><span><i style="background:var(--r)"></i>día perdedor</span><span>😌 emoción dominante del día</span></p>`;
}
bind.analisis = root => {
  $('#seg-period', root).addEventListener('click', e => { const b = e.target.closest('button'); if (b) { period = b.dataset.k; rerender(); } });
  root.addEventListener('click', e => {
    const c = e.target.closest('[data-cal]'); if (!c) return;
    const base = calMonth || [new Date().getFullYear(), new Date().getMonth()];
    const d = new Date(base[0], base[1] + Number(c.dataset.cal), 1); calMonth = [d.getFullYear(), d.getMonth()]; rerender();
  });
};

/* ---------------- EMOCIONES ---------------- */
const ck = { emo: null, int: 5, ctx: 'antes', trig: [] };
function checkinForm(compact) {
  return `<div class="emo-grid" id="emo-grid">${Object.keys(EMOTIONS).map(k => `<button type="button" class="emo ${ck.emo === k ? 'on' : ''}" data-emo="${k}" aria-pressed="${ck.emo === k}">${moodSignal(k)}${moodLabel(k)}</button>`).join('')}</div>
    <div class="grid ${compact ? '' : 'g2'}" style="margin-top:20px;gap:20px">
      <div><div class="h2" style="font-size:14px">Intensidad <small id="int-v">${ck.int}/10</small></div><input class="range" type="range" min="1" max="10" value="${ck.int}" id="int"><div class="scale"><span>leve</span><span>me domina</span></div></div>
      <div><div class="h2" style="font-size:14px">Momento</div><div class="seg" id="ctx" style="margin-top:8px">${['antes', 'durante', 'después', 'fuera'].map(c => `<button type="button" data-k="${c}" class="${ck.ctx === c ? 'on' : ''}">${c === 'fuera' ? 'Fuera del mercado' : c[0].toUpperCase() + c.slice(1)}</button>`).join('')}</div></div>
    </div>
    <div style="margin-top:18px"><div class="h2" style="font-size:14px">¿Qué lo disparó?</div><div class="tri" id="trig" style="margin-top:10px">${TRIGGERS.map(t => `<button type="button" class="chip ${ck.trig.includes(t) ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <label class="f s6" style="margin-top:18px"><span>Nota rápida</span><textarea id="ck-note" placeholder="¿Qué estás pensando ahora mismo?"></textarea></label>
    <div id="reco-slot"></div>
    <div class="quick" style="margin-top:18px;justify-content:flex-end"><button class="btn" id="ck-save" ${ck.emo ? '' : 'disabled style="opacity:.5"'}>Guardar check-in</button></div>`;
}
function bindCheckin(root, after) {
  const paintReco = () => {
    const E = EMOTIONS[ck.emo]; const slot = $('#reco-slot', root);
    if (!E) return slot.innerHTML = '';
    const G = GAMES[E.game];
    slot.innerHTML = `<div class="reco">${moodSignal(ck.emo)}<div style="flex:1"><b>Recomendado: ${G.name}</b><p style="font-size:13px;color:var(--tx2)">${E.why}</p></div><a class="btn sm ghost" href="#zen/gimnasio/${ck.emo}" data-close>Ver juegos</a></div>`;
  };
  $('#emo-grid', root).addEventListener('click', e => {
    const b = e.target.closest('[data-emo]'); if (!b) return;
    ck.emo = b.dataset.emo; $$('.emo', root).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); Sound.tick(520 + Object.keys(EMOTIONS).indexOf(ck.emo) * 30);
    const s = $('#ck-save', root); s.disabled = false; s.style.opacity = ''; paintReco();
  });
  $('#int', root).addEventListener('input', e => { ck.int = +e.target.value; $('#int-v', root).textContent = ck.int + '/10'; });
  $('#ctx', root).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; ck.ctx = b.dataset.k; $$('#ctx button', root).forEach(x => x.classList.toggle('on', x === b)); });
  $('#trig', root).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const t = b.textContent; ck.trig = ck.trig.includes(t) ? ck.trig.filter(x => x !== t) : [...ck.trig, t]; b.classList.toggle('on'); });
  $('#ck-save', root).addEventListener('click', () => {
    if (!ck.emo) return;
    store.d.emotions.push({ id: uid(), ts: Date.now(), emo: ck.emo, int: ck.int, ctx: ck.ctx, trig: ck.trig, note: $('#ck-note', root).value.trim() });
    store.save(); const E = EMOTIONS[ck.emo]; Sound.chime(E.v > 0 ? 659.25 : 440);
    toast('Check-in guardado');
    const neg = E.v < 0 && ck.int >= 6, game = E.game;
    Object.assign(ck, { emo: null, int: 5, trig: [] });
    after?.();
    if (neg) setTimeout(() => { location.hash = '#zen/' + game; }, 500);
  });
  paintReco();
}
function emociones() {
  const em = [...store.d.emotions].sort((a, b) => b.ts - a.ts);
  const last30 = em.filter(e => Date.now() - e.ts < 30 * 864e5);
  const counts = groupBy(last30.map(e => ({ ...e, pnl: 1 })), e => e.emo).sort((a, b) => b.n - a.n);
  const pos = last30.filter(e => EMOTIONS[e.emo]?.v > 0).length, neg = last30.filter(e => EMOTIONS[e.emo]?.v < 0).length;
  const trig = {}; last30.forEach(e => e.trig?.forEach(t => (trig[t] = (trig[t] || 0) + 1)));
  const trigs = Object.entries(trig).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const zenMin = store.d.zen.filter(z => Date.now() - z.ts < 7 * 864e5).reduce((s, z) => s + z.sec, 0) / 60;
  // relación emoción-resultado de las operaciones
  const emoAfter = groupBy(trades(), t => t.emoAfter).sort((a, b) => a.net - b.net);
  // línea de valencia (14 días)
  const val = Array.from({ length: 14 }, (_, i) => { const k = dayKey(Date.now() - (13 - i) * 864e5); const d = em.filter(e => dayKey(e.ts) === k);
    return d.length ? d.reduce((s, e) => s + (EMOTIONS[e.emo]?.v || 0) * e.int, 0) / d.length : 0; });
  return `<div class="head"><div><p class="eyebrow">Registro emocional</p><h1 class="h1">Tu <em>mente</em> hoy</h1><p class="lead">El 50% del sistema. Nombrar lo que sientes antes de operar reduce su poder sobre la decisión.</p></div></div>
  <section class="grid g3" style="margin-bottom:18px">
    <div class="card span2 glow"><div class="h2">¿Cómo te sientes ahora?</div><div style="margin-top:16px" id="ck-root">${checkinForm()}</div></div>
    <div class="grid" style="align-content:start">
      ${kpiCard('Check-ins · 30 días', last30.length, `${pos} positivos · ${neg} negativos`)}
      ${kpiCard('Minutos zen · 7 días', Math.round(zenMin), 'tiempo en la Zona Zen')}
      <div class="card"><div class="h2">Tono emocional <small>14 días</small></div>${sparkline(val.map(v => v + 10), '#3d8bff').replace('class="spark"', 'class="chart" style="height:90px;margin-top:10px"')}
        <div class="scale"><span>hace 2 semanas</span><span>hoy</span></div></div>
    </div>
  </section>
  <section class="grid g3">
    <div class="card"><div class="h2">Más frecuentes <small>30 días</small></div><div style="margin-top:14px">${hbars(counts, { label: g => moodLabel(g.k), fmt: g => g.n + '×', color: g => EMOTIONS[g.k]?.c })}</div>
      <div class="h2" style="margin-top:22px">Disparadores</div><div style="margin-top:12px">${trigs.length ? hbars(trigs.map(([k, n]) => ({ k, net: n })), { fmt: g => g.net + '×', color: () => 'var(--b)' }) : '<p class="mut">Marca disparadores en tus check-ins.</p>'}</div></div>
    <div class="card"><div class="h2">Cómo sales de las operaciones</div><p class="mut" style="font-size:12.5px;margin-top:4px">P/L acumulado según la emoción con que cerraste</p>
      <div style="margin-top:14px">${hbars(emoAfter, { label: g => moodLabel(g.k), color: g => EMOTIONS[g.k]?.c })}</div></div>
    <div class="card"><div class="h2">Historial</div><div class="feed" style="margin-top:14px">${em.length ? em.slice(0, 40).map(e => { const E = EMOTIONS[e.emo] || {}; return `<div class="feed-item" style="--c:${E.c}">
      <span class="e">${moodSignal(e.emo)}</span><div><b>${moodLabel(e.emo)}</b> <span class="mut" style="font-size:11px">· ${esc(e.ctx)}</span><p>${esc(e.note) || esc(e.trig?.join(', '))}</p></div>
      <div style="text-align:right"><div class="intens">${Array.from({ length: 10 }, (_, i) => `<i class="${i < e.int ? 'f' : ''}"></i>`).join('')}</div><span class="mut mono" style="font-size:10.5px">${new Date(e.ts).toLocaleString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span></div></div>`; }).join('')
      : '<p class="mut">Aún no hay registros.</p>'}</div></div>
  </section>`;
}
bind.emociones = root => bindCheckin($('#ck-root', root), rerender);

/* ---------------- ZONA ZEN ---------------- */
let zenMood = null;
const gameCoverArt = {
  tones: '<i></i><i></i><i></i><i></i><i></i>',
  circuit: '<i></i><i></i><i></i>',
  plan: '<i></i><i></i><i></i><i></i><i></i><i></i>',
};
function gameCover(id) {
  const game = GAMES[id];
  if (game.art) return `<div class="art game-cover eg-cover" style="--eg-accent:${game.color};--eg-surface:${game.surface}" aria-hidden="true"><div class="cover-design">${game.art}</div></div>`;
  return Object.hasOwn(gameCoverArt, id)
    ? `<div class="art game-cover cover-${id}" aria-hidden="true"><div class="cover-design">${gameCoverArt[id]}</div></div>`
    : `<div class="art" aria-hidden="true"><span>${game.icon}</span></div>`;
}
function gymEntrance(mood) {
  const emotion = Object.hasOwn(EMOTIONS, mood) ? EMOTIONS[mood] : null;
  const related = emotion ? [...new Set([emotion.game, ...Object.keys(GAMES).filter(id => GAMES[id].for.includes(mood))])] : [];
  const moodLinks = moods => moods.map(id => `<a class="emo" href="#zen/gimnasio/${id}">${moodSignal(id)}<span>${moodLabel(id)}</span><span aria-hidden="true">›</span></a>`).join('');
  return `<div class="head"><div><p class="eyebrow">Gym del Trading</p><h1 class="h1">${emotion ? 'Juegos sugeridos' : '¿Cómo te sientes?'}</h1><p class="lead">${emotion ? moodLabel(mood) : 'Elige la emoción que mejor describe este momento.'}</p></div>
    <a class="btn ghost" href="${emotion ? '#zen/gimnasio' : '#inicio'}">${emotion ? 'Cambiar emoción' : 'Volver a Inicio'}</a></div>
    ${emotion ? `<div class="games">${related.map(id => {
      const game = GAMES[id];
      return `<article class="card gym-home-card gym-suggested">${game.art || Object.hasOwn(gameCoverArt, id) ? gameCover(id) : `<span class="gym-game-icon" aria-hidden="true">${game.icon}</span>`}<h2 class="h2">${game.name}</h2>
      <p>${id === emotion.game ? emotion.why : game.desc}</p><div><button type="button" class="btn" data-play="${id}">Jugar a ${game.name}</button></div></article>`;
    }).join('')}</div><div class="quick"><a class="btn ghost" href="#zen">Ver todos los juegos</a></div>` :
    `<div class="card"><div class="gym-moods">${moodLinks(featuredMoods)}</div><details class="eg-more-moods"><summary>Ver más emociones</summary><div class="gym-moods">${moodLinks(Object.keys(EMOTIONS).filter(id => !featuredMoods.includes(id)))}</div></details></div>`}`;
}
function zen() {
  const sub = location.hash.split('/')[1];
  if (sub === 'gimnasio') return gymEntrance(location.hash.split('/')[2]);
  if (appReady && $('#modal').hidden && Object.hasOwn(GAMES, sub)) setTimeout(() => launchGame(sub), 30);
  const reco = zenMood ? EMOTIONS[zenMood].game : null;
  return `<div class="head"><div><p class="eyebrow">Zona Zen</p><h1 class="h1">Baja <em>revoluciones</em></h1><p class="lead">Juegos cortos, sin presión y sin dinero en juego, pensados para soltar la tensión que deja el mercado. Dile cómo estás y te sugerimos uno.</p></div></div>
  <div class="card" style="margin-bottom:18px"><div class="h2">¿Qué sientes ahora?</div><div class="tri" id="zen-mood" style="margin-top:12px">${Object.keys(EMOTIONS).map(k => `<button class="chip ${zenMood === k ? 'on' : ''}" data-k="${k}">${moodSignal(k)} ${moodLabel(k)}</button>`).join('')}</div>
    ${reco ? `<div class="reco"><span class="big">${GAMES[reco].icon}</span><div style="flex:1"><b>Para ${EMOTIONS[zenMood].n.toLowerCase()}: ${GAMES[reco].name}</b><p style="font-size:13px;color:var(--tx2)">${EMOTIONS[zenMood].why}</p></div><button class="btn sm" data-play="${reco}">Jugar</button></div>` : ''}</div>
  <div class="games">${Object.entries(GAMES).map(([k, g]) => `<div class="card game-card ${reco === k ? 'glow' : ''}" data-play="${k}" style="--c:${g.color}" tabindex="0" role="button" aria-label="Jugar ${g.name}">
    ${gameCover(k)}<h3>${g.name}</h3><p>${g.desc}</p><p class="science">${g.science}</p>
    <div class="for">${g.for.map(f => `<span>${moodSignal(f)} ${moodLabel(f)}</span>`).join('')}<span>⏱ ${g.time}</span></div></div>`).join('')}</div>
  <p class="science" style="margin-top:24px;max-width:80ch">Estos juegos son herramientas de regulación, no terapia. La idea es simple: cortar el impulso, bajar la activación y volver al gráfico con la cabeza fría. Si la ansiedad es frecuente o intensa, habla con un profesional.</p>`;
}
bind.zen = root => {
  $('#zen-mood', root)?.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { zenMood = zenMood === b.dataset.k ? null : b.dataset.k; rerender(); } });
  root.addEventListener('click', e => { const p = e.target.closest('[data-play]'); if (p) launchGame(p.dataset.play); });
  root.addEventListener('keydown', e => { const p = e.target.closest('[data-play]'); if (p?.getAttribute('role') === 'button' && e.key === 'Enter') launchGame(p.dataset.play); });
};
let activeGame = null;
function launchGame(id) {
  if (!appReady || activeGame || !Object.hasOwn(GAMES, id)) return;
  const g = GAMES[id], t0 = Date.now();
  const [, routePart, routeMood] = location.hash.split('/');
  const latest = lastEmotion();
  const mood = (routePart === 'gimnasio' ? routeMood : zenMood) ||
    (Number.isFinite(latest?.ts) && Math.abs(latest.ts)<=8.64e15 && Rank.day(latest.ts) === Rank.day(t0) ? latest.emo : null);
  const suggested = !!(mood && Object.hasOwn(EMOTIONS,mood) && (EMOTIONS[mood].game === id || g.for.includes(mood)));
  const state = rankState;
  const session = syncRank().then(ok => {
    if (ok && state === rankState) return Account.startRankGame(state.owner, id, suggested ? mood : null);
    return null;
  }).catch(() => null);
  const st = document.createElement('div'); st.className = g.art ? 'stage has-emotion-stage' : 'stage';
  st.innerHTML = `<div class="stage-top"><span style="font-size:26px">${g.icon}</span><h2>${g.name}</h2><div class="meta"><span id="g-meta"></span>
    <button class="chip" type="button" data-sound-toggle data-sound-icon aria-label="Sonido de la app" aria-pressed="${Sound.on}">♪</button><button class="btn sm ghost" id="g-close">Terminar ✕</button></div></div><div class="stage-body" id="g-body"></div>`;
  const trigger = document.activeElement;
  document.body.appendChild(st); document.body.style.overflow = 'hidden';
  const meta = txt => ($('#g-meta', st).textContent = txt);
  const body = $('#g-body', st);
  const cleanup = g.start(body, meta) || (() => {});
  const progressEvents = new AbortController(), eventOptions = {capture:true,signal:progressEvents.signal};
  let lastVisible = null, activeMs = 0, engaged = false;
  function updatePlayTime(){
    const now=performance.now();
    if(lastVisible!==null)activeMs+=now-lastVisible;
    lastVisible=engaged&&!document.hidden?now:null;
  }
  function interact(){engaged=true;updatePlayTime();}
  body.addEventListener('pointerdown',interact,eventOptions);
  st.addEventListener('keydown',event=>{
    if(body.contains(event.target)||['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(event.key))interact();
  },eventOptions);
  document.addEventListener('visibilitychange',updatePlayTime,eventOptions);
  activeGame = { close };
  syncSoundBtn();
  function close() {
    updatePlayTime();
    progressEvents.abort();
    cleanup(); st.remove(); document.body.style.overflow = ''; activeGame = null;
    if (g.art && trigger?.isConnected) trigger.focus({ preventScroll: true });
    const sec = Math.round((Date.now() - t0) / 1000);
    if (appReady && sec >= 20) {
      store.d.zen.push({ts:Date.now(),game:id,sec});
      store.save();toast('Pausa guardada');
      if (activeMs >= 20000) finishRankGame(state, session);
    }
    if (Object.hasOwn(GAMES, location.hash.split('/')[1]) && location.hash.startsWith('#zen/')) history.replaceState(null, '', '#zen');
    checkPresence();
    syncMenuSound();
  }
  $('#g-close', st).onclick = close;
  st.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
}

async function finishRankGame(state, pendingSession) {
  try {
    const id = await pendingSession;
    if (!id || state !== rankState) return;
    let finished = await Account.finishRankGame(id);
    if (!finished) {
      await new Promise(resolve => setTimeout(resolve, 2500));
      if (state !== rankState) return;
      finished = await Account.finishRankGame(id);
    }
    if (finished && state === rankState) syncRank();
  } catch {
    if (state === rankState) toast('Pausa guardada. No se pudieron sincronizar los puntos.');
  }
}

/* ---------------- Acciones globales ---------------- */
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a || a.tagName === 'INPUT') return;
  const act = a.dataset.act;
  if (act === 'new-trade') openTradeForm();
  if (act === 'checkin') openModal(`<p class="eyebrow">Check-in emocional</p><h2 class="h1" id="modal-title" style="font-size:44px">¿Cómo <em>estás</em>?</h2><div style="margin-top:14px" id="ck-m">${checkinForm(true)}</div>`,
    r => bindCheckin($('#ck-m', r), () => { closeModal(); rerender(); }));
  if (act === 'export') exportCSV();
  if (act === 'backup') download(`freedom-system-copia-${todayISO()}.json`, JSON.stringify(store.d, null, 2), 'application/json');
});
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
function exportCSV() {
  const cols = ['date', 'time', 'symbol', 'side', 'setup', 'entry', 'exit', 'stop', 'qty', 'mult', 'fees', 'pnl', 'r', 'emoBefore', 'emoAfter', 'plan', 'notes'];
  const rows = trades().map(t => cols.map(c => { const v = t[c] ?? ''; return /[",;\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v; }).join(','));
  download(`operaciones-${todayISO()}.csv`, '﻿' + [cols.join(','), ...rows].join('\n'), 'text/csv');
}
let menuPageHidden = false;
function syncMenuSound() {
  const hidden = menuPageHidden || document.hidden;
  Sound.menu(appReady && !hidden && Sound.on && !activeGame && $('#modal').hidden, hidden || !appReady);
}
function syncSoundBtn() {
  for (const button of $$('[data-sound-toggle]')) {
    button.setAttribute('aria-pressed', String(Sound.on));
    button.textContent = button.hasAttribute('data-sound-icon') ? (Sound.on ? '♪' : '♪̸') : (Sound.on ? '♪ Sonido' : '♪ Silencio');
  }
  syncMenuSound();
}
document.addEventListener('click', event => {
  if (!appReady || !event.target.closest('[data-sound-toggle]')) return;
  store.d.settings.sound = !Sound.on;
  store.save();
  Sound.resumeMenu(true);
  syncSoundBtn();
});
function resumeMenuOnReturn() {
  if (appReady && !document.hidden) Sound.resumeMenu();
  syncMenuSound();
}
document.addEventListener('visibilitychange', resumeMenuOnReturn);
window.addEventListener('pagehide', () => { menuPageHidden = true; syncMenuSound(); });
window.addEventListener('pageshow', () => { menuPageHidden = false; resumeMenuOnReturn(); });

/* ---------------- Datos de ejemplo ---------------- */
function legacyExamples(anchor) {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pick = a => a[Math.floor(rnd() * a.length)];
  const syms = [['NQ', 20, 18500], ['ES', 50, 5900], ['EURUSD', 100000, 1.08], ['BTC', 1, 96000], ['GC', 100, 2650]];
  const setups = ['Ruptura', 'Pullback', 'Reversión', 'Rango', 'Tendencia'];
  const goodE = ['calma', 'enfoque', 'confianza'], badE = ['fomo', 'ira', 'ansiedad', 'euforia', 'aburrimiento', 'miedo'];
  const out = [], emos = [];
  for (let d = 62; d >= 0; d--) {
    const day = new Date(anchor - d * 864e5); if ([0, 6].includes(day.getDay())) continue;
    const n = 1 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const [sym, mult, px] = pick(syms), bad = rnd() < .32, emo = bad ? pick(badE) : pick(goodE), plan = bad ? rnd() < .35 : rnd() < .92;
      const setup = pick(setups), side = rnd() < .55 ? 'long' : 'short';
      let edge = (bad ? -.22 : .14) + (setup === 'Pullback' ? .1 : setup === 'Reversión' ? -.08 : 0) + (day.getDay() === 1 ? -.1 : 0);
      const win = rnd() < .5 + edge, riskPts = px * (.0015 + rnd() * .002), qty = sym === 'BTC' ? .5 : sym === 'EURUSD' ? 1 : 1;
      const rMul = win ? .6 + rnd() * 2.2 : -(bad ? .9 + rnd() * .9 : .6 + rnd() * .45);
      const dir = side === 'long' ? 1 : -1, entry = +(px * (1 + (rnd() - .5) * .02)).toFixed(px < 10 ? 5 : 2);
      const exit = +(entry + dir * rMul * riskPts).toFixed(px < 10 ? 5 : 2), stop = +(entry - dir * riskPts).toFixed(px < 10 ? 5 : 2);
      const fees = sym === 'BTC' ? 6 : 4.5, pnl = +((exit - entry) * dir * qty * mult - fees).toFixed(2);
      const hh = 8 + Math.floor(rnd() * 8), mm = Math.floor(rnd() * 60);
      const date = dayKey(day), time = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
      const after = pnl < 0 ? (bad ? pick(['ira', 'frustracion', 'ansiedad']) : pick(['calma', 'frustracion', 'duda'])) : pick(['calma', 'confianza', 'euforia']);
      out.push({ id: uid(), date, time, symbol: sym, side, setup, entry, exit, stop, qty, mult, fees, pnl, r: pnl / (riskPts * qty * mult), emoBefore: emo, emoAfter: after, plan, notes: bad ? 'Entré sin confirmación.' : '' });
      if (i === 0) emos.push({ id: uid(), ts: new Date(`${date}T${String(hh - 1).padStart(2, '0')}:30`).getTime(), emo, int: bad ? 6 + Math.floor(rnd() * 4) : 3 + Math.floor(rnd() * 4), ctx: 'antes', trig: bad ? [pick(TRIGGERS)] : [], note: '' });
    }
  }
  return { trades: out, emotions: emos };
}

function removeLegacyExamples() {
  const data = store.d;
  if (data.legacyExamplesRemoved) return;
  const signature = row => JSON.stringify(Object.keys(row).filter(key => key !== 'id').sort().map(key => [key, row[key]]));
  const candidates = new Set(data.trades.filter(row => /^\d{4}-\d{2}-\d{2}$/.test(row.date)).map(row => row.date));
  const trades = new Set(data.trades.map(signature));
  const demoTrades = new Set(), demoEmotions = new Set();
  for (const date of candidates) {
    const anchor = new Date(date + 'T12:00:00');
    const offsets = anchor.getDay() === 5 ? [0, 1, 2] : [0];
    for (const offset of offsets) {
      const batch = legacyExamples(+anchor + offset * 864e5);
      const keys = batch.trades.map(signature);
      if (keys.filter(key => trades.has(key)).length < 3) continue;
      keys.forEach(key => demoTrades.add(key));
      batch.emotions.forEach(row => demoEmotions.add(signature(row)));
    }
  }
  data.trades = data.trades.filter(row => !demoTrades.has(signature(row)));
  data.emotions = data.emotions.filter(row => !demoEmotions.has(signature(row)));
  data.legacyExamplesRemoved = true;
  store.save();
}

/* ---------------- Inicio ---------------- */
let stopPushWelcome = null;
function startSignedInApp() {
  $('#app').hidden = false;
  removeLegacyExamples();
  syncSoundBtn();
  route();
  stopBoot = boot();
}

function showPushWelcome(user) {
  const dialog = $('#push-welcome');
  if (typeof dialog.showModal !== 'function') {
    startSignedInApp();
    return null;
  }
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const dismiss = () => { if (dialog.open) dialog.close(); };
  dialog.addEventListener('cancel', event => {
    if ($('[data-push-skip]', dialog).disabled) event.preventDefault();
  }, options);
  dialog.addEventListener('close', () => {
    controller.abort();
    if (accountUser !== user) return;
    store.d.pushWelcomeSeen = true;
    store.save();
    startSignedInApp();
  }, { ...options, once: true });
  $('[data-push-skip]', dialog).addEventListener('click', dismiss, options);
  dialog.showModal();
  ClassPush.bind(dialog, { onEnabled: dismiss });
  return () => {
    controller.abort();
    dismiss();
  };
}

Account.start(user => {
  if (user?.id === accountUser?.id && user) return;
  appReady = false;
  stopPushWelcome?.();
  stopBoot?.();
  closeModal();
  activeGame?.close();
  accountUser = user;
  renderedRoute = null;
  rankState = user ? { owner: user.id } : null;
  journalClasses = { rows: [], month: "", scheduler: false, error: false };
  presence = null;
  presencePending = false;
  presenceBusy = false;
  presenceError = false;
  presenceAttemptDay = '';
  store.use(user);
  $('#app').hidden = true;
  if (!user) {
    $('#view').innerHTML = '';
    document.body.classList.remove('booting');
    return;
  }
  if (user.user_metadata?.class_push_onboarding === true && !store.d.pushWelcomeSeen) {
    stopPushWelcome = showPushWelcome(user);
  } else startSignedInApp();
});
