import { configureButton } from "../../../shared/ui/button.js";
import { interventionMark } from "./interventionShared.js";
import { getBreakInterventionCopy } from "./breakInterventionCopy.js";

// Presentation only. The host/SessionManager owns expiry and dismissal.
export function mountBreakIntervention({
  container,
  deadline,
  locale,
  canSkip = true,
  onSkip,
  onDeadline,
}) {
  const copy = getBreakInterventionCopy(locale);
  const abort = new AbortController();
  let reported = false,
    timer,
    busy = false;
  container.innerHTML = `<section class="break-intervention intervention-canvas" aria-labelledby="break-label">
    <div class="break-intervention__group">${interventionMark}
      <p class="break-intervention__timer" data-deadline role="timer" aria-live="off" dir="ltr"></p>
      <h1 id="break-label" class="break-intervention__label"></h1>
      <button type="button" class="ut-button break-intervention__skip" data-skip></button>
      <p class="sessionGateError" data-error role="alert" hidden></p>
    </div></section>`;
  const page = container.firstElementChild,
    display = page.querySelector("[data-deadline]"),
    label = page.querySelector("h1"),
    skip = page.querySelector("[data-skip]");
  skip.textContent = copy.skip;
  configureButton(skip, {variant: "text"});
  function update() {
    const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    const complete = seconds === 0;
    page.dataset.phase = complete
      ? "completing"
      : busy
        ? "returning"
        : "running";
    display.hidden = complete;
    // Preserve the product's total-minutes convention, including breaks over 1h.
    if (!complete)
      display.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    const title = complete ? copy.complete : copy.running;
    if (label.textContent !== title) label.textContent = title;
    skip.hidden = complete || !canSkip;
    skip.disabled = busy || complete;
    skip.setAttribute("aria-busy", String(busy));
    if (busy) skip.dataset.loading = "true";
    else delete skip.dataset.loading;
    if (complete && !reported) {
      reported = true;
      clearInterval(timer);
      label.setAttribute("role", "status");
      queueMicrotask(() => {
        if (!abort.signal.aborted) onDeadline();
      });
    }
  }
  skip.addEventListener(
    "click",
    () => {
      if (!skip.disabled) onSkip();
    },
    { signal: abort.signal },
  );
  for (const event of ["focus", "pageshow"])
    window.addEventListener(event, update, { signal: abort.signal });
  document.addEventListener("visibilitychange", update, {
    signal: abort.signal,
  });
  update();
  if (!reported) timer = setInterval(update, 250);
  return {
    setBusy(value) {
      busy = value;
      page.setAttribute("aria-busy", String(value));
      update();
    },
    destroy() {
      abort.abort();
      clearInterval(timer);
    },
  };
}
