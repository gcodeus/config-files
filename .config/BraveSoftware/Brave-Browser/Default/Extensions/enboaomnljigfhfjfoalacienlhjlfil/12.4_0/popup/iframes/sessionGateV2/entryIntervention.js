import { configureButton } from "../../../shared/ui/button.js";
import { getPhraseInterventionCopy } from "./phraseInterventionCopy.js";
import { getEntryInterventionCopy } from './entryInterventionCopy.js';

// Presentation only: the session manager still validates timing and the typed phrase.
export function mountEntryIntervention({ container, entry, availableAt, locale, notNowLabel, onDecline, onConfirm }) {
  const copy = getEntryInterventionCopy(locale);
  const phraseCopy = getPhraseInterventionCopy(locale);
  const duration = Math.max(0, Number(entry.countdownSeconds) || (availableAt - Date.now()) / 1000);
  const state = { busy: false, confirmation: false, phase: 'waiting' };
  container.innerHTML = `<section class="entry-intervention intervention-canvas" aria-labelledby="entry-title">
    <div class="entry-intervention__group">
      <div class="entry-intervention__message"><h1 id="entry-title"></h1>
        <div class="entry-intervention__prompt" hidden>
          <label for="entry-phrase"></label><p id="entry-phrase-reference" class="entry-intervention__phrase" dir="auto"></p>
          <textarea id="entry-phrase" class="ut-form-control ut-form-state" rows="3" aria-describedby="entry-phrase-reference" dir="auto" maxlength="1000" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
        </div>
      </div>
      <div class="entry-intervention__countdown" aria-live="off">
        <div class="entry-intervention__progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" hidden><span></span></div>
        <span class="entry-intervention__remaining" hidden></span>
      </div>
      <div class="entry-intervention__actions">
        <button type="button" class="entry-intervention__decline" data-decline></button>
        <button type="button" class="entry-intervention__continue" data-confirm disabled></button>
      </div>
      <p class="sessionGateError" data-error role="alert" hidden></p>
    </div>
  </section>`;
  const page = container.firstElementChild;
  const heading = page.querySelector('h1');
  heading.textContent = entry.message;
  const region = page.querySelector('.entry-intervention__message');
  const prompt = page.querySelector('.entry-intervention__prompt');
  const input = page.querySelector('textarea');
  page.querySelector('label').textContent = phraseCopy.label;
  input.placeholder = phraseCopy.placeholder;
  page.querySelector('.entry-intervention__phrase').textContent = entry.confirmationPrompt ?? '';
  const decline = page.querySelector('[data-decline]');
  const proceed = page.querySelector('[data-confirm]');
  const progress = page.querySelector('.entry-intervention__progress');
  const remaining = page.querySelector('.entry-intervention__remaining');
  decline.textContent = notNowLabel;
  progress.setAttribute('aria-label', copy.countdown);
  // Animate independently of the countdown's polling interval. The deadline still
  // controls availability; this animation is presentation only.
  const remainingMs = Math.max(0, availableAt - Date.now());
  const initialProgress = duration > 0
    ? Math.max(0, Math.min(1, 1 - remainingMs / (duration * 1000))) : 1;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let progressAnimation = !reducedMotion.matches && entry.countdownStyle === 'subtle' && remainingMs > 0 && duration > 0
    ? progress.firstElementChild.animate(
      [{ transform: `scaleX(${initialProgress})` }, { transform: 'scaleX(1)' }],
      { duration: remainingMs, easing: 'linear', fill: 'forwards' },
    ) : null;
  function update() {
    const seconds = Math.max(0, Math.ceil((availableAt - Date.now()) / 1000));
    state.phase = state.busy ? 'proceeding' : seconds > 0 ? 'waiting' : state.confirmation ? 'confirmation' : 'ready';
    page.dataset.phase = state.phase;
    page.setAttribute('aria-busy', String(state.busy));
    decline.disabled = state.busy;
    proceed.disabled = state.busy || seconds > 0 || (state.confirmation && (!(entry.confirmationPrompt ?? '').trim() || input.value.trim() !== (entry.confirmationPrompt ?? '').trim()));
    input.disabled = state.busy;
    const proceedLabel = state.confirmation ? phraseCopy.proceed : copy.continue;
    // Focus/visibility refreshes can occur between pointerdown and pointerup.
    // Preserve the label node so the in-flight click keeps its original target.
    if (proceed.textContent !== proceedLabel) proceed.textContent = proceedLabel;
    configureButton(decline, { variant: "protective", size: "large", fullWidth: true });
    configureButton(proceed, { variant: "text", size: "default", fullWidth: false });
    proceed.dataset.loading = String(state.busy);
    proceed.setAttribute("aria-busy", String(state.busy));
    progress.hidden = entry.countdownStyle !== 'subtle' || duration === 0 || seconds === 0;
    progress.setAttribute('aria-hidden', String(progress.hidden));
    remaining.hidden = entry.countdownStyle !== 'detailed' || seconds === 0;
    if (!progress.hidden) {
      const percent = Math.max(0, Math.min(100, (1 - (availableAt - Date.now()) / (duration * 1000)) * 100));
      progress.setAttribute('aria-valuenow', String(Math.round(percent)));
      if (!progressAnimation || reducedMotion.matches) progress.firstElementChild.style.transform = `scaleX(${percent / 100})`;
    }
    const remainingText = seconds ? copy.remaining(seconds) : '';
    if (remaining.textContent !== remainingText) remaining.textContent = remainingText;
    if (seconds === 0) clearInterval(timer);
  }
  function fit() {
    if (state.confirmation) {
      const reference = page.querySelector('.entry-intervention__phrase');
      reference.tabIndex = reference.scrollHeight > reference.clientHeight + 1 ? 0 : -1;
    }
    if (!state.confirmation) {
      for (const tier of ['short', 'medium', 'long']) {
        page.dataset.messageSize = tier;
        if (heading.scrollHeight <= region.clientHeight + 1) break;
      }
    }
    region.tabIndex = !state.confirmation && region.scrollHeight > region.clientHeight + 1 ? 0 : -1;
  }
  decline.addEventListener('click', () => { if (!state.busy) onDecline(); });
  proceed.addEventListener('click', () => {
    // Recheck the authoritative deadline even if polling was throttled or a
    // caller dispatched an event directly. Animation never grants access.
    update();
    if (proceed.disabled) return;
    if (entry.requirePrompt && !state.confirmation) {
      page.dataset.step = 'phrase';
      heading.textContent = phraseCopy.title;
      delete page.dataset.messageSize;
      page.querySelector('.entry-intervention__countdown').hidden = true;
      state.confirmation = true;
      prompt.hidden = false;
      update(); fit(); input.focus({preventScroll:true});
      container.scrollTop = 0;
      return;
    }
    // Only edge whitespace is ignored in the input. Send the captured canonical
    // phrase after validation so the background retains its exact-match guard.
    onConfirm(state.confirmation ? entry.confirmationPrompt : '');
  });
  input.addEventListener('input', () => {
    input.style.height = '80px';
    input.style.height = `${Math.min(240, Math.max(80, input.scrollHeight + 2))}px`;
    update();
  });
  const observer = new ResizeObserver(fit);
  observer.observe(page);
  const timer = setInterval(update, 100);
  function refreshMotion() {
    progressAnimation?.cancel();
    progressAnimation = null;
    update();
  }
  reducedMotion.addEventListener('change', refreshMotion);
  document.addEventListener('visibilitychange', update);
  window.addEventListener('focus', update);
  update(); fit();
  return {
    setBusy(value) {
      state.busy = value;
      update();
    },
    destroy() {
      progressAnimation?.cancel(); clearInterval(timer); observer.disconnect();
      reducedMotion.removeEventListener('change', refreshMotion);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('focus', update);
    },
  };
}
