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
  const dayNumber = value => Date.parse(value+'T00:00:00Z')/86400000;
  function enter(profile, now=Date.now()){
    const today=day(now);
    if(!profile.days.includes(today))profile.days.push(today);
  }
  function progress(data, now=Date.now()){
    const profile=data.rankProfile;
    if(!profile)return null;
    const today=day(now), first=day(profile.created);
    const days=[...new Set(profile.days)].filter(key=>typeof key==='string'&&key>=first&&key<=today&&Number.isFinite(dayNumber(key))).sort();
    let run=0, previous=-Infinity, consistency=0;
    for(const key of days){
      const n=dayNumber(key);run=n-previous===1?run+1:1;previous=n;
      if(run%7===0)consistency+=25;
    }
    const buckets=new Map();
    const bucket=key=>{
      if(!buckets.has(key))buckets.set(key,{games:new Map(),trades:0,positive:false});
      return buckets.get(key);
    };
    const valid=ts=>Number.isFinite(ts)&&ts>=profile.created&&ts<=now;
    for(const log of data.zen){
      if(!log?.rankEligible||!valid(log.ts)||log.sec<20)continue;
      const games=bucket(day(log.ts)).games;
      games.set(log.game,Math.max(games.get(log.game)||0,log.suggested?20:15));
    }
    const unique=new Set();
    for(const trade of data.trades){
      if(!trade?.id||unique.has(trade.id)||!valid(trade.rankAt))continue;
      unique.add(trade.id);
      const group=bucket(day(trade.rankAt));group.trades++;
      if(trade.pnl>0)group.positive=true;
    }
    const breakdown={visits:days.length*10, consistency, games:0, journal:0, positive:0};
    for(const group of buckets.values()){
      breakdown.games += [...group.games.values()].sort((a,b)=>b-a).slice(0,3).reduce((a,b)=>a+b,0);
      breakdown.journal += Math.min(3,group.trades)*5;
      if(group.positive)breakdown.positive+=5;
    }
    const score=Object.values(breakdown).reduce((a,b)=>a+b,0);
    let index=0;
    while(levels[index+1] && score>=levels[index+1].min)index++;
    return {score,breakdown,index,level:levels[index],next:levels[index+1],days:days.length,streak:dayNumber(today)-previous<=1?run:0};
  }
  return {levels,day,enter,progress};
})();
