let audio, output, waterGain, tone, motorGain;
let masterGain = 0.16;

export function setAmbientVolume(percent) {
  if (!Number.isFinite(percent)) return;
  masterGain = Math.min(100, Math.max(0, percent)) / 100 * .2;
  if (output) output.gain.setTargetAtTime(masterGain, audio.currentTime, .035);
}

export function setWaterSound(id,percent=0,upkeep=null,muted=false) {
  if (!waterGain) return;
  const strength = Math.min(100,Math.max(0,percent)) / 100;
  const spill = id === 'hangon' || id === 'overhead';
  const drop = Math.max(0,1-(upkeep?.levelPercent??100)/100);
  const level = id && !muted ? (spill ? 1+1.8*drop : .42+.6*drop) * strength : 0;
  const now = audio.currentTime;
  waterGain.gain.setTargetAtTime(level,now,.12);
  tone.frequency.setTargetAtTime(spill ? 1500+1800*drop : 520+380*drop,now,.12);
  motorGain.gain.setTargetAtTime(upkeep?.airPumpOn&&!muted ? .016 : 0,now,.12);
}
export async function setAmbient(enabled) {
  if (!enabled) {
    await audio?.suspend();
    return;
  }
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) throw new Error('Trình duyệt này chưa hỗ trợ âm thanh hồ cá.');
  if (!audio) {
    audio = new Audio();
    output = audio.createGain();
    output.gain.value = masterGain;
    output.connect(audio.destination);
    const buffer = audio.createBuffer(1, audio.sampleRate * 6, audio.sampleRate);
    const samples = buffer.getChannelData(0);
    let smooth = 0;
    for (let i = 0; i < samples.length; i++) {
      smooth = (smooth + (Math.random() * 2 - 1) * .032) / 1.026;
      samples[i] = smooth * (0.74 + 0.26 * Math.cos(i * Math.PI * 2 / samples.length));
    }
    const water = audio.createBufferSource();
    water.buffer = buffer;
    water.loop = true;
    tone = audio.createBiquadFilter();
    tone.type = 'lowpass';
    waterGain = audio.createGain();
    waterGain.gain.value = 0;
    water.connect(tone).connect(waterGain).connect(output);
    water.start();
    const motor=audio.createOscillator();motor.type='triangle';motor.frequency.value=96;
    motorGain=audio.createGain();motorGain.gain.value=0;
    motor.connect(motorGain).connect(output);motor.start();
  }
  await audio.resume();
}
export function playBubbles() {
  if (!audio || audio.state !== 'running') return;
  for (let i = 0; i < 4; i++) {
    const osc = audio.createOscillator(), gain = audio.createGain();
    const t = audio.currentTime + i * .11;
    osc.frequency.setValueAtTime(320 + i * 75, t);
    osc.frequency.exponentialRampToValueAtTime(680 + i * 80, t + .1);
    gain.gain.setValueAtTime(.001, t);
    gain.gain.exponentialRampToValueAtTime(.23, t + .024);
    gain.gain.exponentialRampToValueAtTime(.001, t + .15);
    osc.connect(gain).connect(output);
    osc.start(t); osc.stop(t + .16);
  }
}
