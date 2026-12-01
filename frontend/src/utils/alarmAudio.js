let audioContextInstance = null;
let alarmIntervalId = null;

function ensureAudioContext() {
  if (typeof window === "undefined") {
    return null;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }
  if (!audioContextInstance) {
    audioContextInstance = new AudioCtx();
  }
  if (audioContextInstance.state === "suspended") {
    audioContextInstance.resume().catch(() => {});
  }
  return audioContextInstance;
}

/**
 * Plays a gentle multi-note chime sequence using the browser Web Audio API.
 */
export function playSingleChime() {
  const ctx = ensureAudioContext();
  if (!ctx) {
    return;
  }

  const now = ctx.currentTime;
  const notes = [587.33, 783.99, 987.77]; // D5, G5, B5 pleasant chime

  notes.forEach((frequency, index) => {
    const startTime = now + index * 0.16;
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, startTime);

    gainNode.gain.setValueAtTime(0.0001, startTime);
    gainNode.gain.exponentialRampToValueAtTime(0.2, startTime + 0.03);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.55);

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.start(startTime);
    oscillator.stop(startTime + 0.6);
  });
}

/**
 * Starts repeating alarm chimes until stopAlarmLoop is called.
 */
export function startAlarmLoop() {
  stopAlarmLoop();
  playSingleChime();
  alarmIntervalId = window.setInterval(() => {
    playSingleChime();
  }, 2200);
}

/**
 * Stops any repeating alarm chime immediately.
 */
export function stopAlarmLoop() {
  if (alarmIntervalId !== null) {
    window.clearInterval(alarmIntervalId);
    alarmIntervalId = null;
  }
}

/**
 * Unlocks Web Audio during a user click so scheduled alarms can ring later.
 */
export function unlockAudioPlayback() {
  ensureAudioContext();
}
