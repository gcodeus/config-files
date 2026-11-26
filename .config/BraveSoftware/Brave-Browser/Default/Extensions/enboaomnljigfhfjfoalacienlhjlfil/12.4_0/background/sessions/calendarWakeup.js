import { getConst } from "../../shared/constants/storageKeys.js";

export const CALENDAR_WATCH_ALARM = "untrap-calendar-watch-v1";

// Native alarms survive background suspension. The in-memory timer only improves
// latency while this context is alive; it does not promise execution during sleep.
export function createCalendarWakeup({ browserApi, repository, onWake,
  clock = { now: () => Date.now() }, timers = globalThis,
  zone = () => `${Intl.DateTimeFormat().resolvedOptions().timeZone}|${new Date().getTimezoneOffset()}`,
}) {
  let disposed = false;
  let timer = null;
  let timerAt = null;
  let deadline = Infinity;
  let lastZone = zone();
  let armed = null;

  function isDue() {
    return Number.isFinite(deadline) && (zone() !== lastZone || deadline <= clock.now());
  }

  function schedule() {
    if (disposed || !Number.isFinite(deadline)) {
      timers.clearTimeout(timer); timer = null; timerAt = null;
      return;
    }
    const at = Math.max(clock.now() + 100, Math.min(deadline, clock.now() + 5000));
    if (timer !== null && timerAt <= at) return;
    timers.clearTimeout(timer);
    timerAt = at;
    timer = timers.setTimeout(() => {
      timer = null; timerAt = null;
      if (disposed) return;
      if (isDue()) {
        Promise.resolve().then(onWake).catch(error => {
          console.error("Calendar wakeup failed", error);
        }).finally(schedule);
      } else schedule();
    }, at - clock.now());
    timer?.unref?.();
  }

  return {
    isDue,
    acknowledgeZone() { lastZone = zone(); },
    async sync() {
      if (disposed) return;
      const store = await repository.get([
        getConst.environmentAutomationRuntime, getConst.accessPolicyRuntime,
      ]);
      if (disposed) return;
      deadline = [store[getConst.environmentAutomationRuntime]?.nextBoundaryAt,
        store[getConst.accessPolicyRuntime]?.scheduledBlock?.nextBoundaryAt]
        .filter(value => Number.isFinite(value) && value > 0)
        .reduce((minimum, value) => Math.min(minimum, value), Infinity);
      const active = Number.isFinite(deadline);
      if (armed !== active) {
        if (active) await browserApi.alarms?.create?.(CALENDAR_WATCH_ALARM, { periodInMinutes: 1 });
        else await browserApi.alarms?.clear?.(CALENDAR_WATCH_ALARM);
        armed = active;
      }
      schedule();
    },
    dispose() { disposed = true; timers.clearTimeout(timer); timer = null; },
  };
}
