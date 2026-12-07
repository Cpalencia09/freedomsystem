'use strict';

(() => {
  function shuffled(values) {
    const result = values.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  function session(root, meta, render, act) {
    let paused = false;
    function paint(focus) {
      root.innerHTML = `<div class="gym-play"><div class="quick"><button class="btn sm ghost" data-gym="pause">${paused ? 'Continuar' : 'Pausar'}</button><button class="btn sm ghost" data-gym="reset">Reiniciar</button></div>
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
      let level=0, board, selected, history, guides=false, moves=0, score=0, earned=0, swapped=[];
      const solved=()=>board.every((value,index)=>value===index);
      function reset(){do {board=shuffled([0,1,2,3,4,5]);} while(solved());selected=null;history=[];moves=0;earned=0;swapped=[];}
      reset();
      return session(root,meta,()=>`${scoreboard('tones',level+Number(solved()),3,score,'Movimientos',moves)}
        <div class="round-board round-tones"><p>Nivel ${level+1} · Ordena de oscuro a claro.</p>
        <div class="tone-target" aria-hidden="true" style="--target:linear-gradient(90deg,${palettes[level].join(',')})"></div>
        <div class="tone-board">${board.map((tone,i)=>`<button class="tone-cell ${swapped.includes(i)?'tone-swapped':''}" data-gym="tile-${i}" aria-label="Posición ${i+1}${guides?', tono '+(tone+1):''}" aria-pressed="${selected===i}" style="--tone:${palettes[level][tone]}" ${solved()?'disabled':''}>${guides?'<span>'+(tone+1)+'</span>':''}</button>`).join('')}</div></div>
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
        });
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
      let level=0, pieces, target, moves, score=0, earned=0, optimum=0, spun=null;
      const solved=()=>pieces.every((value,i)=>value===target[i]);
      function reset(){
        target=Array.from({length:9},(_,i)=>mask(layouts[level],i));
        do { pieces=target.map(value=>{for(let i=Math.floor(Math.random()*4);i>0;i--)value=rotate(value);return value;}); } while(solved());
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
        });
    },
  };
  const cases = [
    { title:'La vela sigue abierta', rule:'Entra solo si una vela cierra por encima de 100,00.',
      facts:[['Último precio','101,50'],['Estado de la vela','En curso']],
      candle:[99.4,102.2,98.8,101.5], open:true, enter:false,
      why:'101,50 es el precio actual. Mientras la vela siga abierta, aún no hay un cierre por encima de 100,00.' },
    { title:'Ruptura confirmada', rule:'Entra si la vela cierra por encima de 100,00 y el riesgo es de 1% o menos.',
      facts:[['Cierre confirmado','101,80'],['Riesgo de la entrada','0,8%']],
      candle:[99.6,102.5,99.2,101.8], enter:true,
      why:'El cierre de 101,80 supera 100,00 y el riesgo de 0,8% está dentro del límite de 1%.' },
    { title:'El riesgo se pasa del límite', rule:'Entra si la vela cierra por encima de 100,00 y el riesgo es de 1% o menos.',
      facts:[['Cierre confirmado','102,10'],['Riesgo de la entrada','1,6%']],
      candle:[99.6,103,99.2,102.1], enter:false,
      why:'La ruptura está confirmada. El riesgo de 1,6% supera el límite de 1%, así que la segunda condición no se cumple.' },
    { title:'Dos pérdidas seguidas', rule:'Después de dos pérdidas consecutivas, deja pasar la siguiente oportunidad.',
      facts:[['Últimas operaciones','−1 R y −1 R'],['Cierre de la nueva señal','102,30']],
      candle:[99.8,103,99.3,102.3], enter:false,
      why:'La señal cerró por encima del nivel, pero las dos pérdidas consecutivas activaron la pausa de tu plan.' },
    { title:'El límite exacto', rule:'Entra si la vela cierra por encima de 100,00 y el riesgo es de 1% o menos.',
      facts:[['Cierre confirmado','100,90'],['Riesgo de la entrada','1,0%']],
      candle:[99.5,101.7,98.9,100.9], enter:true,
      why:'100,90 supera el nivel y 1,0% coincide con el máximo permitido. Ambas condiciones se cumplen.' },
  ];
  const leadingCandles = [
    [95.7,97.1,95.1,96.7],[96.7,98.1,96.4,97.5],[97.5,98,96.1,96.8],[96.8,98.5,96.4,97.9],
    [97.9,99.1,97.3,98.7],[98.7,99.4,97.9,98.2],[98.2,99.6,97.8,99.1],[99.1,99.8,98.6,99.5],
  ];
  const priceY = price => (104-price)*10;
  function planChart(round) {
    const close = round.candle[3].toFixed(2).replace('.',',');
    return `<figure class="decision-chart" aria-label="Gráfico simulado. Nivel 100,00. Última vela ${round.open?'en curso':'cerrada'} a ${close}.">
      <div class="decision-chart-head"><strong>Mercado simulado</strong><span>${round.open?'Vela en curso':'Vela cerrada'}</span></div>
      <div class="decision-plot" aria-hidden="true"><div class="decision-level" style="top:${priceY(100)}%"><span>100,00 · Nivel</span></div>
      ${[...leadingCandles,round.candle].map(([open,high,low,last],i)=>`<i class="decision-candle ${last<open?'down':''} ${i===8?'latest':''}" style="--x:${6+i*8.1}%;--top:${priceY(high)}%;--height:${(high-low)*10}%;--body-top:${(high-Math.max(open,last))/(high-low)*100}%;--body-size:${Math.abs(open-last)/(high-low)*100}%"><b></b></i>`).join('')}
      <span class="decision-axis" style="top:10%">103,00</span><span class="decision-axis" style="top:70%">97,00</span></div>
      <figcaption>${round.open?'Último precio':'Último cierre'} <strong>${close}</strong></figcaption></figure>`;
  }
  GAMES.plan = {
    name:'¿Entro o espero?',icon:'↔',color:'#aaf5d3',time:'1–3 min',
    for:['ira','euforia','fomo','confianza','miedo','aburrimiento'],
    desc:'Resuelve cinco situaciones ficticias según la regla de cada ronda.',
    science:'Práctica de disciplina con escenarios simulados y sin reloj.',
    start(root,meta){
      let order=cases.slice(), step=0, feedback='', correct=false, retried=false, firstTry=0, score=0, streak=0, earned=0;
      return session(root,meta,()=>{
        if(step===order.length)return end('Práctica completada',score,`Acertaste ${firstTry} de ${order.length} al primer intento.`);
        const round=order[step];
        return `${scoreboard('plan',step+Number(correct),order.length,score,'Racha',streak)}<div class="decision-top"><div><p>Situación ${step+1} de ${order.length}</p><h3>${round.title}</h3></div></div>
          <div class="card gym-rule"><b>Tu regla para esta ronda</b><p>${round.rule}</p></div>
          ${planChart(round)}
          <dl class="decision-facts">${round.facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
          <p class="decision-question">Con esta regla, ¿qué harías ahora?</p>
          ${feedback?(correct?reward('Correcto · '+(round.enter?'Entrar':'Esperar'),earned,feedback):`<div class="gym-game-status" role="status"><b>Revisa la regla</b><p>${feedback}</p></div>`):''}
          ${!correct?'<p class="round-hint">100 puntos al primer intento, más 20 por cada acierto previo de la racha. Corregir una respuesta suma 50.</p>':''}
          <div class="quick decision-actions">${correct?`<button class="btn" data-gym="next">${step===order.length-1?'Ver resultado':'Siguiente situación'}</button>`:'<button class="btn ghost" data-gym="wait">Esperar</button><button class="btn" data-gym="enter">Simular entrada</button>'}</div>`;
      },key=>{
        if(key==='reset'){order=cases.slice();step=0;feedback='';correct=false;retried=false;firstTry=0;score=0;streak=0;earned=0;return;}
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
      });
    },
  };
})();
