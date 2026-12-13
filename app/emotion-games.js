'use strict';

(() => {
  const button = (label, action, value = '', attrs = '') =>
    '<button type="button" data-eg="' + action + '" data-value="' + value + '" ' + attrs + '>' + label + '</button>';
  const glyph = shape => '<i class="eg-glyph eg-' + shape + '" aria-hidden="true"></i>';
  const grid = (cells, columns, label) =>
    '<div class="eg-grid" role="group" aria-label="' + label + '" style="--columns:' + columns + '">' + cells.join('') + '</div>';
  const shuffle = items => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const range = size => [...Array(size).keys()];
  const shapes = ['round', 'diamond', 'square', 'star', 'drop'];
  const shapeNames = ['círculo', 'rombo', 'cuadrado', 'estrella', 'gota'];
  const pressed = active => 'aria-pressed="' + active + '"';
  const cellName = (i, width) => 'Fila ' + (Math.floor(i / width) + 1) + ', columna ' + (i % width + 1);
  const cover = (art, parts = 5) =>
    '<div class="eg-art eg-art-' + art + '">' + range(parts).map(i => '<i style="--index:' + i + '"></i>').join('') + '</div>';

  const senses = [
    ['Vista', 'Encuentra cinco cosas que puedas ver. Pulsa una vez al reconocer cada una.'],
    ['Tacto', 'Encuentra cuatro sensaciones de contacto, como la ropa o el apoyo de los pies.'],
    ['Oído', 'Escucha tres sonidos. Puedes contar el silencio si tu entorno está tranquilo.'],
    ['Olfato', 'Busca dos aromas. También puedes recordar un olor familiar.'],
    ['Gusto', 'Nota un sabor o recuerda uno que te guste.'],
  ];
  const bearings = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];
  const thoughtSets = [
    [['El tamaño que decido asumir', 0], ['Que el precio vuelva a mi entrada', 1], ['Dejar la pantalla un momento', 0]],
    [['La reacción del mercado a una noticia', 1], ['Esperar una configuración de mi plan', 0], ['El resultado de la operación anterior', 1]],
    [['Registrar lo que hice y por qué', 0], ['La ganancia que publicó otro trader', 1], ['Cerrar la sesión al llegar a mi límite', 0]],
  ];
  const mazes = [
    [1, 3, 6, 8, 11, 14, 17],
    [2, 4, 7, 8, 12, 16, 18],
    [3, 6, 7, 11, 12, 17, 20],
  ];

  const catalog = {
    ancla: {
      name: 'Ancla sensorial', icon: '◎', color: '#8ef4cc', surface: '#143d36', art: cover('ancla', 4),
      for: ['ansiedad', 'estres', 'miedo'], time: '2–4 min', rounds: 5,
      desc: 'Descubre detalles de tu entorno con un recorrido de cinco sentidos.',
      science: 'Una pausa de observación para volver al presente.',
      create(round) {
        let seen = 0;
        const goal = 5 - round;
        return {
          title: senses[round][0], prompt: senses[round][1],
          view: () => '<div class="eg-sense-orb" style="--fraction:' + (seen / goal * 100) + '%"><strong>' + seen + ' / ' + goal + '</strong></div>' +
            button('Encontré uno', 'notice', '', 'class="eg-primary"'),
          action() {
            seen++;
            return seen === goal ? { done: 'Sentido completado.' } : { note: 'Reconocidos ' + seen + ' de ' + goal + '.' };
          },
        };
      },
    },
    constelacion: {
      name: 'Constelación', icon: '✧', color: '#d3b9ff', surface: '#322251', art: cover('constelacion'),
      for: ['dispersion', 'ansiedad', 'enfoque'], time: '1–3 min', rounds: 4,
      desc: 'Conecta estrellas numeradas y enciende una figura nueva en cada ronda.',
      science: 'Sigue una secuencia a tu propio ritmo.',
      create(round) {
        let next = 0;
        const stars = shuffle(range(16)).slice(0, round + 4);
        const point = i => [12.5 + i % 4 * 25, 12.5 + Math.floor(i / 4) * 25];
        return {
          title: 'Une las estrellas', prompt: 'Toca del 1 al ' + stars.length + ' en orden para dibujar la constelación.',
          view() {
            const lines = stars.slice(1, next).map((i, index) => {
              const [x, y] = point(stars[index]);
              const [tx, ty] = point(i);
              return '<i style="--x:' + x + '%;--y:' + y + '%;--length:' + Math.hypot(tx - x, ty - y) +
                '%;--angle:' + Math.atan2(ty - y, tx - x) + 'rad"></i>';
            });
            return '<div class="eg-sky"><div class="eg-lines">' + lines.join('') + '</div>' +
              grid(range(16).map(i => {
                const n = stars.indexOf(i);
                return n < 0 ? '<span class="eg-speck" aria-hidden="true">·</span>' :
                  button(n + 1, 'star', n, 'class="eg-star-cell ' + (n < next ? 'is-lit' : '') + '" aria-label="Estrella ' + (n + 1) + '"');
              }), 4, 'Mapa estelar') + '</div>';
          },
          action(_, i) {
            if (i !== next) return { note: 'Busca la estrella ' + (next + 1) + '.' };
            next++;
            return next === stars.length ? { done: 'Constelación encendida.' } : { note: 'Ahora conecta la estrella ' + (next + 1) + '.' };
          },
        };
      },
    },
    eco: {
      name: 'Eco visual', icon: '◈', color: '#a7d9ff', surface: '#1c355a', art: cover('eco', 4),
      for: ['dispersion', 'enfoque', 'aburrimiento'], time: '1–3 min', rounds: 4,
      desc: 'Memoriza una secuencia de formas y reconstruye su orden.',
      science: 'Un cambio de foco con un reto de memoria breve.',
      create(round) {
        const sequence = range(round + 3).map(() => Math.floor(Math.random() * shapes.length));
        let showing = true;
        let answer = [];
        return {
          title: 'Recuerda la secuencia', prompt: 'Observa las formas. Cuando estés listo, ocúltalas y repite el orden.',
          view() {
            const sequenceLabel = (showing ? sequence : answer).map(i => shapeNames[i]).join(', ');
            const strip = '<div class="eg-sequence" role="img" aria-label="' + (sequenceLabel || 'Secuencia vacía') + '">' +
              sequence.map((i, n) => '<span>' + (showing || answer.length > n ? glyph(shapes[showing ? i : answer[n]]) : '·') + '</span>').join('') + '</div>';
            return strip + (showing ? button('Ocultar y recordar', 'hide', '', 'class="eg-primary"') :
              grid(shapes.map((shape, i) => button(glyph(shape), 'echo', i, 'aria-label="' + shapeNames[i] + '"')), 5, 'Formas disponibles') +
              button('Volver a ver', 'show', '', 'class="eg-subtle"'));
          },
          action(name, i) {
            if (name === 'hide') { showing = false; return { note: 'Elige la primera forma.' }; }
            if (name === 'show') { showing = true; answer = []; return { note: 'Tómate el tiempo que necesites.' }; }
            if (sequence[answer.length] !== i) return { note: 'Esa forma va en otro lugar. Prueba de nuevo o mira la secuencia.' };
            answer.push(i);
            return answer.length === sequence.length ? { done: 'Secuencia reconstruida.' } :
              { note: 'Formas acertadas ' + answer.length + ' de ' + sequence.length + '.' };
          },
        };
      },
    },
    equilibrio: {
      name: 'Equilibrio', icon: '⚖', color: '#ffe0a4', surface: '#523721', art: cover('equilibrio', 4),
      for: ['frustracion', 'ira', 'duda'], time: '1–3 min', rounds: 4,
      desc: 'Elige piedras de distintos pesos para nivelar una balanza.',
      science: 'Un rompecabezas de ensayo y ajuste sin límite de intentos.',
      create(round) {
        const [target, stones] = [
          [7, [1, 2, 4, 5]], [11, [2, 3, 4, 5, 7]], [14, [2, 3, 5, 6, 8, 9]], [21, [2, 4, 5, 7, 9, 11]],
        ][round];
        const selected = new Set();
        const total = () => [...selected].reduce((sum, i) => sum + stones[i], 0);
        const tilt = () => Math.max(-13, Math.min(13, total() - target));
        let previousTilt = tilt();
        return {
          title: 'Nivela la balanza', prompt: 'Selecciona piedras hasta igualar el peso objetivo. Toca otra vez para retirar una.',
          view: () => '<div class="eg-scale" role="img" aria-label="Objetivo ' + target + ', peso seleccionado ' + total() + '"><div style="--tilt:' +
            tilt() + 'deg;--from:' + previousTilt + 'deg"><span>' + target + '</span><span>' + total() +
            '</span></div><i></i></div>' + grid(stones.map((weight, i) => button(weight, 'stone', i,
              pressed(selected.has(i)) + ' aria-label="Piedra de peso ' + weight + '"')), stones.length, 'Piedras'),
          action(_, i) {
            previousTilt = tilt();
            if (selected.has(i)) selected.delete(i);
            else selected.add(i);
            const weight = total();
            return weight === target ? { done: 'Balanza nivelada.' } :
              { note: weight < target ? 'Faltan ' + (target - weight) + ' unidades.' : 'Sobran ' + (weight - target) + ' unidades.' };
          },
        };
      },
    },
    espejo: {
      name: 'Mosaico espejo', icon: '◫', color: '#ffa9ce', surface: '#4e243c', art: cover('espejo', 8),
      for: ['calma', 'enfoque', 'cansancio'], time: '1–3 min', rounds: 4,
      desc: 'Completa el reflejo de un patrón hecho de teselas.',
      science: 'Practica la observación con un tablero de simetría.',
      create(round) {
        const source = new Set(shuffle(range(12)).slice(0, round + 4));
        const on = new Set();
        const mirrored = i => Math.floor(i / 3) * 3 + 2 - i % 3;
        return {
          title: 'Refleja el patrón', prompt: 'Enciende casillas a la derecha para crear el reflejo exacto del lado izquierdo.',
          view: () => grid(range(24).map(i => {
            const col = i % 6;
            const index = Math.floor(i / 6) * 3 + col % 3;
            return col < 3 ?
              '<span class="eg-tessera ' + (source.has(index) ? 'is-lit' : '') + '" role="img" aria-label="' +
              cellName(index, 3) + ' del modelo, ' + (source.has(index) ? 'encendida' : 'apagada') + '"></span>' :
              button('', 'mirror', index, 'class="eg-tessera" ' + pressed(on.has(index)) + ' aria-label="' + cellName(index, 3) + ' del reflejo"');
          }), 6, 'Modelo y reflejo'),
          action(_, i) {
            if (on.has(i)) on.delete(i);
            else on.add(i);
            const matched = [...on].filter(index => source.has(mirrored(index))).length;
            return matched === source.size && on.size === source.size ? { done: 'Reflejo completo.' } :
              { note: 'Coinciden ' + matched + ' de ' + source.size + ' teselas encendidas.' };
          },
        };
      },
    },
    observatorio: {
      name: 'Observatorio', icon: '⌾', color: '#a8effb', surface: '#16414d', art: cover('observatorio', 9),
      for: ['aburrimiento', 'dispersion', 'cansancio'], time: '1–2 min', rounds: 5,
      desc: 'Encuentra la figura distinta entre piezas cada vez más parecidas.',
      science: 'Dedica unos minutos a detectar un detalle a la vez.',
      create(round) {
        const width = round < 2 ? 3 : 4;
        const odd = Math.floor(Math.random() * width * width);
        const common = round % shapes.length;
        return {
          title: 'Encuentra la figura distinta', prompt: 'Una pieza tiene una forma diferente. Explora el tablero a tu ritmo.',
          view: () => grid(range(width * width).map(i => {
            const shape = i === odd ? (common + 1) % shapes.length : common;
            return button(glyph(shapes[shape]), 'observe', i, 'aria-label="' + cellName(i, width) + ', ' + shapeNames[shape] + '"');
          }), width, 'Piezas del observatorio'),
          action: (_, i) => i === odd ? { done: 'Encontraste la pieza distinta.' } :
            { note: 'Esa forma se repite. Revisa las demás.' },
        };
      },
    },
    soltar: {
      name: 'En tus manos', icon: '◇', color: '#ffb7a4', surface: '#532e32', art: cover('soltar', 3),
      for: ['ira', 'frustracion', 'fomo', 'euforia', 'miedo'], time: '2–3 min', rounds: 3,
      desc: 'Clasifica lo que puedes decidir y lo que depende del mercado.',
      science: 'Pon la atención en decisiones que sí están en tus manos.',
      create(round) {
        const thoughts = shuffle(thoughtSets[round]);
        let position = 0;
        return {
          title: '¿Depende de ti?', prompt: 'Lee cada tarjeta y elige dónde la colocarías.',
          view: () => '<div class="eg-thought"><span>' + (position + 1) + ' / ' + thoughts.length + '</span><strong>' +
            thoughts[position][0] + '</strong></div><div class="eg-actions">' + button('Sí, puedo decidirlo', 'sort', 0, 'class="eg-primary"') +
            button('Está fuera de mi control', 'sort', 1, 'class="eg-subtle"') + '</div>',
          action(_, i) {
            const answer = thoughts[position][1];
            if (i !== answer) return { note: answer === 0 ?
              'Piensa si puedes elegir qué hacer tú en esa situación.' : 'Piensa si tu decisión puede determinar ese resultado.' };
            position++;
            return position === thoughts.length ? { done: 'Tarjetas clasificadas.' } : { note: 'Bien colocado. Lee la siguiente tarjeta.' };
          },
        };
      },
    },
    faro: {
      name: 'Faro de costa', icon: '✺', color: '#ffd2a0', surface: '#443447', art: cover('faro', 3),
      for: ['fomo', 'euforia', 'ansiedad'], time: '1–3 min', rounds: 4,
      desc: 'Gira el haz de un faro hasta orientar a tres barcos por ronda.',
      science: 'Practica orientar la atención hacia un objetivo concreto.',
      create() {
        let rotation = 0;
        let previousRotation = 0;
        let boat = 0;
        const targets = shuffle(range(7).map(i => i + 1)).slice(0, 3);
        const bearing = () => bearings[((rotation % 8) + 8) % 8];
        return {
          title: 'Orienta el haz', prompt: 'Gira el faro y envía una señal cuando el haz apunte al barco.',
          view: () => '<div class="eg-radar" role="img" aria-label="El haz apunta al ' + bearing() +
            '. Barco al ' + bearings[targets[boat]] + '"><i class="eg-beam" style="--from:' + previousRotation * 45 + 'deg;--angle:' + rotation * 45 +
            'deg"></i><b style="--angle:' + targets[boat] * 45 + 'deg"></b><span></span></div><p class="eg-compass">Haz al ' +
            bearing() + ' · Barco al ' + bearings[targets[boat]] + '</p><div class="eg-actions">' +
            button('↶', 'turn', -1, 'aria-label="Girar a la izquierda"') + button('Enviar señal', 'signal', '', 'class="eg-primary"') +
            button('↷', 'turn', 1, 'aria-label="Girar a la derecha"') + '</div>',
          action(name, direction) {
            if (name === 'turn') {
              previousRotation = rotation;
              rotation += direction;
              return { note: 'Haz al ' + bearing() + '.' };
            }
            previousRotation = rotation;
            if (((rotation % 8) + 8) % 8 !== targets[boat]) return { note: 'Alinea el haz con el barco.' };
            boat++;
            return boat === targets.length ? { done: 'Guiaste a los tres barcos.' } : { note: 'Señal enviada. Apareció otro barco.' };
          },
        };
      },
    },
    cauce: {
      name: 'Cauce', icon: '≈', color: '#92e7f0', surface: '#1a3f51', art: cover('cauce', 3),
      for: ['estres', 'frustracion', 'calma'], time: '2–4 min', rounds: 3,
      desc: 'Guía una gota por un laberinto de rocas hasta llegar a la laguna.',
      science: 'Resuelve el recorrido paso a paso y vuelve atrás cuando quieras.',
      create(round) {
        const rocks = mazes[round];
        let position = 0;
        const visited = new Set([0]);
        return {
          title: 'Llega a la laguna', prompt: 'Mueve la gota a una casilla libre vecina, en horizontal o en vertical.',
          view: () => grid(range(25).map(i => {
            const rock = rocks.includes(i);
            return button(i === position ? glyph('drop') : i === 24 ? '◎' : rock ? '◆' : visited.has(i) ? '·' : '', 'move', i,
              'class="eg-water ' + (rock ? 'is-rock' : '') + (i === position ? ' is-lit' : '') + '" aria-label="' +
              cellName(i, 5) + (i === position ? ', gota' : i === 24 ? ', laguna' : rock ? ', roca' : '') + '"');
          }), 5, 'Laberinto del agua'),
          action(_, i) {
            const distance = Math.abs(position % 5 - i % 5) + Math.abs(Math.floor(position / 5) - Math.floor(i / 5));
            if (distance !== 1 || rocks.includes(i)) return { note: 'Elige una casilla libre junto a la gota.' };
            position = i;
            visited.add(i);
            return i === 24 ? { done: 'La gota llegó a la laguna.' } : { note: 'Gota en ' + cellName(i, 5).toLowerCase() + '.' };
          },
        };
      },
    },
    ventanas: {
      name: 'Ventanas', icon: '▦', color: '#d5ed97', surface: '#39452b', art: cover('ventanas', 9),
      for: ['duda', 'calma', 'enfoque', 'confianza'], time: '2–4 min', rounds: 4,
      desc: 'Enciende un edificio siguiendo las pistas de filas y columnas.',
      science: 'Trabaja con pistas claras y comprueba cada paso.',
      create(round) {
        const n = round < 2 ? 3 : 4;
        const solution = new Set(shuffle(range(n * n)).slice(0, round + n));
        const lights = new Set();
        const count = (cells, i, row) => [...cells].filter(cell => (row ? Math.floor(cell / n) : cell % n) === i).length;
        const clue = (i, row) => {
          const current = count(lights, i, row);
          const goal = count(solution, i, row);
          return '<span class="eg-clue ' + (current === goal ? 'is-lit' : '') + '" aria-label="' + (row ? 'Fila ' : 'Columna ') +
            (i + 1) + ', ' + current + ' de ' + goal + '">' + current + '/' + goal + '</span>';
        };
        const rows = () => range(n).filter(i => count(lights, i, true) === count(solution, i, true)).length;
        const cols = () => range(n).filter(i => count(lights, i, false) === count(solution, i, false)).length;
        return {
          title: 'Enciende el edificio', prompt: 'Cada pista muestra cuántas ventanas están encendidas y cuántas deben quedar encendidas.',
          view: () => grid(['<span aria-hidden="true"></span>', ...range(n).map(i => clue(i, false)), ...range(n).flatMap(row => [
            clue(row, true), ...range(n).map(col => {
              const i = row * n + col;
              return button('', 'window', i, 'class="eg-window" ' + pressed(lights.has(i)) + ' aria-label="' + cellName(i, n) + '"');
            }),
          ])], n + 1, 'Edificio con pistas'),
          action(_, i) {
            if (lights.has(i)) lights.delete(i);
            else lights.add(i);
            return rows() === n && cols() === n ? { done: 'Todas las pistas cuadran.' } :
              { note: 'Filas correctas ' + rows() + ' de ' + n + '. Columnas correctas ' + cols() + ' de ' + n + '.' };
          },
        };
      },
    },
  };

  function play(game, body) {
    body.classList.add('has-emotion-game');
    body.style.setProperty('--eg-accent', game.color);
    body.style.setProperty('--eg-surface', game.surface);
    body.innerHTML = '<section class="eg-shell" aria-labelledby="eg-title"><header class="eg-hud"><span data-eg-round></span>' +
      '<strong data-eg-score></strong><progress aria-label="Rondas completadas" max="' + game.rounds + '"></progress></header>' +
      '<div class="eg-scene" data-eg-scene></div><p class="eg-feedback" role="status" data-eg-note></p></section>';
    const scene = body.querySelector('[data-eg-scene]');
    const note = body.querySelector('[data-eg-note]');
    const progress = body.querySelector('progress');
    const roundLabel = body.querySelector('[data-eg-round]');
    const score = body.querySelector('[data-eg-score]');
    const controller = new AbortController();
    let round = 0;
    let finished = false;
    let current;

    function render(focus = false) {
      const completed = round + Number(finished);
      const complete = completed === game.rounds;
      if (complete) roundLabel.textContent = 'Sesión completa';
      else roundLabel.textContent = 'Ronda ' + (round + 1) + ' de ' + game.rounds;
      score.textContent = (completed * 100) + ' pts de partida';
      progress.value = completed;
      scene.classList.toggle('is-complete', finished);
      scene.innerHTML = '<h3 tabindex="-1" id="eg-title">' + (complete ? 'Pausa completada' : current.title) + '</h3>' +
        '<p class="eg-prompt">' + (finished ? (complete ? 'Completaste las ' + game.rounds + ' rondas.' : 'Avanza cuando quieras.') : current.prompt) + '</p>' +
        '<div class="eg-play">' + (finished ? '<div class="eg-medal" aria-hidden="true">✓</div>' +
          button(complete ? 'Jugar otra vez' : 'Siguiente ronda', complete ? 'replay' : 'next', '', 'class="eg-primary"') : current.view()) + '</div>';
      if (focus) scene.querySelector(finished ? 'button' : 'h3').focus({ preventScroll: true });
    }

    function begin() {
      current = game.create(round);
      finished = false;
      note.textContent = '';
      render(true);
    }

    scene.addEventListener('click', event => {
      const control = event.target.closest('button[data-eg]');
      if (!control) return;
      const { eg: action, value } = control.dataset;
      if (action === 'next' || action === 'replay') {
        round = action === 'next' ? round + 1 : 0;
        begin();
        return;
      }
      const result = current.action(action, Number(value));
      note.textContent = result.done || result.note;
      finished = Boolean(result.done);
      render(finished);
      if (!finished) {
        const replacement = scene.querySelector('[data-eg="' + action + '"][data-value="' + value + '"]');
        (replacement || scene.querySelector('button'))?.focus({ preventScroll: true });
      }
    }, { signal: controller.signal });

    begin();
    return () => controller.abort();
  }

  Object.entries(catalog).forEach(([id, game]) => {
    game.start = body => play(game, body);
    GAMES[id] = game;
  });
})();
