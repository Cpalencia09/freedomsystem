'use strict';

const DailyLevels = (() => {
  function today(now = Date.now()) {
    const date = Rank.day(now);
    const index = Date.parse(date) / 86400000;
    return { date, index, label: date.slice(8) + '/' + date.slice(5, 7) };
  }

  function round(day, game, level) {
    let seed = 2166136261;
    for (const char of day.date + '/' + game + '/' + level) {
      seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
    }
    function int(max) {
      seed += 0x6D2B79F5;
      let next = Math.imul(seed ^ (seed >>> 15), seed | 1);
      next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
      return Math.floor(((next ^ (next >>> 14)) >>> 0) / 4294967296 * max);
    }
    function shuffle(items) {
      const result = [...items];
      for (let i = result.length - 1; i > 0; i--) {
        const j = int(i + 1);
        [result[i], result[j]] = [result[j], result[i]];
      }
      return result;
    }
    return { index: day.index, int, shuffle };
  }

  return { today, round };
})();
