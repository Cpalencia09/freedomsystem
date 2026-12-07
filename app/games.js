/* =====================================================================
   FREEDOM SYSTEM · ZONA ZEN — juegos de regulación emocional
   Cada juego: start(root, meta) → devuelve una función de limpieza.
   ===================================================================== */
'use strict';

function zenMeter(root, theme) {
  root.classList.add('has-zen-meter');
  root.insertAdjacentHTML('afterbegin', `<div class="zen-meter"><div class="round-hud hud-${theme}">
    <div class="round-hud-copy"><span data-meter-title></span><b><span data-meter-points>0</span> <small>PTS</small></b></div>
    <div class="round-hud-foot"><progress value="0" max="1" aria-label="Progreso del objetivo"></progress><span data-meter-detail></span></div>
  </div><div data-meter-reward role="status"></div></div>`);
  const meter=root.querySelector('.zen-meter'), points=meter.querySelector('[data-meter-points]'), progress=meter.querySelector('progress');
  const title=meter.querySelector('[data-meter-title]'), detail=meter.querySelector('[data-meter-detail]'), reward=meter.querySelector('[data-meter-reward]');
  return {
    update(score, goal, current, max, caption='') {
      points.textContent=score;title.textContent=goal;progress.max=max;progress.value=current;detail.textContent=caption;
    },
    celebrate(message, gained) {
      reward.innerHTML='<div class="round-reward"><span aria-hidden="true">✦</span><b></b><strong></strong></div>';
      reward.querySelector('b').textContent=message;reward.querySelector('strong').textContent='+'+gained+' pts';
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)points.animate?.([{scale:1.25},{scale:1}],220);
    },
    clear(){reward.textContent='';},
  };
}

const GAMES = {
/* ---------------------------------------------------------------------
   1 · RESPIRACIÓN RESONANTE
   --------------------------------------------------------------------- */
breath: {
  name: 'Respiración resonante', icon: '🫁', color: '#00ff41', time: '1–5 min',
  for: ['ansiedad', 'euforia', 'cansancio', 'confianza'],
  desc: 'Una esfera que crece y se encoge. Inhala con ella, exhala con ella. Tres ritmos según lo que necesites.',
  science: 'Respirar unas 6 veces por minuto sincroniza corazón y respiración y sube la variabilidad cardíaca, el marcador fisiológico de calma.',
  start(root, meta) {
    const MODES = {
      res:  { n: 'Resonante 6/min', steps: [['Inhala', 5.5, 1.9], ['Exhala', 5.5, 1]] },
      box:  { n: 'Caja 4·4·4·4',    steps: [['Inhala', 4, 1.9], ['Sostén', 4, 1.9], ['Exhala', 4, 1], ['Sostén', 4, 1]] },
      sigh: { n: 'Suspiro doble',   steps: [['Inhala', 2.5, 1.6], ['Un poco más', 1.2, 2], ['Exhala lento', 6, 1]] },
    };
    let mode = 'res', mins = 3, running = false, endAt, step = 0, cycles = 0, remaining = 180000, score = 0;
    root.innerHTML = `<div class="breath">
      <div class="seg" id="b-mode">${Object.entries(MODES).map(([k, m]) => `<button data-k="${k}" class="${k === mode ? 'on' : ''}">${m.n}</button>`).join('')}</div>
      <div class="orb-wrap"><div class="orb-ring"></div><div class="orb-ring r2"></div><div class="orb-ring r3"></div><div class="orb" id="orb"></div></div>
      <div><div class="breath-label" id="b-label">Ponte cómodo</div><div class="breath-count" id="b-count">PULSA EMPEZAR</div></div>
      <div class="quick"><div class="seg" id="b-min">${[1, 3, 5].map(m => `<button data-k="${m}" class="${m === mins ? 'on' : ''}">${m} min</button>`).join('')}</div>
      <button class="btn" id="b-go">Empezar</button><button class="btn sm ghost" id="b-reset">Reiniciar</button></div></div>`;
    const hud=zenMeter(root,'breath');
    const duration=()=>mins*60000;
    function show(left=remaining){hud.update(score,'Completa tu práctica',duration()-left,duration(),fmt(left/1000)+' restantes');}
    const orb = root.querySelector('#orb'), label = root.querySelector('#b-label'), count = root.querySelector('#b-count'), go = root.querySelector('#b-go');
    const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    let stepTimer, countTimer;
    function runStep() {
      const st = MODES[mode].steps[step];
      label.textContent = st[0];
      orb.style.setProperty('--dur', st[1] + 's'); orb.style.transform = `scale(${st[2]})`;
      if (st[0].startsWith('Inhala') || st[0] === 'Un poco más') Sound.swell(true, st[1]); else if (st[0].startsWith('Exhala')) Sound.swell(false, st[1]);
      stepTimer = setTimeout(() => {
        step = (step + 1) % MODES[mode].steps.length; if (step === 0) cycles++;
        if (Date.now() >= endAt) return finish();
        runStep();
      }, st[1] * 1000);
    }
    function finish() {
      stop(); remaining=0;score+=100;show();hud.celebrate('Práctica completada',100);
      label.textContent = 'Bien hecho'; count.textContent = `${cycles} CICLOS · VUELVE CUANDO QUIERAS`; Sound.chime(523.25);
      orb.style.setProperty('--dur', '2s'); orb.style.transform = 'scale(1.3)';
    }
    function stop() { running = false; clearTimeout(stepTimer); clearInterval(countTimer); go.textContent = 'Empezar'; }
    function start() {
      if(!remaining){remaining=duration();step=0;cycles=0;hud.clear();}
      running = true; endAt = Date.now() + remaining; go.textContent = 'Pausar';
      countTimer = setInterval(() => { const left = Math.max(0,endAt-Date.now()); if(!left){finish();return;} count.textContent = fmt(left/1000) + ' RESTANTES'; meta(`${cycles} ciclos`);show(left); }, 250);
      runStep();
    }
    function pause(){remaining=Math.max(1,endAt-Date.now());stop();go.textContent='Continuar';label.textContent='En pausa';orb.style.transform='scale(1)';show();}
    function reset(){stop();remaining=duration();step=0;cycles=0;hud.clear();label.textContent='Ponte cómodo';count.textContent='PULSA EMPEZAR';orb.style.transform='scale(1)';show();}
    go.onclick = () => (running ? pause() : start());
    root.querySelector('#b-reset').onclick=()=>{score=0;reset();};
    root.querySelector('#b-mode').onclick = e => { const b = e.target.closest('button'); if (!b) return; mode = b.dataset.k; root.querySelectorAll('#b-mode button').forEach(x => x.classList.toggle('on', x === b)); reset(); };
    root.querySelector('#b-min').onclick = e => { const b = e.target.closest('button'); if (!b) return; mins = +b.dataset.k; root.querySelectorAll('#b-min button').forEach(x => x.classList.toggle('on', x === b)); reset(); };
    const visibility=()=>{if(document.hidden&&running)pause();};
    document.addEventListener('visibilitychange',visibility);
    show();
    meta('');
    return ()=>{stop();document.removeEventListener('visibilitychange',visibility);};
  },
},

/* ---------------------------------------------------------------------
   2 · PLÁSTICO DE BURBUJAS
   --------------------------------------------------------------------- */
bubbles: {
  name: 'Plástico de burbujas', icon: '🫧', color: '#3d8bff', time: '1–3 min',
  for: ['ira', 'frustracion'],
  desc: 'Revienta burbujas con clic o arrastrando el dedo. Cuando acabas la hoja, llega otra. Nada más.',
  science: 'Una descarga física breve y concreta corta el impulso de «recuperar» al instante. Es un ritual para soltar, no una solución mágica.',
  start(root, meta) {
    const cols = innerWidth < 600 ? 7 : 10, rows = innerWidth < 600 ? 9 : 7;
    let popped = 0, sheets = 0, down = false, onSheet=0, score=0, timer;
    root.innerHTML = `<div style="display:grid;gap:14px;justify-items:center"><div class="wrap-grid" id="wg" style="--cols:${cols}"></div><p class="mut mono" style="font-size:12px">Mantén pulsado y arrastra para reventar varias seguidas</p></div>`;
    const wg = root.querySelector('#wg');
    const hud=zenMeter(root,'bubbles');
    const show=()=>hud.update(score,`Hoja ${sheets+1}`,onSheet,cols*rows,`${onSheet} de ${cols*rows} burbujas`);
    function sheet() {
      onSheet=0;hud.clear();show();
      wg.innerHTML = Array.from({ length: cols * rows }, () => '<button class="bub" aria-label="Burbuja"></button>').join('');
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)wg.animate([{ opacity: 0, transform: 'translateY(12px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 350, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    function pop(b) {
      if (!b || !b.classList.contains('bub') || b.classList.contains('pop')) return;
      b.classList.add('pop'); popped++;onSheet++;score+=5;Sound.pop();navigator.vibrate?.(8);
      meta(`${popped} reventadas · hoja ${sheets + 1}`);
      if(onSheet===cols*rows){score+=50;show();hud.celebrate('Hoja completada',50);sheets++;Sound.chime(659.25);timer=setTimeout(sheet,1400);}
      else show();
    }
    wg.addEventListener('pointerdown', e => { down = true; pop(e.target.closest('.bub')); });
    wg.addEventListener('pointermove', e => { if (down) pop(document.elementFromPoint(e.clientX, e.clientY)?.closest('.bub')); });
    wg.addEventListener('click',e=>{if(e.detail===0)pop(e.target.closest('.bub'));});
    const up = () => (down = false); addEventListener('pointerup', up);addEventListener('pointercancel', up);
    sheet(); meta('0 reventadas');
    return ()=>{clearTimeout(timer);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);};
  },
},

/* ---------------------------------------------------------------------
   3 · JARDÍN ZEN
   --------------------------------------------------------------------- */
zen: {
  name: 'Jardín zen', icon: '🪨', color: '#ffd23d', time: 'libre',
  for: ['fomo', 'calma', 'euforia'],
  desc: 'Pasa el rastrillo por la arena y coloca piedras. Si vas rápido, el surco se rompe: la gracia es ir despacio.',
  science: 'Una tarea lenta y repetitiva con atención plena hace justo lo contrario que el FOMO: te obliga a esperar y a no perseguir.',
  start(root, meta) {
    root.innerHTML = `<div style="display:grid;gap:12px;justify-items:center;width:100%">
      <canvas id="zc"></canvas>
      <div class="quick"><div class="seg" id="z-tool"><button data-k="rake" class="on">🪮 Rastrillo</button><button data-k="stone">🪨 Piedra</button></div>
      <button class="btn sm ghost" id="z-clear">Alisar arena</button></div></div>`;
    const cv = root.querySelector('#zc'), cx = cv.getContext('2d');
    const hud=zenMeter(root,'garden');
    const DPR = Math.min(devicePixelRatio || 1, 2);
    const W = Math.max(200,Math.min(innerWidth - 40, 980)), H = Math.max(180,Math.min(innerHeight - 330, 520));
    cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cx.scale(DPR, DPR);
    let tool = 'rake', last = null, strokes = 0, stones = [], score=0, goal=0, distance=0;
    const tasks=[
      ['Dibuja tres surcos',()=>strokes,3],
      ['Coloca dos piedras',()=>stones.length,2],
    ];
    function show(){
      const task=tasks[goal];
      hud.update(score,task?task[0]:'Jardín completo',task?task[1]():2,task?task[2]:2,`${strokes} surcos · ${stones.length} piedras`);
    }
    function update(){
      while(tasks[goal]&&tasks[goal][1]()>=tasks[goal][2]){
        const title=goal===0?'Surcos completados':'Jardín completado';
        score+=100;goal++;hud.celebrate(title,100);
      }
      show();
    }
    // textura de arena
    const sand = document.createElement('canvas'); sand.width = W; sand.height = H;
    const sx = sand.getContext('2d');
    function paintSand() {
      const g = sx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#e9dcc0'); g.addColorStop(1, '#d6c6a3');
      sx.fillStyle = g; sx.fillRect(0, 0, W, H);
      const id = sx.getImageData(0, 0, W, H), d = id.data;
      for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 22; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
      sx.putImageData(id, 0, 0);
      // surcos horizontales de base
      for (let y = 14; y < H; y += 14) groove(sx, [[0, y], [W, y]], 1, .5);
    }
    function groove(c, pts, tines = 5, alpha = 1, gap = 7) {
      for (let k = 0; k < tines; k++) {
        const o = (k - (tines - 1) / 2) * gap;
        for (const [col, dy, w] of [['rgba(120,95,60,' + .35 * alpha + ')', 0, 2.6], ['rgba(255,250,235,' + .55 * alpha + ')', 1.6, 1.2]]) {
          c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath();
          pts.forEach(([x, y], i) => { const [nx, ny] = norm(pts, i); const px = x + nx * o, py = y + ny * o + dy; i ? c.lineTo(px, py) : c.moveTo(px, py); });
          c.stroke();
        }
      }
    }
    function norm(pts, i) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; }
    function stone(x, y, r) {
      // ondas alrededor
      for (let k = 1; k <= 4; k++) { sx.beginPath(); sx.ellipse(x, y, r + k * 10, (r + k * 10) * .8, 0, 0, 7); sx.strokeStyle = 'rgba(120,95,60,.32)'; sx.lineWidth = 2.4; sx.stroke();
        sx.beginPath(); sx.ellipse(x, y + 1.5, r + k * 10, (r + k * 10) * .8, 0, 0, 7); sx.strokeStyle = 'rgba(255,250,235,.5)'; sx.lineWidth = 1.1; sx.stroke(); }
      stones.push({ x, y, r });
    }
    function drawStones() {
      for (const s of stones) {
        cx.save(); cx.shadowColor = 'rgba(0,0,0,.35)'; cx.shadowBlur = 14; cx.shadowOffsetY = 6;
        const g = cx.createRadialGradient(s.x - s.r * .35, s.y - s.r * .4, s.r * .1, s.x, s.y, s.r);
        g.addColorStop(0, '#9aa39b'); g.addColorStop(.6, '#4d5650'); g.addColorStop(1, '#262c28');
        cx.fillStyle = g; cx.beginPath(); cx.ellipse(s.x, s.y, s.r, s.r * .8, .3, 0, 7); cx.fill(); cx.restore();
      }
    }
    function render() { cx.drawImage(sand, 0, 0); drawStones(); }
    paintSand(); render();
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height]; };
    let path = [];
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId);
      const p = pos(e);
      if (tool === 'stone') { stone(p[0], p[1], 16 + Math.random() * 18); render(); update();Sound.tick(220); return; }
      last = p; path = [p];distance=0;
    });
    cv.addEventListener('pointermove', e => {
      if (!last || tool !== 'rake') return;
      const p = pos(e), dist = Math.hypot(p[0] - last[0], p[1] - last[1]);
      if (dist < 4) return;
      distance+=dist;
      // ir despacio: si el trazo es rápido, el surco sale débil
      const speed = Math.max(.4, Math.min(1, 30 / dist));
      path.push(p); if (path.length > 3) path.shift();
      sx.globalCompositeOperation = 'source-over';
      groove(sx, path, 5, speed); render(); last = p;
    });
    const end = () => { if(last&&distance>=20){strokes++;update();meta(`${strokes} surcos · ${stones.length} piedras`);}last=null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    root.querySelector('#z-tool').onclick = e => { const b = e.target.closest('button'); if (!b) return; tool = b.dataset.k; root.querySelectorAll('#z-tool button').forEach(x => x.classList.toggle('on', x === b)); };
    root.querySelector('#z-clear').onclick = () => { stones=[];strokes=0;goal=0;score=0;last=null;hud.clear();show();paintSand();if(!matchMedia('(prefers-reduced-motion: reduce)').matches)cv.animate([{opacity:.5},{opacity:1}],400);render();meta('');Sound.swell(false,1.2); };
    show();
    meta('Arrastra despacio');
  },
},

/* ---------------------------------------------------------------------
   4 · BLOQUES DE FLUJO (bloques que caen, en modo relajado)
   --------------------------------------------------------------------- */
flow: {
  name: 'Bloques de flujo', icon: '🧩', color: '#22d3ee', time: '3–10 min',
  for: ['aburrimiento', 'enfoque', 'frustracion'],
  desc: 'Encaja piezas que caen despacio. Sin «game over»: si se llena, el tablero se vacía con suavidad y sigues.',
  science: 'Un reto moderado induce estado de flujo. En un estudio de la Univ. de California, un juego de bloques que caen redujo el estrés de una espera angustiosa.',
  start(root, meta) {
    const C = 10, R = 20;
    const SHAPES = [[[1, 1, 1, 1]], [[1, 1], [1, 1]], [[0, 1, 0], [1, 1, 1]], [[1, 0, 0], [1, 1, 1]], [[0, 0, 1], [1, 1, 1]], [[0, 1, 1], [1, 1, 0]], [[1, 1, 0], [0, 1, 1]]];
    const COL = ['#00ff41', '#3d8bff', '#22d3ee', '#7dffa0', '#b06bff', '#ffd23d', '#ff4fd8'];
    const cell = Math.max(12,Math.floor(Math.min((innerHeight - 325) / R, (innerWidth - 60) / (C + 5), 30)));
    root.innerHTML = `<div style="display:flex;gap:22px;align-items:flex-start;flex-wrap:wrap;justify-content:center">
      <canvas id="fc"></canvas><div style="display:grid;gap:14px;min-width:120px">
      <div class="card kpi" style="padding:14px"><label>Líneas</label><span class="v" id="f-lines">0</span></div>
      <div class="card" style="padding:14px"><label class="mono mut" style="font-size:10px;letter-spacing:.2em">SIGUIENTE</label><canvas id="fn"></canvas></div>
      <p class="mut" style="font-size:12px;max-width:150px">← → mover · ↑ girar · ↓ bajar · espacio soltar</p></div></div>
      <div class="pad"><button data-k="L">◀</button><button data-k="U">⟳</button><button data-k="D">▼</button><button data-k="R">▶</button><button data-k="S">⤓</button></div>`;
    const cv = root.querySelector('#fc'), cx = cv.getContext('2d'), nv = root.querySelector('#fn'), nx = nv.getContext('2d');
    const hud=zenMeter(root,'flow');
    let score=0, clearedGoal=0;
    const show=()=>hud.update(score,`Objetivo ${clearedGoal+1} · limpia 5 líneas`,lines-clearedGoal*5,5,`${lines} líneas`);
    const DPR = Math.min(devicePixelRatio || 1, 2);
    cv.width = C * cell * DPR; cv.height = R * cell * DPR; cv.style.width = C * cell + 'px'; cv.style.height = R * cell + 'px'; cx.scale(DPR, DPR);
    nv.width = 4 * cell * DPR; nv.height = 3 * cell * DPR; nv.style.width = 4 * cell + 'px'; nv.style.height = 3 * cell + 'px'; nx.scale(DPR, DPR);
    let board = Array.from({ length: R }, () => Array(C).fill(0)), lines = 0, piece, next = rand(), dropT = 0, lastT = performance.now(), raf, clearing = null;
    function rand() { const i = Math.floor(Math.random() * SHAPES.length); return { m: SHAPES[i].map(r => [...r]), c: i + 1 }; }
    function spawn() { piece = { ...next, x: Math.floor((C - next.m[0].length) / 2), y: 0 }; next = rand(); if (hit(piece.m, piece.x, piece.y)) softReset(); drawNext(); }
    function hit(m, x, y) { return m.some((r, j) => r.some((v, i) => v && (x + i < 0 || x + i >= C || y + j >= R || (y + j >= 0 && board[y + j][x + i])))); }
    function rot(m) { return m[0].map((_, i) => m.map(r => r[i]).reverse()); }
    function lock() {
      piece.m.forEach((r, j) => r.forEach((v, i) => { if (v && piece.y + j >= 0) board[piece.y + j][piece.x + i] = piece.c; }));
      const full = board.map((r, i) => (r.every(Boolean) ? i : -1)).filter(i => i >= 0);
      if (full.length) { clearing = { rows: full, t: 0 }; Sound.chime(523.25 + full.length * 60); } else { Sound.tick(300); spawn(); }
    }
    function softReset() { // sin derrota: el tablero se disuelve
      clearing = { rows: board.map((_, i) => i), t: 0, reset: true };
    }
    function move(dx, dy) { if (!piece || clearing) return false; if (!hit(piece.m, piece.x + dx, piece.y + dy)) { piece.x += dx; piece.y += dy; return true; } if (dy) lock(); return false; }
    function turn() { if (!piece || clearing) return; const m = rot(piece.m); for (const k of [0, -1, 1, -2, 2]) if (!hit(m, piece.x + k, piece.y)) { piece.m = m; piece.x += k; Sound.tick(800); return; } }
    function hard() { if (!piece || clearing) return; while (move(0, 1)); }
    function block(c, x, y, s, col, a = 1) {
      c.globalAlpha = a; const g = c.createLinearGradient(x, y, x + s, y + s); g.addColorStop(0, col); g.addColorStop(1, col + '88');
      c.fillStyle = g; c.beginPath(); c.roundRect(x + 1.5, y + 1.5, s - 3, s - 3, 5); c.fill();
      c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x + 4, y + 4, s - 8, 3); c.globalAlpha = 1;
    }
    function draw() {
      cx.fillStyle = '#020f06'; cx.fillRect(0, 0, C * cell, R * cell);
      cx.strokeStyle = 'rgba(0,255,65,.05)';
      for (let i = 1; i < C; i++) { cx.beginPath(); cx.moveTo(i * cell, 0); cx.lineTo(i * cell, R * cell); cx.stroke(); }
      for (let j = 1; j < R; j++) { cx.beginPath(); cx.moveTo(0, j * cell); cx.lineTo(C * cell, j * cell); cx.stroke(); }
      board.forEach((r, j) => r.forEach((v, i) => { if (!v) return; let a = 1; if (clearing?.rows.includes(j)) a = 1 - clearing.t; block(cx, i * cell, j * cell, cell, COL[v - 1], a); }));
      if (piece && !clearing) {
        let gy = piece.y; while (!hit(piece.m, piece.x, gy + 1)) gy++;
        piece.m.forEach((r, j) => r.forEach((v, i) => v && block(cx, (piece.x + i) * cell, (gy + j) * cell, cell, COL[piece.c - 1], .16)));
        piece.m.forEach((r, j) => r.forEach((v, i) => v && block(cx, (piece.x + i) * cell, (piece.y + j) * cell, cell, COL[piece.c - 1])));
      }
    }
    function drawNext() { nx.clearRect(0, 0, nv.width, nv.height); const s = cell * .8; next.m.forEach((r, j) => r.forEach((v, i) => v && block(nx, i * s + 6, j * s + 6, s, COL[next.c - 1]))); }
    function loop(t) {
      const dt = t - lastT; lastT = t;
      if (clearing) {
        clearing.t += dt / (clearing.reset ? 900 : 320);
        if (clearing.t >= 1) {
          if (clearing.reset) { board = board.map(() => Array(C).fill(0)); meta('Tablero lleno · respira, empezamos limpio'); }
          else {
            board=board.filter((_, i)=>!clearing.rows.includes(i));while(board.length<R)board.unshift(Array(C).fill(0));
            const count=clearing.rows.length;
            lines+=count;let earned=count*100+Math.max(0,count-1)*50;
            const newGoal=Math.floor(lines/5), reached=newGoal>clearedGoal;
            if(reached){earned+=(newGoal-clearedGoal)*200;clearedGoal=newGoal;}
            score+=earned;show();hud.celebrate(reached?'Objetivo de líneas cumplido':count>1?`Combo de ${count} líneas`:'Línea liberada',earned);
            root.querySelector('#f-lines').textContent=lines;meta(`${lines} líneas`);
          }
          clearing = null; spawn();
        }
      } else {
        dropT += dt; const speed = Math.max(380, 900 - lines * 12); // siempre tranquilo
        if (dropT > speed) { dropT = 0; move(0, 1); }
      }
      draw(); raf = requestAnimationFrame(loop);
    }
    const key = e => {
      const k = { ArrowLeft: 'L', ArrowRight: 'R', ArrowDown: 'D', ArrowUp: 'U', ' ': 'S' }[e.key]; if (!k) return; e.preventDefault(); act(k);
    };
    function act(k) { if (k === 'L') move(-1, 0); if (k === 'R') move(1, 0); if (k === 'D') { move(0, 1); dropT = 0; } if (k === 'U') turn(); if (k === 'S') hard(); }
    addEventListener('keydown', key);
    root.querySelector('.pad').addEventListener('pointerdown', e => { const b = e.target.closest('[data-k]'); if (b) { e.preventDefault(); act(b.dataset.k); } });
    // gestos táctiles sobre el tablero
    let sx0, sy0; cv.addEventListener('pointerdown', e => { sx0 = e.clientX; sy0 = e.clientY; });
    cv.addEventListener('pointerup', e => { const dx = e.clientX - sx0, dy = e.clientY - sy0;
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) turn(); else if (Math.abs(dx) > Math.abs(dy)) { const n = Math.round(dx / cell); for (let i = 0; i < Math.abs(n); i++) move(Math.sign(n), 0); } else if (dy > 40) hard(); });
    spawn();show();meta('0 líneas');raf=requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); removeEventListener('keydown', key); };
  },
},

/* ---------------------------------------------------------------------
   5 · GEMAS (combina tres, sin reloj)
   --------------------------------------------------------------------- */
gems: {
  name: 'Gemas de calma', icon: '💎', color: '#b06bff', time: 'libre',
  for: ['miedo', 'duda', 'ansiedad'],
  desc: 'Intercambia gemas vecinas para alinear tres o más. Sin reloj, sin movimientos limitados, sin perder.',
  science: 'Los juegos casuales de combinar piezas se asocian con mejor ánimo y menos estrés, según una revisión sistemática de 2020 y estudios con medición de variabilidad cardíaca.',
  start(root, meta) {
    const N = 8, T = 6, COLS = ['#00ff41', '#3d8bff', '#ff4fd8', '#ffd23d', '#22d3ee', '#b06bff'];
    let g = [], sel = null, score = 0, busy = false, groups=0, closed=false;
    root.innerHTML = `<div class="gem-game"><div class="gem-stage"><div class="gem-board" id="gb"></div><div class="gem-effects" aria-hidden="true"></div></div><button class="btn sm ghost" id="g-hint">💡 Pista</button></div>`;
    const gb = root.querySelector('#gb');
    const effects = root.querySelector('.gem-effects');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const hud=zenMeter(root,'gems');
    const show=()=>hud.update(score,`Objetivo ${Math.floor(groups/5)+1} · completa 5 combinaciones`,groups%5,5,`${groups} combinaciones`);
    const rnd = () => Math.floor(Math.random() * T);
    function fill() {
      g = Array.from({ length: N }, () => Array(N).fill(0));
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        let v; do v = rnd(); while ((c >= 2 && g[r][c - 1] === v && g[r][c - 2] === v) || (r >= 2 && g[r - 1][c] === v && g[r - 2][c] === v));
        g[r][c] = v;
      }
      if (!findMove()) fill();
    }
    function render(falls = {}) {
      const cellSize = (gb.clientWidth - 24 - (N-1)*5)/N + 5;
      gb.innerHTML = g.map((row, r) => row.map((v, c) => {
        const fall = falls[r*N+c] || 0;
        return `<button class="gem t${v} ${sel && sel[0] === r && sel[1] === c ? 'sel' : ''} ${fall && !reduced.matches ? 'cascade' : ''}" data-r="${r}" data-c="${c}" style="--c:${COLS[v]};--fall:${Math.min(fall,4)*Math.max(0,cellSize)}px;--delay:${(N-1-r)*12 + c*5}ms" aria-label="Gema, fila ${r+1}, columna ${c+1}"><i></i></button>`;
      }).join('')).join('');
    }
    function matchEffects(cells, earned, combo) {
      const rect=effects.getBoundingClientRect();
      const fragment=document.createDocumentFragment();
      const centers=[];
      cells.forEach(i=>{
        const button=gb.children[i];
        if(!button)return;
        button.classList.add(reduced.matches?'match-static':'match-hit');
        if(reduced.matches||centers.length>=14)return;
        const box=button.getBoundingClientRect(), x=box.left+box.width/2-rect.left, y=box.top+box.height/2-rect.top;
        centers.push([x,y]);
        const burst=document.createElement('div');
        burst.className='gem-burst';
        burst.style.cssText=`left:${x}px;top:${y}px;--spark:${COLS[g[Math.floor(i/N)][i%N]]}`;
        burst.innerHTML='<b></b>'+Array.from({length:7},(_,n)=>`<i style="--angle:${n*360/7+i*13}deg;--reach:${16+(n%3)*8}px;--delay:${n%3*17}ms"></i>`).join('');
        fragment.append(burst);
      });
      if(centers.length){
        const [sumX,sumY]=centers.reduce(([x,y],[a,b])=>[x+a,y+b],[0,0]);
        const points=document.createElement('strong');
        points.className='gem-float-score';
        points.style.left=sumX/centers.length+'px';points.style.top=sumY/centers.length+'px';
        points.textContent=combo>1?`+${earned} · ×${combo}`:`+${earned}`;
        fragment.append(points);
      }
      effects.replaceChildren(fragment);
    }
    function matches() {
      const m = new Set();
      for (let r = 0; r < N; r++) for (let c = 0; c < N - 2; c++) { const v = g[r][c]; if (v >= 0 && v === g[r][c + 1] && v === g[r][c + 2]) [0, 1, 2].forEach(k => m.add(r * N + c + k)); }
      for (let c = 0; c < N; c++) for (let r = 0; r < N - 2; r++) { const v = g[r][c]; if (v >= 0 && v === g[r + 1][c] && v === g[r + 2][c]) [0, 1, 2].forEach(k => m.add((r + k) * N + c)); }
      return m;
    }
    function swap(a, b) { const t = g[a[0]][a[1]]; g[a[0]][a[1]] = g[b[0]][b[1]]; g[b[0]][b[1]] = t; }
    function findMove() {
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const r2 = r + dr, c2 = c + dc; if (r2 >= N || c2 >= N) continue;
        swap([r, c], [r2, c2]); const ok = matches().size > 0; swap([r, c], [r2, c2]); if (ok) return [[r, c], [r2, c2]];
      }
      return null;
    }
    const wait = ms => new Promise(res => setTimeout(res, ms));
    async function resolve() {
      let combo = 0, m;
      while ((m = matches()).size) {
        combo++;
        groups++;
        const milestone=groups%5===0;
        const earned=m.size*10*combo+(milestone?100:0);
        matchEffects(m,earned,combo);
        Sound.chime(440+combo*70);score+=earned;show();
        hud.celebrate(milestone?'Objetivo de gemas cumplido':combo>1?`Combo ×${combo}`:'Combinación',earned);
        meta(`${score} puntos${combo > 1 ? ' · combo ×' + combo : ''}`);
        await wait(reduced.matches?120:345);
        if(closed)return;
        m.forEach(i => (g[Math.floor(i / N)][i % N] = -1));
        const falls = {};
        for (let c = 0; c < N; c++) {
          const col = []; for (let r = N - 1; r >= 0; r--) if (g[r][c] >= 0) col.push({ value:g[r][c], row:r });
          const missing = N - col.length;
          for (let r = N - 1, k = 0; r >= 0; r--, k++){
            const cell=col[k];
            g[r][c]=cell?cell.value:rnd();
            const distance=cell?r-cell.row:missing;
            if(distance)falls[r*N+c]=distance;
          }
        }
        render(falls); await wait(reduced.matches?0:500);if(closed)return;
      }
      if (!findMove()) { meta('Sin movimientos · barajando'); await wait(500); if(closed)return;fill();render(); }
    }
    async function trySwap(a, b) {
      busy = true; swap(a, b); render();
      if (matches().size) await resolve();
      else { Sound.tick(200); await wait(180); if(closed)return;swap(a, b);render(); }
      busy = false;
    }
    gb.addEventListener('click', e => {
      const el = e.target.closest('.gem'); if (!el || busy) return;
      const p = [+el.dataset.r, +el.dataset.c];
      if (!sel) { sel = p; Sound.tick(700); render(); return; }
      const adj = Math.abs(sel[0] - p[0]) + Math.abs(sel[1] - p[1]) === 1, a = sel; sel = null;
      if (adj) trySwap(a, p); else if (a[0] === p[0] && a[1] === p[1]) render(); else { sel = p; render(); }
    });
    // arrastrar para intercambiar
    let start = null;
    gb.addEventListener('pointerdown', e => { const el = e.target.closest('.gem'); if (el) start = { p: [+el.dataset.r, +el.dataset.c], x: e.clientX, y: e.clientY }; });
    addEventListener('pointerup', up);
    function up(e) {
      if (!start || busy) return (start = null);
      const dx = e.clientX - start.x, dy = e.clientY - start.y, s = start; start = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      const d = Math.abs(dx) > Math.abs(dy) ? [0, Math.sign(dx)] : [Math.sign(dy), 0], q = [s.p[0] + d[0], s.p[1] + d[1]];
      if (q[0] < 0 || q[1] < 0 || q[0] >= N || q[1] >= N) return;
      sel = null; trySwap(s.p, q);
    }
    root.querySelector('#g-hint').onclick = () => { if(busy)return;const mv = findMove(); if (!mv) return; mv.forEach(([r, c]) => {
      const gem=gb.children[r*N+c];gem.classList.add('gem-hint');if(!reduced.matches)gem.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.2)' }, { transform: 'scale(1)' }], { duration: 500, iterations: 2 });
    }); };
    fill();render();show();meta('0 puntos');
    return ()=>{closed=true;removeEventListener('pointerup',up);};
  },
},
};
window.GAMES = GAMES;
