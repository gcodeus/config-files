const views = new WeakMap();
function chevron() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', 'm6 9 6 6 6-6');
  svg.append(path);return svg;
}
function enabledCopy(copy) {
  const lang = document.documentElement.lang.split('-')[0] || 'en';
  if (lang === 'en') return {count: n => `${n} enabled`};
  if (lang === 'ru') return {count: n => `Включено: ${n}`};
  if (lang === 'uk') return {count: n => `Увімкнено: ${n}`};
  return {count: n => `${copy.active}: ${n}`};
}

export function setupEnabledView(root, copy) {
  const workspace = root.querySelector('.homeOptionsWorkspace');
  if (!workspace) return;
  const labels = enabledCopy(copy);
  views.set(root, labels);

}

export function refreshEnabledView(root) {
  const labels = views.get(root) ?? {count: n => `${n} enabled`};
  for (const section of root.querySelectorAll('.collapsibleSection')) {
    const heading = section.querySelector('.activeFeatureCategoryTitle');
    if (!heading) continue;
    let button = heading.querySelector('button');
    if (!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.className = 'enabledPageToggle';
      const title = document.createElement('span');
      title.textContent = heading.textContent;
      const counter = document.createElement('span');
      counter.className = 'enabledPageCount';
      button.append(title, counter, chevron());
      button.setAttribute('aria-expanded', 'true');
      button.addEventListener('click', () => {
        const collapsed = button.getAttribute('aria-expanded') === 'true';
        button.setAttribute('aria-expanded', String(!collapsed));
        section.dataset.enabledCollapsed = String(collapsed);
      });
      heading.replaceChildren(button);
    }
    button.querySelector('.enabledPageCount').textContent = labels.count(Number(section.dataset.enabledFeatureCount ?? section.dataset.activeFeatureCount ?? 0));
  }
}

export function createEnabledStateRenderer(root, trigger, render, signal) {
  let retainedIds = null;
  const update = (activeIds, effectiveIds = null) => {
    if (signal?.aborted) return;
    if (retainedIds) {
      for (const id of activeIds) retainedIds.add(id);
    }
    const visibleIds = new Set([...(retainedIds ?? activeIds)]
      .filter(id => !effectiveIds || effectiveIds.has(id)));
    const focusedSection = document.activeElement?.closest('.collapsibleSection');
    if (focusedSection && ![...focusedSection.querySelectorAll('.ut-option-row')].some(row => visibleIds.has(row.dataset.featureId))) {
      trigger.focus({preventScroll: true});
    }
    render(root, visibleIds, activeIds);
    refreshEnabledView(root);
  };
  update.enter = () => { retainedIds ??= new Set(); };
  update.leave = () => { retainedIds = null; };
  return update;
}
