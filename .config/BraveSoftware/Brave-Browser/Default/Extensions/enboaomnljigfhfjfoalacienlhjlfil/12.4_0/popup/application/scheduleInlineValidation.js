/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { analyzeScheduleIntervals, analyzeScheduleGroups, scheduleValidationCodes as codes } from '../../shared/schedule/scheduleValidation.js';
import { getScheduleValidationMessage, activateScheduleGroup } from './scheduleBlockFlow.js';

// Reuse the scheduling engine's weekly overlap rules, including overnight ranges.
export function getRangeErrors(entries, editedOrder = new Map()) {
  const errors = new Map();
  for (const entry of entries) {
    const { from, to } = entry.interval;
    const result = analyzeScheduleIntervals([entry.interval]);
    if (!from || !to) errors.set(entry.row, 'incomplete');
    else if (!result.valid) errors.set(entry.row, result.code === codes.invalidIntervals ? 'unknown' : result.code);
  }
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i], b = entries[j];
      // Invalid individual ranges have higher-priority errors and no usable span.
      if (!analyzeScheduleIntervals([a.interval]).valid || !analyzeScheduleIntervals([b.interval]).valid) continue;
      const result = analyzeScheduleGroups({groups:[
        {days:a.days, intervals:[a.interval]}, {days:b.days, intervals:[b.interval]},
      ]});
      if (result.code !== codes.overlappingIntervals) continue;
      const owner = (editedOrder.get(a.row) ?? 0) > (editedOrder.get(b.row) ?? 0) ? a : b;
      if (!errors.has(owner.row)) errors.set(owner.row, codes.overlappingIntervals);
    }
  }
  return errors;
}

export function createScheduleInlineValidation(root, signal) {
  const revealed = new WeakSet();
  const edited = new Map();
  let revision = 0, messageId = 0;
  const entries = () => [...root.querySelectorAll('.scheduleGroup')].flatMap(group => {
    const days = [...group.querySelectorAll('.scheduleDay[aria-pressed="true"]')].map(day => day.dataset.scheduleDay);
    return [...group.querySelectorAll('.scheduleTimeRow')].map(row => ({row, days, interval: {
      from:row.querySelector('[data-schedule-time="from"]').value,
      to:row.querySelector('[data-schedule-time="to"]').value,
    }}));
  });
  function refresh({submit = false, focus = false} = {}) {
    const current = entries();
    for (const row of edited.keys()) if (!root.contains(row)) edited.delete(row);
    const errors = getRangeErrors(current, edited);
    for (const {row} of current) {
      if (submit) revealed.add(row);
      const code = revealed.has(row) ? errors.get(row) : null;
      let message = row.querySelector('.scheduleRangeError');
      if (code && !message) {
        message = root.ownerDocument.createElement('p');
        message.className = 'scheduleRangeError ut-validation-message';
        message.id = `scheduleRangeError-${++messageId}`;
        message.setAttribute('aria-live', 'polite');
        row.append(message);
      }
      if (message) {
        message.textContent = code ? getScheduleValidationMessage({code: code === 'incomplete' ? codes.invalidIntervals : code}) : '';
        message.hidden = !code;
      }
      row.toggleAttribute('data-invalid', Boolean(code));
      for (const control of row.querySelectorAll('select')) {
        if (code) {
          control.setAttribute('aria-invalid', 'true');
          control.setAttribute('aria-describedby', message.id);
        } else {
          control.removeAttribute('aria-invalid');
          control.removeAttribute('aria-describedby');
        }
      }
    }
    if (focus && errors.size) {
      const first = current.find(entry => errors.has(entry.row)).row;
      const group = first.closest('.scheduleGroup');
      activateScheduleGroup(root, [...root.querySelectorAll('.scheduleGroup')].indexOf(group));
      first.scrollIntoView({block:'nearest'});
      first.querySelector('select')?.focus({preventScroll:true});
    }
    return errors.size === 0;
  }
  root.addEventListener('input', event => {
    const row = event.target.closest('[data-schedule-time]')?.closest('.scheduleTimeRow');
    if (!row) return;
    edited.set(row, ++revision);
    refresh();
  }, {signal});
  root.addEventListener('change', event => {
    const row = event.target.closest('[data-schedule-time]')?.closest('.scheduleTimeRow');
    if (!row) return;
    edited.set(row, ++revision);
    if ([...row.querySelectorAll('select')].every(control => control.value)) revealed.add(row);
    refresh();
  }, {signal});
  root.addEventListener('focusout', event => {
    const row = event.target.closest('[data-schedule-time]')?.closest('.scheduleTimeRow');
    if (!row || !edited.has(row) || row.contains(event.relatedTarget)) return;
    revealed.add(row);
    refresh();
  }, {signal});
  return {refresh, submit: () => refresh({submit:true, focus:true})};
}
