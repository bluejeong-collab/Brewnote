export const WAKE_LOCK_MAX_MS = 30 * 60 * 1000; // 최대 30분(1,800,000ms) 경과 시 강제 자동 해제

let audioCtx: AudioContext | null = null;
let wakeLockSentinel: WakeLockSentinel | null = null;
let wakeLockActive = false;
let wakeLockDeadlineAt: number | null = null;
let wakeLockAutoReleaseTimer: number | null = null;

type WakeLockListener = (active: boolean) => void;
type WakeLockTimeoutListener = () => void;

const wakeLockListeners = new Set<WakeLockListener>();
const wakeLockTimeoutListeners = new Set<WakeLockTimeoutListener>();

function notifyWakeLock(active: boolean): void {
  if (wakeLockActive === active) return;
  wakeLockActive = active;
  wakeLockListeners.forEach((listener) => listener(active));
}

function clearWakeLockAutoTimer(): void {
  if (wakeLockAutoReleaseTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(wakeLockAutoReleaseTimer);
    wakeLockAutoReleaseTimer = null;
  }
}

async function expireWakeLockByMaxDuration(): Promise<void> {
  clearWakeLockAutoTimer();
  wakeLockDeadlineAt = null;
  const current = wakeLockSentinel;
  wakeLockSentinel = null;
  notifyWakeLock(false);
  try {
    if (current && !current.released) {
      await current.release();
    }
  } catch {
    // Ignore already released sentinel errors
  }
  wakeLockTimeoutListeners.forEach((fn) => fn());
}

function scheduleWakeLockAutoTimer(remainingMs: number): void {
  if (typeof window === 'undefined') return;
  clearWakeLockAutoTimer();
  wakeLockAutoReleaseTimer = window.setTimeout(() => {
    wakeLockAutoReleaseTimer = null;
    void expireWakeLockByMaxDuration();
  }, Math.max(0, remainingMs));
}

export function isWakeLockSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator && Boolean(navigator.wakeLock);
}

export function getWakeLockActive(): boolean {
  return wakeLockActive;
}

export function getWakeLockDeadlineAt(): number | null {
  return wakeLockDeadlineAt;
}

export function subscribeWakeLock(listener: WakeLockListener): () => void {
  wakeLockListeners.add(listener);
  listener(wakeLockActive);
  return () => {
    wakeLockListeners.delete(listener);
  };
}

export function subscribeWakeLockTimeout(listener: WakeLockTimeoutListener): () => void {
  wakeLockTimeoutListeners.add(listener);
  return () => {
    wakeLockTimeoutListeners.delete(listener);
  };
}

export function playChime(freq = 880, duration = 0.14, soundOn = true): void {
  if (!soundOn) return;
  try {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    if (!audioCtx) audioCtx = new AudioCtor();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch {
    // Ignore audio errors when autoplay is restricted
  }
}

export async function requestScreenWakeLock(options?: { resetTimeout?: boolean }): Promise<boolean> {
  const now = Date.now();
  if (options?.resetTimeout || wakeLockDeadlineAt === null) {
    wakeLockDeadlineAt = now + WAKE_LOCK_MAX_MS;
  }

  const remainingMs = wakeLockDeadlineAt - now;
  if (remainingMs <= 0) {
    await expireWakeLockByMaxDuration();
    return false;
  }

  // 30분 이상 해제되지 않을 경우 반드시 자동 해제되도록 타이머 설정 (탭 복귀 재요청 시에도 남은 시간 유지)
  scheduleWakeLockAutoTimer(remainingMs);

  try {
    if (!isWakeLockSupported()) {
      notifyWakeLock(false);
      return false;
    }
    if (wakeLockSentinel && !wakeLockSentinel.released) {
      notifyWakeLock(true);
      return true;
    }
    const sentinel = await navigator.wakeLock.request('screen');
    // 비동기 요청 도중 이미 해제되었거나 30분 기한이 만료된 경우 즉시 해제
    if (wakeLockDeadlineAt === null || Date.now() >= wakeLockDeadlineAt) {
      try {
        if (!sentinel.released) await sentinel.release();
      } catch {
        // Ignore
      }
      if (wakeLockDeadlineAt !== null && Date.now() >= wakeLockDeadlineAt) {
        await expireWakeLockByMaxDuration();
      }
      return false;
    }
    wakeLockSentinel = sentinel;
    notifyWakeLock(true);
    sentinel.addEventListener('release', () => {
      if (wakeLockSentinel === sentinel) {
        wakeLockSentinel = null;
        notifyWakeLock(false);
      }
    });
    return true;
  } catch {
    wakeLockSentinel = null;
    notifyWakeLock(false);
    return false;
  }
}

export async function releaseScreenWakeLock(): Promise<void> {
  clearWakeLockAutoTimer();
  wakeLockDeadlineAt = null;
  const current = wakeLockSentinel;
  wakeLockSentinel = null;
  notifyWakeLock(false);
  try {
    if (current && !current.released) {
      await current.release();
    }
  } catch {
    // Ignore already released sentinel errors
  }
}
