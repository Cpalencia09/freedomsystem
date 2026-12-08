'use strict';

function createMenuAmbience(context) {
  const volume = .11;
  let buffer, loading, active;
  let wanted = false, offset = 0;

  function loadTrack() {
    if (buffer || loading) return;
    loading = fetch('menu-ambience.mp3?v=1', { signal: AbortSignal.timeout(15000) })
      .then(response => {
        if (!response.ok) throw new Error('No se pudo cargar el sonido del menú');
        return response.arrayBuffer();
      })
      .then(bytes => context.decodeAudioData(bytes))
      .then(decoded => { buffer = decoded; start(); })
      .catch(() => {})
      .finally(() => { loading = null; });
  }

  function start() {
    if (!wanted || active || !buffer || context.state !== 'running') return;
    const source = context.createBufferSource();
    const gain = context.createGain();
    const startedAt = context.currentTime;
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain).connect(context.destination);
    gain.gain.setValueAtTime(0, startedAt);
    gain.gain.linearRampToValueAtTime(volume, startedAt + .7);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start(startedAt, offset);
    active = { source, gain: gain.gain, startedAt };
  }

  return {
    play() {
      wanted = true;
      if (buffer) start();
      else loadTrack();
    },
    stop(immediate = false) {
      wanted = false;
      if (!active) return;
      const { source, gain, startedAt } = active;
      const now = context.currentTime;
      offset = (offset + now - startedAt) % buffer.duration;
      active = null;
      if (typeof gain.cancelAndHoldAtTime === 'function') gain.cancelAndHoldAtTime(now);
      else {
        const current = gain.value;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(current, now);
      }
      if (immediate) gain.setValueAtTime(0, now);
      else gain.linearRampToValueAtTime(0, now + .25);
      source.stop(now + (immediate ? 0 : .25));
    },
  };
}
