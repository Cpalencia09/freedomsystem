'use strict';

const Journal = (() => {
  const monthFormatter = new Intl.DateTimeFormat('es-VE', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const dayFormatter = new Intl.DateTimeFormat('es-VE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const hourFormatter = new Intl.DateTimeFormat('es-VE', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Caracas' });
  const dateKey = date => date.toISOString().slice(0, 10);
  const dateFromKey = key => new Date(key + 'T12:00:00Z');
  const shortMoney = new Intl.NumberFormat('es-VE', { maximumFractionDigits: 1, notation: 'compact' });
  const labels = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  function selected(path = location.hash) {
    const key = path.split('/')[1];
    if (/^\d{4}-\d{2}-\d{2}$/.test(key) && Number.isFinite(+dateFromKey(key)) && dateKey(dateFromKey(key)) === key) return key;
    return Rank.day(Date.now());
  }
  function monthMove(day, offset) {
    const date = dateFromKey(day);
    date.setUTCMonth(date.getUTCMonth() + offset, 1);
    return dateKey(date);
  }
  function group(list, key) {
    const groups = new Map();
    for (const item of list) {
      const day = key(item);
      if (!groups.has(day)) groups.set(day, []);
      groups.get(day).push(item);
    }
    return groups;
  }
  function calendar(day, trades, classes) {
    const month = day.slice(0, 7);
    const start = dateFromKey(month + '-01');
    const size = new Date(+dateFromKey(monthMove(day, 1)) - 86400000).getUTCDate();
    const offset = start.getUTCDay();
    const today = Rank.day(Date.now());
    const tradeDays = group(trades, entry => entry.date);
    const classDays = group(classes, entry => Rank.day(Date.parse(entry.opens_at)));
    const cells = Array.from({ length: Math.ceil((offset + size) / 7) * 7 }, (_, index) => {
      const date = new Date(+start + (index - offset) * 86400000);
      const key = dateKey(date);
      const label = date.getUTCDate();
      if (!key.startsWith(month)) return `<span class="journal-day outside" aria-hidden="true">${label}</span>`;
      const entries = tradeDays.get(key) || [];
      const events = classDays.get(key) || [];
      const pnl = entries.reduce((total, entry) => total + (Number(entry.pnl) || 0), 0);
      const description = [dayFormatter.format(date), ...(entries.length ? [money(pnl), `${entries.length} operaciones`] : []),
        ...(events.length ? [`${events.length} clases`] : [])].join(', ');
      return `<a class="journal-day ${entries.length ? cls(pnl) : ''}" href="#operaciones/${key}"
        aria-label="${esc(description)}" ${key === day ? 'aria-current="date"' : ''}>
        <span class="journal-day-number">${label}${key === today ? '<i class="journal-today" aria-label="Hoy"></i>' : ''}</span>
        ${entries.length ? `<strong title="${esc(money(pnl))}">${pnl > 0 ? '+' : pnl < 0 ? '−' : ''}${shortMoney.format(Math.abs(pnl))}</strong>` : ''}
        ${events.length ? `<span class="journal-class-count"><i></i><span>${events.length === 1 ? 'Clase' : events.length + ' clases'}</span></span>` : ''}
      </a>`;
    });
    return `<div class="journal-calendar">${labels.map(label => `<span class="journal-weekday">${label}</span>`).join('')}${cells.join('')}</div>`;
  }
  function render(all, classes, state) {
    const day = selected();
    const month = day.slice(0, 7);
    const results = all.filter(trade => trade.date.startsWith(month));
    const dayTrades = results.filter(trade => trade.date === day).reverse();
    const dayClasses = classes.filter(entry => Rank.day(Date.parse(entry.opens_at)) === day);
    const total = results.reduce((sum, trade) => sum + (Number(trade.pnl) || 0), 0);
    const latest = results.at(-1);
    const classButton = state.scheduler ? '<button class="btn ghost" type="button" data-journal-class>Agendar clase</button>' : '';
    return `<div class="journal">
      <header class="journal-heading"><div><p class="eyebrow">Diario de trading</p><h1>${monthFormatter.format(dateFromKey(day))}</h1></div>
        <div class="quick"><button class="btn" type="button" data-journal-trade>Registrar operación</button>${classButton}</div></header>
      <div class="journal-grid">
        <section class="journal-panel">
          <header class="journal-panel-head"><h2>Calendario</h2><div class="journal-month-nav">
            <a class="chip" href="#operaciones/${monthMove(day, -1)}" aria-label="Mes anterior">‹</a>
            <a class="chip" href="#operaciones/${Rank.day(Date.now())}">Hoy</a>
            <a class="chip" href="#operaciones/${monthMove(day, 1)}" aria-label="Mes siguiente">›</a>
          </div></header>${calendar(day, results, classes)}
        </section>
        <aside class="journal-totals" aria-label="Resumen del mes">
          <div class="journal-panel journal-metric"><span>Resultado neto</span><strong class="${cls(total)}">${money(total)}</strong></div>
          <div class="journal-panel journal-metric"><span>Operaciones registradas</span><strong>${results.length}</strong></div>
          ${latest ? `<div class="journal-panel journal-metric"><span>Última operación del mes</span><strong class="journal-latest">${esc(latest.symbol)} · ${latest.side === 'short' ? 'Venta' : 'Compra'}</strong><small class="${cls(latest.pnl)}">${money(latest.pnl)}</small></div>` : ''}
        </aside>
      </div>
      <section id="journal-day-details" class="journal-panel journal-details">
        <header class="journal-panel-head"><h2>${dayFormatter.format(dateFromKey(day))}</h2><a class="chip" href="#cuenta">Notificaciones</a></header>
        ${state.error ? '<p class="mut" role="status">No se han podido actualizar las clases.</p>' : ''}
        <div class="journal-details-grid"><div><h3>Operaciones</h3>
        ${dayTrades.length ? dayTrades.map(trade => `<article class="journal-item">
          <button type="button" class="journal-entry" data-journal-edit="${esc(trade.id)}"><b>${esc(trade.symbol)}</b><span>${trade.side === 'short' ? 'Venta' : 'Compra'}${trade.time ? ' · ' + esc(trade.time) : ''}</span></button>
          <b class="${cls(trade.pnl)}">${money(trade.pnl)}</b><button type="button" class="chip" data-journal-delete="${esc(trade.id)}" aria-label="Borrar operación de ${esc(trade.symbol)}">Borrar</button>
        </article>`).join('') : '<p class="mut">Sin operaciones registradas.</p>'}</div>
        <div><h3>Clases</h3>${dayClasses.length ? dayClasses.map(entry => `<article class="journal-class">
          <b>${esc(entry.title)}</b><p>${hourFormatter.format(new Date(entry.opens_at))} – ${hourFormatter.format(new Date(entry.closes_at))} · Caracas</p>
        </article>`).join('') : '<p class="mut">Sin clases agendadas.</p>'}</div></div>
      </section>
      <div class="quick journal-file-actions"><button class="btn ghost" data-act="export">Exportar CSV</button><button class="btn ghost" data-act="backup">Descargar copia</button><label class="btn ghost">Restaurar copia<input type="file" accept=".json" data-act="restore" hidden></label></div>
    </div>`;
  }
  return { selected, monthMove, render };
})();
