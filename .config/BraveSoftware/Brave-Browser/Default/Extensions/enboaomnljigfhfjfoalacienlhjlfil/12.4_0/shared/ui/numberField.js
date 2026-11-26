/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/** Shared NumberInput steppers; the native input owns keyboard and value semantics. */
export function mountNumberFields(root, { signal, onChange } = {}) {
  root.querySelectorAll('.ut-number-field[data-appearance="settings"]').forEach(field => {
    const input = field.querySelector('input[type="number"]');
    if (!input) return;
    const buttons = [...field.querySelectorAll('[data-number-step]')];
    const refresh = () => {
      const value = input.valueAsNumber;
      buttons.forEach(button => {
        const atLimit = Number(button.dataset.numberStep) > 0
          ? input.max !== '' && value >= Number(input.max)
          : input.min !== '' && value <= Number(input.min);
        button.disabled = input.disabled || input.readOnly || atLimit;
      });
    };
    buttons.forEach(button => {
      button.addEventListener('click', () => {
        if (input.disabled || input.readOnly) return;
        input.stepUp(Number(button.dataset.numberStep));
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }, { signal });
    });
    input.addEventListener('input', refresh, { signal });
    input.addEventListener('blur', () => queueMicrotask(refresh), { signal });
    input.addEventListener('change', () => { refresh(); onChange?.(); }, { signal });
    const observer = new MutationObserver(refresh);
    observer.observe(input, { attributes: true, attributeFilter: ['disabled', 'readonly', 'min', 'max', 'step', 'value'] });
    signal?.addEventListener('abort', () => observer.disconnect(), { once: true });
    refresh();
  });
}
