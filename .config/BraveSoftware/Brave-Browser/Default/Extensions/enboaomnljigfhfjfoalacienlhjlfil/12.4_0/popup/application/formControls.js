/** Shared form migration boundary for popup screens and dynamically mounted dialogs.
 * Existing controllers retain their native fields, validation and persistence APIs.
 */
import { mountPasswordVisibility } from '../../shared/ui/passwordVisibility.js';
import { mountNavigationIcons } from '../../shared/ui/navigationIcons.js';
import { mountTextarea } from '../../shared/ui/textarea.js';
import { mountNumberFields } from '../../shared/ui/numberField.js';

export function mountFormControls(root) {
  const controller = new AbortController();
  const { signal } = controller;
  const passwords = mountPasswordVisibility(root);
  const textareas = new Map();
  const numbers = new WeakSet();
  let nextId = 0;
  function associate(input) {
    const section = input.closest('.ut-form-section, .ut-field');
    const label = section?.querySelector('.ut-section-title, .ut-field__label');
    const description = section?.querySelector('.ut-section-description');
    section?.setAttribute('data-appearance', 'settings');
    label?.classList.add('ut-form-section__label');
    description?.classList.add('ut-form-section__description');
    if (label && !input.labels?.length && !input.hasAttribute('aria-label') && !input.hasAttribute('aria-labelledby')) {
      label.id ||= `${root.id || 'form'}-label-${++nextId}`;
      input.setAttribute('aria-labelledby', label.id);
    }
    if (description) {
      description.id ||= `${root.id || 'form'}-description-${++nextId}`;
      input.setAttribute('aria-describedby', [...(input.getAttribute('aria-describedby') || '').split(' ').filter(id => id !== description.id), description.id].filter(Boolean).join(' '));
    }
  }
  function refresh() {
    passwords.refresh();
    mountNavigationIcons(root);
    // Paint and hit geometry belong to the outer native row, never its contents.
    root.querySelectorAll('.ut-settings-list').forEach(list => {
      const candidates = list.matches('label.ut-control-label')
        ? [list] : list.querySelectorAll('.ut-control-label, .ut-menu-list__item');
      for (const row of candidates) {
        if (row.closest('.ut-settings-list') !== list) continue;
        row.classList.add('ut-setting-row');
      }
    });
    root.querySelectorAll('.ut-field__control:has(input.ut-input)').forEach(field => {
      field.classList.remove('ut-glass-surface');
      field.classList.add('ut-form-control', 'ut-form-state');
      field.dataset.appearance = 'settings';
      associate(field.querySelector('input'));
    });
    root.querySelectorAll('.ut-number-field').forEach(field => {
      if (field.dataset.appearance === 'settings' || numbers.has(field)) return;
      const input = field.querySelector('input[type="number"]');
      if (!input) return;
      numbers.add(field);
      field.dataset.appearance = 'settings';
      field.classList.add('ut-form-control', 'ut-form-state');
      input.classList.remove('ut-glass-surface');
      associate(input);
      const steps = document.createElement('span');
      steps.className = 'ut-number-field__steppers';
      steps.innerHTML = [1, -1].map(step => `<button type="button" data-number-step="${step}" aria-label="${step > 0 ? '+1' : '−1'}" tabindex="-1"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${step > 0 ? 'm4 10 4-4 4 4' : 'm4 6 4 4 4-4'}"/></svg></button>`).join('');
      input.after(steps);
      // Only this new field is mounted; existing Entry Confirmation keeps its owner.
      mountNumberFields({ querySelectorAll: () => [field] }, { signal });
    });
    root.querySelectorAll('input.ut-text-input:not(.ut-number-field__input)').forEach(input => {
      input.classList.remove('ut-glass-surface');
      input.classList.add('ut-form-control', 'ut-form-state');
      input.dataset.appearance = 'settings';
      associate(input);
    });
    root.querySelectorAll('textarea.ut-textarea:not([data-appearance="settings"])').forEach(input => {
      const section = input.closest('.ut-form-section') || input.parentElement;
      const legacyMeta = section.querySelector('.ut-field-meta');
      const legacyCounter = legacyMeta?.querySelector('.ut-field-counter');
      const legacyError = legacyMeta?.querySelector('.ut-field__error');
      const field = document.createElement('div');
      field.className = 'ut-textarea-field';
      input.before(field);
      field.append(input);
      input.classList.remove('ut-glass-surface');
      input.classList.add('ut-form-control', 'ut-form-state');
      input.dataset.appearance = 'settings';
      associate(input);
      // Legacy counters denote the existing 1000-character product limit.
      if (legacyCounter && input.maxLength < 0) input.maxLength = 1000;
      legacyCounter?.classList.add('ut-form-legacy-presentation');
      const component = mountTextarea(field, { signal, showCounter: Boolean(legacyCounter) || input.maxLength >= 0,
        validate: () => legacyError && !legacyError.hidden ? legacyError.textContent.trim() : "",
      });
      textareas.set(input, { field, component, legacyError, legacyMeta });
    });
    for (const [input, entry] of textareas) {
      if (!root.contains(input)) { entry.component.destroy(); textareas.delete(input); continue; }
      entry.field.hidden = input.hidden;
      entry.legacyError?.classList.toggle('ut-form-legacy-presentation', !input.hidden);
      // Preserve the business controller's validation trigger and localized copy.
      entry.component.setError(!input.hidden && entry.legacyError && !entry.legacyError.hidden
        ? entry.legacyError.textContent.trim() : '');
      entry.component.refresh();
    }
  }
  const observer = new MutationObserver(records => {
    // Component-owned counters/errors must not recursively trigger refresh.
    if (records.some(record => !record.target.closest?.('.ut-textarea-field__meta') &&
        !(record.type === 'attributes' && record.target.classList?.contains('ut-textarea-field')))) refresh();
  });
  root.addEventListener('ut-form-refresh', refresh, { signal });
  refresh();
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'value'] });
  return { refresh, destroy() { observer.disconnect(); controller.abort(); passwords.destroy(); textareas.clear(); } };
}
