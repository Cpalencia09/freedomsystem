'use strict';

function createMenuAmbience(context) {
  const chords = [
    [45, 52, 60, 67, 71],
    [41, 53, 60, 64, 69],
    [43, 55, 62, 69, 71],
    [48, 55, 62, 64, 71],
  ];
  const active = new Set();
  const output = context.createGain();
  output.gain.value = 0;
  output.connect(context.destination);
  let timer = null, nextTime = 0, chordIndex = 0;

  function voice(note, time, duration, volume, attack, type) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12);
    oscillator.connect(envelope).connect(output);
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(volume, time + attack);
    envelope.gain.linearRampToValueAtTime(volume * .65, time + duration * .66);
    envelope.gain.linearRampToValueAtTime(0, time + duration);
    active.add(oscillator);
    oscillator.onended = () => {
      active.delete(oscillator);
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(time);
    oscillator.stop(time + duration);
  }

  function schedule() {
    if (context.state !== 'running') return;
    const now = context.currentTime;
    if (nextTime < now) nextTime = now + .1;
    if (nextTime - now >= 1) return;
    const chord = chords[chordIndex % chords.length];
    chord.forEach((note, index) => {
      voice(note, nextTime + index * .09, 11.5, index === 0 ? .16 : .09, 2.5, index === 2 ? 'triangle' : 'sine');
    });
    voice(chord[3] + 12, nextTime + 2.4, 4.5, .075, 1.1, 'sine');
    if (chordIndex % 2 === 0) voice(chord[2] + 12, nextTime + 5.2, 3.8, .055, .9, 'sine');
    chordIndex++;
    nextTime += 9;
  }

  function fadeTo(value, seconds) {
    const now = context.currentTime;
    const gain = output.gain;
    if (typeof gain.cancelAndHoldAtTime === 'function') gain.cancelAndHoldAtTime(now);
    else {
      const current = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(current, now);
    }
    if (seconds) gain.linearRampToValueAtTime(value, now + seconds);
    else gain.setValueAtTime(value, now);
  }

  return {
    play() {
      if (timer !== null || context.state !== 'running') return;
      fadeTo(.095, .65);
      nextTime = context.currentTime + .1;
      schedule();
      timer = setInterval(schedule, 450);
    },
    stop(immediate = false) {
      if (timer === null && (!immediate || !active.size)) return;
      clearInterval(timer);
      timer = null;
      const release = immediate ? 0 : .28;
      fadeTo(0, release);
      for (const oscillator of active) oscillator.stop(context.currentTime + release);
    },
  };
}
