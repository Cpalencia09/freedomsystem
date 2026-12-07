'use strict';

const Rank = (() => {
  const levels = [
    {name:'Bronce', min:0, color:'#e6a473', mark:'◆'},
    {name:'Plata', min:150, color:'#d5e5ef', mark:'✦'},
    {name:'Oro', min:400, color:'#ffd36f', mark:'☀'},
    {name:'Platino', min:800, color:'#aaf5d3', mark:'⬢'},
    {name:'Diamante', min:1450, color:'#9edbff', mark:'◇'},
    {name:'Maestro', min:2400, color:'#e5b5ff', mark:'♛'},
  ];
  const formatter = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Caracas',year:'numeric',month:'2-digit',day:'2-digit'});
  const day = value => {
    const parts = Object.fromEntries(formatter.formatToParts(value).map(({type,value}) => [type,value]));
    return `${parts.year}-${parts.month}-${parts.day}`;
  };
  function progress(data) {
    const score = Number(data.score);
    const breakdown = Object.fromEntries(["visits","consistency","games","journal","positive"].map(key => [key, Number(data[key])]));
    let index = 0;
    while (levels[index + 1] && score >= levels[index + 1].min) index++;
    return { score, breakdown, index, level: levels[index], next: levels[index + 1], streak: Number(data.streak) };
  }
  return {levels, day, progress};
})();
