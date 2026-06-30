/**
 * Stealth Engine — Environment-Aware Network Behavior
 * 
 * DEV  (localhost / AI Studio): Total silence. No presence, no realtime, console-only logging.
 * PROD (live app / APK):        Smart & efficient. Throttled presence, background freeze, error cooldowns.
 */

// ─── Environment Detection ──────────────────────────────────────────────────
export const isDev = import.meta.env.DEV;

// ─── Error Throttling ───────────────────────────────────────────────────────
const ERROR_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes
const errorTimestamps = new Map<string, number>();
/** In dev: permanently disables the failing subsystem. In prod: starts a 15-min cooldown. */
const devDisabledSystems = new Set<string>();

export function recordError(key: string): void {
  if (isDev) {
    devDisabledSystems.add(key);
    console.warn(`[Stealth/DEV] ❌ "${key}" permanently disabled due to error.`);
    return;
  }
  errorTimestamps.set(key, Date.now());
  console.warn(`[Stealth/PROD] ⏱️ "${key}" error cooldown started (15 min).`);
}

export function canRetry(key: string): boolean {
  if (isDev) return !devDisabledSystems.has(key);

  const lastError = errorTimestamps.get(key);
  if (!lastError) return true;

  const elapsed = Date.now() - lastError;
  if (elapsed >= ERROR_COOLDOWN_MS) {
    errorTimestamps.delete(key);
    return true;
  }
  return false;
}

export function getCooldownRemaining(key: string): number {
  const lastError = errorTimestamps.get(key);
  if (!lastError) return 0;
  return Math.max(0, ERROR_COOLDOWN_MS - (Date.now() - lastError));
}

// ─── Presence Logic ─────────────────────────────────────────────────────────
let lastActivity = Date.now();
const IDLE_THRESHOLD = 5 * 60 * 1000; // 5 minutes
let lastRefreshTime = 0;

export function trackActivity(): void {
  lastActivity = Date.now();
}

/** Get the last manual refresh timestamp */
export function getLastRefreshTime(): number {
  return lastRefreshTime;
}

/** Update the last manual refresh timestamp */
export function setLastRefreshTime(time: number): void {
  lastRefreshTime = time;
}

/** Reset the manual refresh cooldown */
export function resetRefreshCooldown(): void {
  lastRefreshTime = 0;
}

/** Should we send a presence heartbeat right now? */
export function shouldUpdatePresence(): boolean {
  if (isDev) return false;           // Total silence in dev
  if (isFrozen) return false;        // Background freeze active
  if (document.hidden) return false; // Tab not visible
  if (Date.now() - lastActivity > IDLE_THRESHOLD) return false; // User idle
  return true;
}

// ─── Background Freeze (Production) ─────────────────────────────────────────
let isFrozen = false;
type FreezeCallback = () => void;
type ThawCallback = () => void;
let onFreezeCallbacks: FreezeCallback[] = [];
let onThawCallbacks: ThawCallback[] = [];

export function getIsFrozen(): boolean {
  return isFrozen;
}

/** Register callbacks for freeze (tab hidden) / thaw (tab visible) transitions. */
export function onFreeze(cb: FreezeCallback): void {
  onFreezeCallbacks.push(cb);
}

export function onThaw(cb: ThawCallback): void {
  onThawCallbacks.push(cb);
}

/** Should a fetch be allowed right now? */
export function shouldFetch(key = 'fetchData'): boolean {
  if (isDev && devDisabledSystems.has(key)) return false;
  if (!isDev && isFrozen) return false;
  if (!isDev && !canRetry(key)) return false;
  return true;
}

// ─── Visibility Manager ─────────────────────────────────────────────────────
let visibilityListenerInstalled = false;

export function installVisibilityManager(): () => void {
  if (visibilityListenerInstalled) return () => {};

  const handleVisibility = () => {
    if (document.hidden) {
      if (!isDev) {
        isFrozen = true;
        log('🧊 Background freeze activated — killing connections.');
        onFreezeCallbacks.forEach(cb => cb());
      }
    } else {
      if (!isDev) {
        isFrozen = false;
        log('☀️ App resumed — thawing connections.');
        onThawCallbacks.forEach(cb => cb());
      }
    }
  };

  document.addEventListener('visibilitychange', handleVisibility);
  visibilityListenerInstalled = true;

  return () => {
    document.removeEventListener('visibilitychange', handleVisibility);
    visibilityListenerInstalled = false;
    onFreezeCallbacks = [];
    onThawCallbacks = [];
  };
}

// ─── Activity Tracker ────────────────────────────────────────────────────────
export function installActivityTracker(): () => void {
  const events = ['mousedown', 'keydown', 'scroll', 'touchstart'] as const;
  const handler = () => { lastActivity = Date.now(); };
  const passiveOpts = { passive: true };

  events.forEach(e => {
    window.addEventListener(e, handler, e === 'scroll' || e === 'touchstart' ? passiveOpts : undefined);
  });

  return () => {
    events.forEach(e => window.removeEventListener(e, handler));
  };
}

// ─── Logging ─────────────────────────────────────────────────────────────────
/** In dev: always logs. In prod: silent. */
export function log(msg: string, ...args: any[]): void {
  if (isDev) {
    console.log(`[Stealth] ${msg}`, ...args);
  }
}

// ─── Convenience namespace ───────────────────────────────────────────────────
export const stealth = {
  isDev,
  shouldUpdatePresence,
  shouldFetch,
  recordError,
  canRetry,
  getCooldownRemaining,
  getIsFrozen,
  onFreeze,
  onThaw,
  installVisibilityManager,
  installActivityTracker,
  trackActivity,
  getLastRefreshTime,
  setLastRefreshTime,
  resetRefreshCooldown,
  log,
};

export default stealth;
