import { configureButton } from "../../../shared/ui/button.js";
import { getSessionConfiguratorCopy } from "./sessionConfiguratorCopy.js";

const icon =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 7 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 17l9 5 9-5"/></svg>';

const symbol = (path, cls = "") =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const chevron = symbol('<path d="m6 9 6 6 6-6"/>', "configChevron");
const plus = symbol('<path d="M12 5v14M5 12h14"/>', "configPlus");
const clock = symbol(
  '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  "configClock",
);
const check = symbol('<path d="m5 12 4 4L19 6"/>', "configCheck");

export function mountSessionConfigurator({
  container,
  locale = "en",
  environments = [],
  selectedId,
  canChoose,
  showPreset,
  timeEnabled,
  values,
  onPreset,
  onChange,
  onStart,
}) {
  const c = getSessionConfiguratorCopy(locale);
  const abort = new AbortController(),
    { signal } = abort;
  let current = { ...values },
    selected = selectedId,
    busy = false;
  const custom = { duration: false, inactivity: false };
  const valid = { duration: true, inactivity: true };
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    e.className = cls ?? "";
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const listen = (e, type, fn) => e.addEventListener(type, fn, { signal });
  const form = el("section", "sessionConfigurator");
  form.setAttribute("aria-labelledby", "config-title");
  const header = el("header", "configHeader"),
    title = el("h1", "", c[0]);
  title.id = "config-title";
  header.append(title, el("p", "", c[1]));
  form.append(header);
  const preset = el("section", "configSection");
  preset.append(el("h2", "", c[2]), el("p", "", c[3]));
  const trigger = el(
    "button",
    "ut-button ut-form-control ut-form-state configPreset",
  );
  trigger.type = "button";
  trigger.dataset.variant = "secondary";
  trigger.dataset.environmentPicker = "";
  trigger.innerHTML = icon;
  const name = el("span");
  trigger.append(name);
  trigger.insertAdjacentHTML("beforeend", chevron);
  trigger.setAttribute("aria-haspopup", "listbox");
  trigger.setAttribute("aria-expanded", "false");
  const menu = el("div", "configPopover");
  menu.id = "config-presets";
  menu.setAttribute("role", "listbox");
  menu.setAttribute("aria-label", c[2]);
  menu.hidden = true;
  trigger.setAttribute("aria-controls", menu.id);
  preset.append(trigger, menu);
  if (showPreset) form.append(preset);
  const sections = [];
  const minute = (n) =>
    new Intl.NumberFormat(locale, {
      style: "unit",
      unit: "minute",
      unitDisplay: "short",
    }).format(n);
  function close() {
    menu.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
  }
  function position() {
    const r = trigger.getBoundingClientRect(),
      gap = 6,
      spaceBelow = innerHeight - r.bottom - gap - 8,
      spaceAbove = r.top - gap - 8;
    const height = Math.min(280, Math.max(spaceBelow, spaceAbove));
    menu.style.width = Math.min(r.width, innerWidth - 32) + "px";
    menu.style.left =
      Math.max(16, Math.min(r.left, innerWidth - menu.offsetWidth - 16)) + "px";
    menu.style.maxHeight = Math.max(40, height) + "px";
    menu.style.top =
      (spaceBelow >= Math.min(240, spaceAbove)
        ? r.bottom + gap
        : Math.max(8, r.top - gap - Math.min(menu.scrollHeight, height))) +
      "px";
  }
  function open() {
    if (!canChoose || busy || !environments.length) return;
    menu.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    position();
    (
      menu.querySelector('[aria-selected="true"]') ?? menu.firstElementChild
    )?.focus();
  }
  function refreshPreset() {
    name.textContent =
      environments.find((e) => e.id === selected)?.name ?? c[18];
    trigger.disabled = !canChoose || !environments.length || busy;
    for (const option of menu.children) {
      option.disabled = busy || !canChoose;
      option.setAttribute(
        "aria-selected",
        String(option.dataset.id === selected),
      );
    }
  }
  environments.forEach((env) => {
    const option = el("button", "ut-button ut-menu-option");
    option.dataset.variant = "ghost";
    option.append(el("span", "configOptionName", env.name));
    option.insertAdjacentHTML("beforeend", check);
    option.type = "button";
    option.role = "option";
    option.dataset.id = env.id;
    option.tabIndex = -1;
    listen(option, "click", () => {
      if (busy || !canChoose) return;
      selected = env.id;
      close();
      refreshPreset();
      const next = onPreset(selected);
      if (next) {
        current = { ...next };
        for (const s of sections) s.reset();
      }
      refresh();
      trigger.focus();
    });
    menu.append(option);
  });
  listen(trigger, "click", () => (menu.hidden ? open() : close()));
  listen(trigger, "keydown", (e) => {
    if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      open();
    }
  });
  listen(menu, "keydown", (e) => {
    const options = [...menu.children],
      index = options.indexOf(document.activeElement);
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
      trigger.focus();
    } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      options[
        e.key === "Home"
          ? 0
          : e.key === "End"
            ? options.length - 1
            : (index + (e.key === "ArrowUp" ? -1 : 1) + options.length) %
              options.length
      ]?.focus();
    } else if (e.key === "Tab") close();
  });
  listen(document, "pointerdown", (e) => {
    if (!preset.contains(e.target)) close();
  });
  listen(document, "focusin", (e) => {
    if (!preset.contains(e.target)) close();
  });
  listen(window, "resize", () => {
    if (!menu.hidden) position();
  });
  listen(document, "scroll", (e) => {
    if (!menu.hidden && !menu.contains(e.target)) position();
  });
  function timeSection(key, property, index, choices, max) {
    const section = el("section", "configSection"),
      heading = el("h2", "", c[index]);
    heading.id = "config-" + key;
    section.append(heading, el("p", "", c[index + 1]));
    const group = el("div", "configChoices");
    group.role = "radiogroup";
    group.setAttribute("aria-labelledby", heading.id);
    const radios = choices.map((value) => {
      const label = el("label", "configChoice ut-segmented-control__radio");
      const input = el("input");
      input.type = "radio";
      input.name = "config-" + key;
      input.value = value === null ? "off" : String(value);
      input.dataset[key] = value === null ? "off" : String(value);
      const text = el("span", "ut-segmented-control__option");
      text.dataset.appearance = "schedule";
      text.textContent =
        value === null
          ? c[key === "duration" ? 9 : 10]
          : new Intl.NumberFormat(locale, {
              style: "unit",
              unit: value >= 60 ? "hour" : "minute",
              unitDisplay: "narrow",
            }).format(value >= 60 ? value / 60 : value);
      label.append(input, text);
      group.append(label);
      listen(input, "change", () => {
        current[property] = value;
        custom[key] = false;
        valid[key] = true;
        field.hidden = true;
        refresh();
        publish();
      });
      return { input, value };
    });
    const customButton = el("button", "ut-button configCustomAction", c[8]);
    customButton.type = "button";
    customButton.dataset.variant = "ghost";
    customButton.dataset.appearance = "text";
    customButton.insertAdjacentHTML("afterbegin", plus);
    customButton.setAttribute("aria-expanded", "false");
    const field = el("div", "configCustomField");
    field.hidden = true;
    field.id = "config-custom-" + key;
    customButton.setAttribute("aria-controls", field.id);
    const label = el("label", "", c[16]),
      input = el("input", "ut-text-input ut-form-control ut-form-state");
    input.dataset.appearance = "settings";
    input.type = "number";
    input.min = "1";
    input.max = String(max);
    input.step = "1";
    input.required = true;
    input.inputMode = "numeric";
    input.id = field.id + "-input";
    input.dataset["custom" + key[0].toUpperCase() + key.slice(1)] = "";
    label.htmlFor = input.id;
    const error = el("p", "configValidation", c[17].replace("{max}", max));
    error.id = field.id + "-error";
    error.hidden = true;
    error.setAttribute("aria-live", "polite");
    input.setAttribute("aria-describedby", error.id);
    field.append(label, input, error);
    function validate() {
      const n = Number(input.value);
      valid[key] =
        input.value !== "" && Number.isInteger(n) && n >= 1 && n <= max;
      error.hidden = valid[key];
      input.setAttribute("aria-invalid", String(!valid[key]));
      if (valid[key]) current[property] = n;
      refresh();
      if (valid[key]) publish();
    }
    listen(input, "input", validate);
    listen(customButton, "click", () => {
      custom[key] = true;
      field.hidden = false;
      input.value = String(current[property] ?? 45);
      validate();
      input.focus();
    });
    section.append(group, customButton, field);
    form.append(section);
    const api = {
      reset() {
        custom[key] = !choices.includes(current[property]);
        valid[key] = true;
        field.hidden = !custom[key];
        input.value = String(current[property] ?? 45);
        error.hidden = true;
        input.removeAttribute("aria-invalid");
      },
      refresh() {
        radios.forEach(({ input, value }) => {
          input.checked = !custom[key] && current[property] === value;
          input.disabled = busy;
          input.nextElementSibling.setAttribute(
            "aria-pressed",
            String(input.checked),
          );
        });
        customButton.disabled = busy;
        customButton.setAttribute("aria-expanded", String(custom[key]));
        input.disabled = busy;
      },
    };
    api.reset();
    sections.push(api);
  }
  if (timeEnabled) {
    timeSection(
      "duration",
      "durationMinutes",
      4,
      [5, 10, 15, 20, 30, 60, 120, null],
      1440,
    );
    timeSection(
      "inactivity",
      "inactivityTimeoutMinutes",
      6,
      [null, 10, 15, 20, 30],
      120,
    );
  }
  const error = el("p", "sessionGateError");
  error.dataset.error = "";
  error.hidden = true;
  error.setAttribute("role", "alert");
  const footer = el("footer", "configFooter"),
    summary = el("p", "configSummary");
  summary.setAttribute("aria-live", "polite");
  const start = el("button", "ut-button configStart", c[11]);
  configureButton(start, {variant: "primary", size: "large"});
  start.dataset.start = "";
  start.type = "button";
  footer.append(summary, start);
  form.append(error, footer);
  container.append(form);
  function publish() {
    onChange({
      ...current,
      durationInfinite: current.durationMinutes === null,
      hasTemporaryDurationOverride: true,
      hasTemporaryInactivityOverride: true,
    });
  }
  function refresh() {
    sections.forEach((s) => s.refresh());
    start.disabled = busy || !valid.duration || !valid.inactivity || !selected;
    start.setAttribute("aria-busy", String(busy));
    if (busy) start.dataset.loading = "true";
    else delete start.dataset.loading;
    summary.replaceChildren();
    if (timeEnabled) {
      summary.insertAdjacentHTML("beforeend", clock);
      const summaryText = el("span", "configSummaryText");
      summary.append(summaryText);
      for (const [value, no, unit] of [
        [current.durationMinutes, c[12], c[14]],
        [current.inactivityTimeoutMinutes, c[13], c[15]],
      ])
        summaryText.append(
          el("span", "", value === null ? no : `${minute(value)} ${unit}`),
        );
    }
    refreshPreset();
  }
  listen(start, "click", () => {
    if (start.disabled) return;
    onStart({
      ...current,
      durationInfinite: current.durationMinutes === null,
      hasTemporaryDurationOverride: true,
      hasTemporaryInactivityOverride: true,
    });
  });
  refresh();
  return {
    setBusy(value) {
      // Readiness probes repeat the current busy state. Do not close a picker
      // that the user opened while no command was pending.
      if (busy === value) return;
      busy = value;
      close();
      refresh();
    },
    destroy() {
      abort.abort();
    },
  };
}
