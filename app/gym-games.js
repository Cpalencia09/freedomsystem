'use strict';

(() => {
  function session(root, meta, render, act, day) {
    let paused = false;
    function paint(focus) {
      root.innerHTML = `<div class="gym-play"><div class="quick"><button class="btn sm ghost" data-gym="pause">${paused ? 'Continuar' : 'Pausar'}</button><button class="btn sm ghost" data-gym="reset">Reiniciar</button><span class="gym-level-date">Niveles del día · ${day.label}</span></div>
        ${paused ? '<p role="status">Ronda en pausa.</p>' : render()}</div>`;
      if (focus) (root.querySelector(`[data-gym="${focus}"]:not(:disabled)`) ||
        root.querySelector('[data-gym="next"], .round-end button, .round-board button:not(:disabled), .decision-actions button'))?.focus();
    }
    function click(event) {
      const control = event.target.closest('[data-gym]');
      if (!control) return;
      const key = control.dataset.gym;
      if (key === 'pause') paused = !paused;
      else if (key === 'reset') { paused = false; act(key); }
      else if (!paused) act(key);
      paint(event.detail === 0 ? key : '');
    }
    meta('Sin reloj');
    root.addEventListener('click', click);
    paint();
    return () => root.removeEventListener('click', click);
  }
  const next = '<button class="btn" data-gym="next">Siguiente nivel</button>';
  const scoreboard = (style, step, total, score, caption, value) => `<div class="round-hud hud-${style}">
    <div class="round-hud-copy"><span>Progreso · ${step} de ${total}</span><b>${score} <small>PTS</small></b></div>
    <div class="round-hud-foot"><progress value="${step}" max="${total}" aria-label="Retos completados"></progress><span>${caption} <strong>${value}</strong></span></div>
  </div>`;
  const reward = (title, points, detail = '') => `<div class="round-reward" role="status"><span aria-hidden="true">✦</span><div><b>${title}</b>${detail?`<p>${detail}</p>`:''}</div><strong>+${points}</strong></div>`;
  const end = (title, score, detail) => `<div class="round-end"><h3>${title}</h3><strong>${score} <small>PTS</small></strong><p>${detail}</p><button class="btn" data-gym="reset">Jugar otra vez</button></div>`;
  const palettes = [
    ['#17342f','#275044','#39715f','#55967c','#83c3a8','#baedda'],
    ['#241f40','#39335a','#514779','#75679e','#9c8ac3','#cdbde7'],
    ['#392b21','#523a28','#735238','#996b49','#be8c65','#e8ba93'],
  ];
  GAMES.tones = {
    name:'Ordena los tonos',icon:'◧',color:'#aaf5d3',time:'1–3 min',
    for:['ansiedad','estres','frustracion'],
    desc:'Ordena seis fichas de oscuro a claro. Toca dos fichas para intercambiarlas.',
    science:'Rompecabezas visual de tres niveles, sin cronómetro.',
    start(root,meta) {
      const day = DailyLevels.today();
      let level=0, palette, board, selected, history, guides=false, moves=0, score=0, earned=0, swapped=[];
      const solved=()=>board.every((value,index)=>value===index);
      function reset(){
        const daily=DailyLevels.round(day,'tones',level);
        const first=(day.index+level)%6;
        palette=palettes[(day.index+level)%palettes.length];
        do {board=[first,...daily.shuffle([0,1,2,3,4,5].filter(tone=>tone!==first))];} while(solved());
        selected=null;history=[];moves=0;earned=0;swapped=[];
      }
      reset();
      return session(root,meta,()=>`${scoreboard('tones',level+Number(solved()),3,score,'Movimientos',moves)}
        <div class="round-board round-tones"><p>Nivel ${level+1} · Ordena de oscuro a claro.</p>
        <div class="tone-target" aria-hidden="true" style="--target:linear-gradient(90deg,${palette.join(',')})"></div>
        <div class="tone-board">${board.map((tone,i)=>`<button class="tone-cell ${swapped.includes(i)?'tone-swapped':''}" data-gym="tile-${i}" aria-label="Posición ${i+1}${guides?', tono '+(tone+1):''}" aria-pressed="${selected===i}" style="--tone:${palette[tone]}" ${solved()?'disabled':''}>${guides?'<span>'+(tone+1)+'</span>':''}</button>`).join('')}</div></div>
        <div class="quick"><button class="btn ghost sm" data-gym="guide">${guides?'Ocultar guía':'Mostrar guía numérica'}</button><button class="btn ghost sm" data-gym="undo" ${history.length&&!solved()?'':'disabled'}>Deshacer</button></div>
        <p class="round-hint">Hasta 100 puntos por nivel. Cada intercambio extra después del quinto resta 8.</p>
        ${solved()?reward('Degradado completado',earned)+(level<2?next:end('Colección completada',score,'Ordenaste los tres degradados.')):''}`, key=>{
          swapped=[];
          if(key==='guide'){guides=!guides;return;}
          if(key==='reset'){level=0;score=0;reset();return;}
          if(key==='next'&&solved()&&level<2){level++;reset();return;}
          if(key==='undo'&&history.length&&!solved()){board=history.pop();selected=null;return;}
          if(!key.startsWith('tile-')||solved())return;
          const i=Number(key.slice(5));
          if(selected===null){selected=i;return;}
          if(selected!==i){
            history.push(board.slice());swapped=[selected,i];moves++;
            [board[selected],board[i]]=[board[i],board[selected]];
            if(solved()){earned=Math.max(40,100-8*Math.max(0,moves-5));score+=earned;}
          }
          selected=null;
        },day);
    },
  };
  const layouts=[[0,1,2,5,8,7,6,3],[0,1,4,5,8,7,6,3],[0,1,2,5,4,7,6,3]];
  const dirs=[-3,1,3,-1];
  function direction(from,to){return dirs.indexOf(to-from);}
  function mask(path,i){
    const position=path.indexOf(i);
    if(position<0)return 0;
    return (1<<direction(i,path[(position+1)%path.length])) |
      (1<<direction(i,path[(position+path.length-1)%path.length]));
  }
  function rotate(bits){return ((bits<<1)&15)|(bits>>3);}
  GAMES.circuit = {
    name:'Cierra el circuito',icon:'⟲',color:'#aaf5d3',time:'1–3 min',
    for:['ansiedad','dispersion','enfoque','estres','duda','cansancio'],
    desc:'Gira las piezas hasta que todos los tramos formen un circuito cerrado.',
    science:'Tres circuitos sin límite de tiempo. Cada toque gira una pieza 90°.',
    start(root,meta){
      const day = DailyLevels.today();
      let level=0, pieces, target, moves, score=0, earned=0, optimum=0, spun=null;
      const solved=()=>pieces.every((value,i)=>value===target[i]);
      function reset(){
        const daily=DailyLevels.round(day,'circuit',level);
        const layout=layouts[(day.index+level)%layouts.length];
        target=Array.from({length:9},(_,i)=>mask(layout,i));
        do { pieces=target.map(value=>{for(let i=daily.int(4);i>0;i--)value=rotate(value);return value;}); } while(solved());
        optimum=pieces.reduce((sum, piece, i)=>{
          let turns=0;
          while(piece!==target[i]){piece=rotate(piece);turns++;}
          return sum+turns;
        },0);
        moves=0;earned=0;spun=null;
      }
      reset();
      const sides=[[12,0],[24,12],[12,24],[0,12]],names=['arriba','derecha','abajo','izquierda'];
      return session(root,meta,()=>`${scoreboard('circuit',level+Number(solved()),3,score,'Giros',moves)}
        <div class="round-board round-circuit"><p>Nivel ${level+1} · Toca una pieza para girarla.</p>
        <div class="circuit-board ${solved()?'is-solved':''}">${pieces.map((bit,i)=>bit?`<button class="${spun===i?'pipe-turned':''}" data-gym="pipe-${i}" aria-label="Pieza ${i+1}: ${names.filter((_,j)=>bit&(1<<j)).join(' y ')}" ${solved()?'disabled':''}>
        <svg viewBox="0 0 24 24" aria-hidden="true">${sides.map(([x,y],j)=>bit&(1<<j)?`<path d="M12 12L${x} ${y}"/>`:'').join('')}<circle cx="12" cy="12" r="2.8"/></svg></button>`:'<span class="pipe-gap"></span>').join('')}</div></div>
        <p class="round-hint">Cierra el circuito en ${optimum} giros para sumar 100 puntos. Cada giro extra resta 5.</p>
        ${solved()?reward('Circuito cerrado',earned)+(level<2?next:end('Circuitos completados',score,'Cerraste los tres recorridos.')):''}`,key=>{
          spun=null;
          if(key==='reset'){level=0;score=0;reset();return;}
          if(key==='next'&&solved()&&level<2){level++;reset();return;}
          if(key.startsWith('pipe-')&&!solved()){
            const i=Number(key.slice(5));spun=i;pieces[i]=rotate(pieces[i]);moves++;
            if(solved()){earned=Math.max(40,100-5*Math.max(0,moves-optimum));score+=earned;}
          }
        },day);
    },
  };
  const caseTypes = [
    'Vela en formación', 'Ruptura con riesgo dentro del plan', 'Ruptura con riesgo elevado',
    'Señal tras dos pérdidas', 'Riesgo en el límite del plan', 'Rechazo en la resistencia',
  ];
  const money = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const price = value => money.format(value / 100);
  const percent = basisPoints => (basisPoints / 100).toFixed(2).replace('.', ',').replace(/0$/, '') + '%';

  function planCase(day, step) {
    const type = (day.index + step) % caseTypes.length;
    const random = DailyLevels.round(day, 'plan', step);
    const level = 8400 + (day.index % 37) * 125 + random.int(50);
    const status = type === 0 ? 'En curso' : 'Cerrada';
    const last = type === 5 ? level - 28 - random.int(45) : level + 46 + random.int(112);
    const limit = [75, 100, 125][(day.index + step) % 3];
    const risk = [
      null, limit - 15 - random.int(20), limit + 25 + random.int(46), null, limit, null,
    ][type];
    const stop = risk === null ? null : last * (1 - risk / 10000);
    const losses = type === 3 ? [50 + random.int(71), 50 + random.int(71)] : [];
    const needsClose = 'Entra solo si la vela cierra por encima de ' + price(level);
    const rule = risk !== null ? needsClose + ' y el riesgo es de ' + percent(limit) + ' o menos.' :
      losses.length ? needsClose + '. Si vienes de dos pérdidas consecutivas, deja pasar la señal.' : needsClose + '.';
    const confirmed = status === 'Cerrada' && last > level;
    const enter = confirmed && !losses.length && (risk === null || risk <= limit);
    let why;
    if (status === 'En curso') why = 'El precio superó ' + price(level) + ', pero la vela sigue abierta. La regla pide esperar al cierre.';
    else if (!confirmed) why = 'La mecha cruzó ' + price(level) + ', pero el cierre de ' + price(last) + ' quedó por debajo. La ruptura no se confirmó.';
    else if (losses.length) why = 'El cierre supera ' + price(level) + ', pero las dos operaciones anteriores fueron pérdidas. Esa racha activa la pausa del plan.';
    else why = 'El cierre de ' + price(last) + ' supera ' + price(level) + '. El riesgo de ' + percent(risk) +
      (enter ? ' está dentro del límite de ' : ' supera el límite de ') + percent(limit) + '.';

    const candles = [];
    let open = level - 530 - random.int(75);
    for (let i = 0; i < 8; i++) {
      const close = type === 5 && i === 7 ? level - 12 : level - (8 - i) * 48 - random.int(140);
      candles.push([open, Math.min(level - 8, Math.max(open, close) + 14 + random.int(34)),
        Math.min(open, close) - 15 - random.int(50), close]);
      open = close;
    }
    candles.push([open, Math.max(level + 24, last) + 18 + random.int(56), Math.min(open, last) - 22 - random.int(42), last]);
    return { title: caseTypes[type], level, last, status, risk, limit, stop, losses, rule, enter, why, candles };
  }

  function planChart(round) {
    const high = Math.max(...round.candles.map(candle => candle[1])) + 40;
    const low = Math.min(...round.candles.map(candle => candle[2]), round.stop ?? Infinity) - 40;
    const priceY = value => (high - value) / (high - low) * 100;
    const prices = [
      ['level', 'Nivel', price(round.level)],
      ['last', round.status === 'Cerrada' ? 'Cierre' : 'Precio actual', price(round.last)],
    ];
    if (round.stop !== null) prices.push(['stop', 'Stop simulado', price(round.stop)]);
    return `<figure class="decision-chart">
      <div class="decision-chart-head"><strong>Mercado simulado</strong><span>${round.status === 'Cerrada' ? 'Vela cerrada' : 'Vela en curso'}</span></div>
      <div class="decision-plot" aria-hidden="true">
        <i class="decision-marker level" style="top:${priceY(round.level)}%"></i>
        <i class="decision-marker last" style="top:${priceY(round.last)}%"></i>
        ${round.stop === null ? '' : `<i class="decision-marker stop" style="top:${priceY(round.stop)}%"></i>`}
        ${round.candles.map(([open, high, low, last], i) => {
          const latest = i === round.candles.length - 1;
          return `<i class="decision-candle ${last < open ? 'down' : ''} ${latest ? 'latest' : ''} ${latest && round.status === 'En curso' ? 'live' : ''}"
            style="--x:${8 + i * 9.4}%;--top:${priceY(high)}%;--height:${priceY(low) - priceY(high)}%;--body-top:${(high - Math.max(open, last)) / (high - low) * 100}%;--body-size:${Math.abs(open - last) / (high - low) * 100}%"><b></b></i>`;
        }).join('')}
      </div>
      <figcaption class="decision-caption">
        <dl class="decision-legend">${prices.map(([color, label, value]) =>
          `<div><dt><i class="decision-key ${color}" aria-hidden="true"></i>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
        ${round.risk === null ? '' : `<div class="decision-context"><span>Riesgo de esta entrada</span><strong>${percent(round.risk)} <small>de ${percent(round.limit)} máx.</small></strong></div>`}
        ${round.losses.length ? `<div class="decision-context"><span>Últimas dos operaciones</span><ol class="decision-losses">${round.losses.map(loss => `<li>−${price(loss)} R</li>`).join('')}</ol></div>` : ''}
      </figcaption>
    </figure>`;
  }

  GAMES.plan = {
    name:'¿Entro o espero?',icon:'↔',color:'#aaf5d3',time:'1–3 min',
    for:['ira','euforia','fomo','confianza','miedo','aburrimiento'],
    desc:'Lee el gráfico y aplica la regla de cada situación. Los cinco casos se renuevan a diario.',
    science:'Práctica de disciplina con escenarios simulados y sin reloj.',
    start(root,meta){
      const day = DailyLevels.today();
      const order = Array.from({length:5}, (_, step) => planCase(day, step));
      let step=0, feedback='', correct=false, retried=false, firstTry=0, score=0, streak=0, earned=0;
      return session(root,meta,()=>{
        if(step===order.length)return end('Práctica completada',score,`Acertaste ${firstTry} de ${order.length} al primer intento.`);
        const round=order[step];
        return `${scoreboard('plan',step+Number(correct),order.length,score,'Racha',streak)}<div class="decision-top"><div><p>${step === 0 ? 'Caso del día' : 'Situación ' + (step + 1) + ' de ' + order.length}</p><h3>${round.title}</h3></div></div>
          <div class="card gym-rule"><b>Tu regla para esta ronda</b><p>${round.rule}</p></div>
          ${planChart(round)}
          <p class="decision-question">Según el gráfico y tu regla, ¿entras o esperas?</p>
          ${feedback?(correct?reward('Correcto · '+(round.enter?'Entrar':'Esperar'),earned,feedback):`<div class="gym-game-status" role="status"><b>Revisa la regla</b><p>${feedback}</p></div>`):''}
          ${!correct?'<p class="round-hint">100 puntos al primer intento, más 20 por cada acierto previo de la racha. Corregir una respuesta suma 50.</p>':''}
          <div class="quick decision-actions">${correct?`<button class="btn" data-gym="next">${step===order.length-1?'Ver resultado':'Siguiente situación'}</button>`:'<button class="btn ghost" data-gym="wait">Esperar</button><button class="btn" data-gym="enter">Simular entrada</button>'}</div>`;
      },key=>{
        if(key==='reset'){step=0;feedback='';correct=false;retried=false;firstTry=0;score=0;streak=0;earned=0;return;}
        if(step===order.length)return;
        if(key==='next'&&correct){step++;feedback='';correct=false;retried=false;return;}
        if(!['wait','enter'].includes(key)||correct)return;
        correct=(key==='enter')===order[step].enter;
        if(correct){
          earned=retried?50:100+20*streak;
          score+=earned;
          if(!retried){firstTry++;streak++;}
        }else{retried=true;streak=0;}
        feedback=order[step].why+(correct?'':' Reintenta con ese dato.');
      },day);
    },
  };
})();
