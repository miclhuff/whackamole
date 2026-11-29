"use strict";

// An original plucked melody and short, synthesized material effects.
const squishyAudio = (() => {
  let context;
  let musicBus;
  let musicTimer;
  let beat = 0;
  let ducked = false;
  let noiseBuffer;

  function audioContext() {
    if (!context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return null;
      context = new Audio();
      musicBus = context.createGain();
      musicBus.gain.value = .3;
      musicBus.connect(context.destination);
    }
    if (context.state === "suspended") context.resume().catch(() => {});
    return context;
  }

  function tone(from, to, duration, volume, type, output, delay = 0) {
    const at = context.currentTime + delay;
    const wave = context.createOscillator();
    const envelope = context.createGain();
    wave.type = type;
    wave.frequency.setValueAtTime(from, at);
    wave.frequency.exponentialRampToValueAtTime(to, at + duration);
    envelope.gain.setValueAtTime(.0001, at);
    envelope.gain.exponentialRampToValueAtTime(volume, at + .016);
    envelope.gain.exponentialRampToValueAtTime(.0001, at + duration);
    wave.connect(envelope).connect(output);
    wave.start(at);
    wave.stop(at + duration + .01);
  }

  function noise(duration, volume, frequency, filterType, delay = 0) {
    const at = context.currentTime + delay;
    if (!noiseBuffer) {
      noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let index = 0; index < data.length; index++) data[index] = Math.random() * 2 - 1;
    }
    const sample = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    sample.buffer = noiseBuffer;
    filter.type = filterType;
    filter.frequency.value = frequency;
    envelope.gain.setValueAtTime(volume, at);
    envelope.gain.exponentialRampToValueAtTime(.0001, at + duration);
    sample.connect(filter).connect(envelope).connect(context.destination);
    sample.start(at, Math.random() * .46, duration);
  }

  const melody = [72, 76, 79, 76, 74, 77, 81, 77, 76, 79, 84, 79, 74, 72, 69, 67,
    72, 76, 79, 83, 81, 77, 74, 77, 76, 79, 81, 76, 74, 71, 67, null];
  const bass = [48, 53, 45, 55, 48, 53, 45, 55];
  const frequency = midi => 440 * 2 ** ((midi - 69) / 12);

  function musicBeat() {
    const note = melody[beat];
    if (note) tone(frequency(note), frequency(note), .29, .075, "sine", musicBus);
    if (beat % 4 === 0) {
      const low = frequency(bass[beat / 4]);
      tone(low, low, .68, .095, "triangle", musicBus);
      tone(74, 43, .13, .07, "sine", musicBus);
    }
    beat = (beat + 1) % melody.length;
  }

  return {
    music(enabled) {
      if (!enabled) {
        window.clearInterval(musicTimer);
        musicTimer = undefined;
        if (musicBus) musicBus.gain.setTargetAtTime(0, context.currentTime, .04);
        return;
      }
      if (musicTimer || !audioContext()) return;
      musicBus.gain.setTargetAtTime(ducked ? .035 : .3, context.currentTime, .05);
      musicBeat();
      musicTimer = window.setInterval(musicBeat, 320);
    },
    duck(enabled) {
      ducked = enabled;
      if (musicTimer) musicBus.gain.setTargetAtTime(enabled ? .035 : .3, context.currentTime, .07);
    },
    squeeze(material, release = false) {
      if (!audioContext()) return;
      const output = context.destination;
      if (release) {
        if (material === "clay" || material === "foam" || material === "fuzzy") {
          noise(.34, .05, 370, "lowpass");
        } else if (material !== "bubble") {
          tone(126, 184, .23, .045, "sine", output);
        }
        return;
      }
      if (material === "clay" || material === "foam" || material === "fuzzy") {
        const soft = {
          clay: { cutoff: 310, length: .42, volume: .16 },
          foam: { cutoff: 720, length: .32, volume: .12 },
          fuzzy: { cutoff: 1400, length: .24, volume: .08 }
        }[material];
        noise(soft.length, soft.volume, soft.cutoff, "lowpass");
        tone(98, 55, .21, .04, "sine", output);
      } else if (material === "beads" || material === "sugar") {
        const beads = material === "beads";
        for (let index = 0; index < (beads ? 4 : 6); index++) {
          noise(beads ? .09 : .045, beads ? .13 : .085, (beads ? 1200 : 2700) + index * 240,
            "bandpass", index * (beads ? .055 : .028));
        }
      } else if (material === "bubble") {
        tone(350, 86, .14, .14, "triangle", output);
        noise(.08, .18, 1800, "highpass");
      } else {
        const pitch = { gel: 140, jelly: 190, glitter: 158, swirl: 175 }[material];
        tone(pitch, 79, .29, .11, "sine", output);
        tone(390, 206, .16, .035, "triangle", output);
        if (material === "glitter") tone(820, 510, .13, .022, "sine", output, .06);
      }
    }
  };
})();
