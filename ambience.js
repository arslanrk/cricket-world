// Independent, softly modulated banks of voices at either side of the ground.
export function stands(audio) {
  const master = audio.createGain();
  master.gain.value = 0;
  master.connect(audio.destination);
  const roar = audio.createGain();
  roar.gain.value = 0.022;
  roar.connect(master);
  const hiss = audio.createBuffer(
    1,
    Math.floor(audio.sampleRate * 2.8),
    audio.sampleRate,
  );
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() - 0.5;
  for (let i = 0; i < 8; i++) {
    const source = audio.createBufferSource(),
      filter = audio.createBiquadFilter(),
      pan = audio.createStereoPanner();
    source.buffer = hiss;
    source.loop = true;
    source.playbackRate.value = 0.79 + i * 0.047;
    filter.type = "bandpass";
    filter.frequency.value = [370, 420, 630, 545, 840, 1060, 1720, 1370][i];
    filter.Q.value = 1.55;
    pan.pan.value = (i % 2 ? 1 : -1) * (0.5 + i * 0.058);
    const lfo = audio.createOscillator(),
      depth = audio.createGain();
    lfo.frequency.value = 0.14 + i * 0.074;
    depth.gain.value = filter.frequency.value * 0.16;
    lfo.connect(depth).connect(filter.frequency);
    source.connect(filter).connect(pan).connect(roar);
    source.start(0, i * 0.28);
    lfo.start();
  }
  return {
    listen(active) {
      master.gain.setTargetAtTime(active ? 1 : 0, audio.currentTime, 0.055);
    },
    react(value) {
      const time = audio.currentTime;
      const g = roar.gain;
      g.cancelScheduledValues(time);
      g.setTargetAtTime(
        value === 6 ? 0.225 : value === 4 ? 0.165 : 0.109,
        time,
        0.16,
      );
      g.setTargetAtTime(0.022, time + 0.48, 0.59);
    },
  };
}
