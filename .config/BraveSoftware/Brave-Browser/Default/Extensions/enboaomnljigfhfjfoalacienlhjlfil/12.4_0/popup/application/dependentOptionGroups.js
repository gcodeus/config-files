/** UnTrap — dependent option composition. Persistence and entitlement remain in the option controller. */
import { createDependentSettingsGroup } from '../../shared/ui/dependentSettingsGroup.js';

const groups = new WeakMap();
export function createDependentOptionGroup({ option, master, optionsState, renderOption }) {
  const branches = [
    { value: false, options: option.childOffOptions ?? [] },
    { value: true, options: option.childOnOptions ?? [] },
  ].filter(branch => branch.options.length);
  if (!branches.length) return null;
  const dependents = branches.flatMap(branch => {
    branch.elements = branch.options.map(child => renderOption(child));
    return branch.elements;
  });
  const group = createDependentSettingsGroup({ master, dependents, showDependents: true });
  function setValue(value) {
    const checked = Boolean(value ?? option.defaultValue);
    group.masterControl.checked = checked;
    for (const branch of branches) {
      const visible = checked === branch.value;
      for (const element of branch.elements) {
        if (!visible && element.contains(element.ownerDocument.activeElement)) group.focusMaster();
        element.hidden = !visible;
        element.inert = !visible;
        element.classList.add('ut-dependent-settings-group__item');
        element.toggleAttribute('data-dependent-last', visible && element === branch.elements.at(-1));
      }
    }
    group.setShowDependents(branches.some(branch => checked === branch.value));
  }
  groups.set(group.element, { group, setValue });
  setValue(optionsState[option.id]);
  return group.element;
}

export function refreshDependentOptionGroups(root, readValue) {
  for (const element of root.querySelectorAll('.ut-dependent-settings-group')) {
    const entry = groups.get(element);
    if (entry) entry.setValue(readValue(entry.group.masterControl.id));
  }
}

/** One heading, separate cards for dependent groups and contiguous ordinary rows. */
export function splitDependentSettingsSurfaces(body) {
  if (!body.querySelector(':scope > .ut-dependent-settings-group')) return;
  const sequence = body.ownerDocument.createElement('div');
  sequence.className = 'ut-settings-sequence';
  let run;
  for (const row of [...body.children]) {
    if (row.classList.contains('ut-dependent-settings-group')) {
      sequence.append(row);
      run = null;
    } else {
      if (!run) {
        run = body.ownerDocument.createElement('div');
        run.className = 'ut-option-group ut-settings-list';
        sequence.append(run);
      }
      run.append(row);
    }
  }
  body.replaceWith(sequence);
}
