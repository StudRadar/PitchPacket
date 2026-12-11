let pitchAudio                          ;
let pitchMaster                      ;
let pitchNoise                         ;
let pitchSoundOn = false;
let pitchHitBuffer                         ;
let pitchUnlock                           ;
let pitchPending                                                  ;
const pitchSoundPreference = 'pitchpaket-sound';
let pitchLastCue = -Infinity;
let pitchLastHover = -Infinity;

function pitchTone(time        , from        , to        , peak        , duration        ) {
  const ctx = pitchAudio , target = pitchMaster ;
  const osc = ctx.createOscillator(), envelope = ctx.createGain();
  osc.frequency.setValueAtTime(from, time);
  osc.frequency.exponentialRampToValueAtTime(to, time + duration);
  envelope.gain.setValueAtTime(.0001, time);
  envelope.gain.exponentialRampToValueAtTime(peak, time + .009);
  envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
  osc.connect(envelope).connect(target);
  osc.start(time);
  osc.stop(time + duration + .008);
  osc.onended = () => { osc.disconnect(); envelope.disconnect(); };
}

function pitchAir(time        , duration        , peak        , from        , to        ) {
  const ctx = pitchAudio , target = pitchMaster ;
  if (!pitchNoise) {
    pitchNoise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .54), ctx.sampleRate);
    const data = pitchNoise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource(), tone = ctx.createBiquadFilter(), env = ctx.createGain();
  source.buffer = pitchNoise;
  tone.type = 'bandpass';
  tone.Q.value = .58;
  tone.frequency.setValueAtTime(from, time);
  tone.frequency.exponentialRampToValueAtTime(to, time + duration);
  env.gain.setValueAtTime(.0001, time);
  env.gain.exponentialRampToValueAtTime(peak, time + duration * .29);
  env.gain.exponentialRampToValueAtTime(.0001, time + duration);
  source.connect(tone).connect(env).connect(target);
  source.start(time);
  source.stop(time + duration);
  source.onended = () => { source.disconnect(); tone.disconnect(); env.disconnect(); };
}

function pitchImpact(time        ) {
  const ctx = pitchAudio ;
  if (!pitchHitBuffer) {
    // A single short contact transient over damped body resonances, without a pitch glide.
    pitchHitBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .135), ctx.sampleRate);
    const data = pitchHitBuffer.getChannelData(0);
    let low = 0, prev = 0, peak = 0, seed = 6293;
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      low += (white - low) * .19;
      const contact = (.61 * (low - prev) + .28 * low) * Math.exp(-t / .011);
      prev += (low - prev) * .042;
      const body = .74 * Math.sin(2 * Math.PI * 103 * t) * Math.exp(-t / .034)
        + .275 * Math.sin(2 * Math.PI * 163 * t + .33) * Math.exp(-t / .018)
        + .18 * Math.sin(2 * Math.PI * 287 * t) * Math.exp(-t / .013);
      const snap = .29 * Math.sin(2 * Math.PI * 1130 * t) * Math.exp(-t / .0048);
      const edge = Math.min(1, t / .0008, (data.length - 1 - i) / (ctx.sampleRate * .012));
      data[i] = Math.tanh(body + contact + snap) * edge;
      peak = Math.max(peak, Math.abs(data[i]));
    }
    const gain = .23 / Math.max(peak, .001);
    for (let i = 0; i < data.length; i++) data[i] *= gain;
  }
  const impact = ctx.createBufferSource();
  impact.buffer = pitchHitBuffer;
  impact.playbackRate.value = .974 + Math.random() * .052;
  impact.connect(pitchMaster );
  impact.start(time);
  impact.onended = () => impact.disconnect();
}

function playPitchCue(cue          ) {
  if (!pitchSoundOn || document.hidden) return;
  if (pitchAudio?.state !== 'running') {
    if (pitchUnlock && ['hit', 'tap', 'page', 'case-open'].includes(cue)) {
      pitchPending = { cue, timestamp: performance.now() };
    }
    return;
  }
  const hover = cue === 'nav' || cue === 'cta' || cue === 'case-hover';
  const time = pitchAudio.currentTime + .008;
  if (hover && (time - pitchLastHover < .18 || time - pitchLastCue < .095)) return;
  if (!hover && cue !== 'on' && cue !== 'launch' && time - pitchLastCue < .04) return;
  pitchLastCue = time;
  if (hover) pitchLastHover = time;
  switch (cue) {
    case 'nav': pitchTone(time, 680, 610, .018, .072); break;
    case 'cta':
      pitchTone(time, 492, 455, .026, .126);
      pitchTone(time + .028, 695, 670, .013, .09);
      break;
    case 'case-hover':
      pitchAir(time, .10, .032, 1100, 670);
      pitchTone(time + .014, 410, 395, .016, .1);
      break;
    case 'tap': pitchTone(time, 362, 191, .035, .096); break;
    case 'page': pitchAir(time, .132, .06, 1700, 930); break;
    case 'case-open':
      pitchTone(time, 328, 316, .034, .16);
      pitchTone(time + .035, 488, 480, .018, .17);
      break;
    case 'hit': pitchImpact(time); break;
    case 'launch':
      pitchAir(time, .48, .091, 230, 930);
      pitchTone(time + .038, 128, 198, .024, .36);
      break;
    case 'on': pitchTone(time, 526, 556, .034, .14); break;
  }
}

function enablePitchSound() {
  const button = document.querySelector                   ('.pitch-sound-toggle');
  if (!button) return;
  if (typeof AudioContext !== 'function') { button.hidden = true; return; }
  let muted = false;
  try { muted = localStorage.getItem(pitchSoundPreference) === 'off'; } catch { /* Storage is optional for local previews. */ }
  pitchSoundOn = !muted;
  button.setAttribute('aria-pressed', String(pitchSoundOn));

  function unlockPitchAudio() {
    if (!pitchSoundOn || pitchUnlock || pitchAudio?.state === 'running') return pitchUnlock;
    try {
      if (!pitchAudio) {
        pitchAudio = new AudioContext();
        pitchMaster = pitchAudio.createGain();
        pitchMaster.gain.value = .66;
        pitchMaster.connect(pitchAudio.destination);
      }
      pitchUnlock = pitchAudio.resume().then(() => {
        if (!pitchSoundOn || !pitchMaster || !pitchAudio) return;
        pitchMaster.gain.setTargetAtTime(.66, pitchAudio.currentTime, .008);
        const first = pitchPending;
        pitchPending = undefined;
        if (first && performance.now() - first.timestamp < 420) playPitchCue(first.cue);
      }).catch(() => { pitchPending = undefined; }).finally(() => { pitchUnlock = undefined; });
      return pitchUnlock;
    } catch { return undefined; }
  }

  button.addEventListener('click', async () => {
    pitchSoundOn = !pitchSoundOn;
    button.setAttribute('aria-pressed', String(pitchSoundOn));
    try { localStorage.setItem(pitchSoundPreference, pitchSoundOn ? 'on' : 'off'); } catch { /* Storage is optional. */ }
    if (!pitchSoundOn) {
      pitchPending = undefined;
      if (pitchMaster && pitchAudio) pitchMaster.gain.setTargetAtTime(0, pitchAudio.currentTime, .008);
      return;
    }
    await unlockPitchAudio();
    if (pitchMaster && pitchAudio && pitchSoundOn) pitchMaster.gain.setTargetAtTime(.66, pitchAudio.currentTime, .008);
    playPitchCue('on');
  });

  // Browsers require a real gesture before playback, even with site sound enabled.
  function activatePitchAudio(event       ) {
    if (!event.isTrusted || (event.target instanceof Node && button .contains(event.target))) return;
    if (event instanceof PointerEvent && event.type === 'pointerdown' && event.pointerType !== 'mouse') return;
    if (event instanceof KeyboardEvent && (event.repeat || event.ctrlKey || event.metaKey || event.altKey)) return;
    void unlockPitchAudio();
  }
  for (const event of ['pointerdown', 'pointerup', 'keydown', 'click']) {
    document.addEventListener(event, activatePitchAudio, { capture: true, passive: true });
  }
  const targets = '.header-nav a, .button--header, .button--hero, .button--scene, .mobius-case-link, [data-mobius-step], .mobius-close, .mobius-download, .stage-tabs button';
  const targetOf = (event       ) => event.target instanceof Element ? event.target.closest             (targets) : null;
  document.addEventListener('pointerover', event => {
    if (event.pointerType !== 'mouse') return;
    const target = targetOf(event);
    if (!target || (event.relatedTarget instanceof Node && target.contains(event.relatedTarget))) return;
    playPitchCue(target.matches('.mobius-case-link') ? 'case-hover' : target.matches('.header-nav a') ? 'nav' : 'cta');
  }, { passive: true });
  document.addEventListener('click', event => {
    const target = targetOf(event);
    if (!target || target.matches('.mobius-case-link')) return;
    playPitchCue(target.hasAttribute('data-mobius-step') ? 'page' : 'tap');
  }, { capture: true });
}
