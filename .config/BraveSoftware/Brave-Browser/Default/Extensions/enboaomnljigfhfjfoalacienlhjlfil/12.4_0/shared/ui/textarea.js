/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/** UnTrapGroup — Copyright © 2026 Yevhen Tretiakov. All rights reserved. */
let nextTextareaId = 0;

// Business validation/copy belongs to the caller; this component owns presentation.
export function mountTextarea(field, {
  value, placeholder, disabled, maxLength, showCounter = true, autoGrow = true,
  minHeight, maxHeight, labelledBy, describedBy, validate, onChange, signal,
} = {}) {
  const input = field.querySelector('textarea');
  if (!input) throw new TypeError('Textarea requires a native textarea');
  input.id ||= `ut-textarea-${++nextTextareaId}`;
  if (value !== undefined) input.value = value;
  if (placeholder !== undefined) input.placeholder = placeholder;
  if (disabled !== undefined) input.disabled = disabled;
  if (maxLength !== undefined) input.maxLength = maxLength;
  if (labelledBy) input.setAttribute('aria-labelledby', labelledBy);
  if (describedBy) input.setAttribute('aria-describedby', describedBy);
  if (minHeight !== undefined) input.style.setProperty('--ut-textarea-min-height', `${minHeight}px`);
  if (maxHeight !== undefined) input.style.setProperty('--ut-textarea-max-height', `${maxHeight}px`);

  const meta = document.createElement('div');
  meta.className = 'ut-textarea-field__meta';
  const message = document.createElement('p');
  message.className = 'ut-validation-message';
  message.id = `${input.id}-error`;
  message.setAttribute('aria-live', 'polite');
  message.hidden = true;
  meta.append(message);
  const counter = showCounter && input.maxLength >= 0 ? document.createElement('p') : null;
  if (counter) {
    counter.className = 'ut-textarea-field__counter';
    counter.id = `${input.id}-counter`;
    meta.append(counter); // Deliberately no live region on the counter.
  }
  field.append(meta);
  const descriptions = new Set((input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
  if (counter) descriptions.add(counter.id);
  const describe = () => input.setAttribute('aria-describedby', [...descriptions].join(' '));
  describe();
  let revealed = false;
  let disposed = false;
  let frame;
  let observedWidth;

  function resize() {
    if (!autoGrow || !input.getClientRects().length) return;
    const style = getComputedStyle(input);
    const min = parseFloat(style.minHeight) || 96;
    const max = Math.max(min, parseFloat(style.maxHeight) || 160);
    const scrollTop = input.scrollTop;
    // Measurement and final height happen in one frame, with no painted intermediate state.
    input.style.height = 'auto';
    input.style.overflowY = 'hidden';
    const needed = input.scrollHeight + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
    input.style.height = `${Math.max(min, Math.min(max, needed))}px`;
    input.style.overflowY = needed > max ? 'auto' : 'hidden';
    input.scrollTop = scrollTop;
  }
  function refresh() {
    if (disposed) return;
    if (counter) counter.textContent = `${input.value.length} / ${input.maxLength}`;
    resize();
  }
  function setError(error = '') {
    message.textContent = error;
    message.hidden = !error;
    if (error) {
      input.setAttribute('aria-invalid', 'true');
      descriptions.add(message.id);
    } else {
      input.removeAttribute('aria-invalid');
      descriptions.delete(message.id);
    }
    meta.hidden = !error && !counter;
    describe();
  }
  function validateNow() {
    revealed = true;
    const error = validate?.(input.value) || '';
    setError(error);
    return !error;
  }
  const onInput = () => {
    onChange?.(input.value);
    refresh();
    if (revealed) validateNow();
  };
  input.addEventListener('input', onInput);
  input.addEventListener('blur', validateNow);
  const observer = new ResizeObserver(entries => {
    const width = entries[0].contentRect.width;
    if (width === observedWidth) return;
    observedWidth = width;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(refresh);
  });
  observer.observe(field);
  document.fonts?.ready.then(() => { if (!disposed) refresh(); });
  function destroy() {
    disposed = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    input.removeEventListener('input', onInput);
    input.removeEventListener('blur', validateNow);
  }
  signal?.addEventListener('abort', destroy, { once: true });
  if (signal?.aborted) destroy();
  setError();
  refresh();
  return {
    input, refresh, validate: validateNow, setError, destroy,
    setValue(next) { input.value = next; refresh(); if (revealed) validateNow(); },
    setDisabled(next) { input.disabled = next; },
    clearError() { revealed = false; setError(); },
  };
}
