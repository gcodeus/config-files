/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export function restrictToIntegerInput(input, signal) {
  if (!input) return;

  const integerPattern = /^\d+$/;
  const leadingZerosPattern = /^0+(?=\d)/;

  input.addEventListener(
    "beforeinput",
    (event) => {
      if (event.data && !integerPattern.test(event.data)) {
        event.preventDefault();
      }
    },
    { signal },
  );

  input.addEventListener(
    "input",
    () => {
      if (input.value.length > 1) {
        input.value = input.value.replace(leadingZerosPattern, "");
      }
    },
    { signal },
  );
}

export function shouldUseSyntheticDropdown(
  userAgent = globalThis.navigator?.userAgent ?? "",
) {
  return !(
    userAgent.includes("Safari") &&
    !/(?:Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS)/.test(userAgent)
  );
}

export function showDropdown(element) {
  if (!element || element.disabled) return false;

  if (typeof element.showPicker === "function") {
    try {
      element.showPicker();
      return true;
    } catch {
      // Fall through to the legacy browser-specific interaction below.
    }
  }

  if (!shouldUseSyntheticDropdown()) {
    element.focus?.({ preventScroll: true });
    return false;
  }

  const event = document.createEvent("MouseEvents");
  event.initMouseEvent("mousedown", true, true, window);
  element.dispatchEvent(event);
  return true;
}

export function showDropdownFromRow(event, row = event?.currentTarget) {
  if (!row || event?.target?.closest?.("select")) return false;

  const select = row.querySelector?.("select");
  if (!select || select.disabled) return false;

  event?.preventDefault?.();
  return showDropdown(select);
}

function selectedOptionLabel(select) {
  const option =
    select?.selectedOptions?.[0] ?? select?.options?.[select.selectedIndex];
  return option?.textContent?.trim?.() ?? "";
}

export function mountSelectHitAreas(root) {
  if (!root?.querySelectorAll) {
    return { refresh() {}, destroy() {} };
  }

  const documentObject = root.ownerDocument ?? globalThis.document;
  const records = new Map();

  function sync(record) {
    const label = selectedOptionLabel(record.select);
    if (record.value.textContent !== label) record.value.textContent = label;
  }

  function enhance(select) {
    const existing = records.get(select);
    if (existing) {
      sync(existing);
      return;
    }

    const row = select.closest?.(".ut-interactive, .ut-option-row");
    if (!row) return;

    const originalParent = select.parentElement;
    let wrapper = select.closest?.(".ut-select-wrap");
    if (!wrapper) {
      wrapper = documentObject.createElement("span");
      wrapper.className = "ut-select-wrap";
      originalParent.insertBefore(wrapper, select);
      wrapper.appendChild(select);
    }

    row.classList.add("ut-select-row");
    wrapper.classList.add("ut-select-wrap--row");

    const value = wrapper.querySelector(".ut-select-value") ?? documentObject.createElement("span");
    value.classList.add("ut-select-value");
    value.setAttribute("aria-hidden", "true");

    const adjacentChevron = Array.from(originalParent.children).find(
      (element) =>
        element !== wrapper &&
        element.matches?.("i.fa-chevron-right, i.fa-chevron-down"),
    );
    adjacentChevron?.remove();
    const chevron = wrapper.querySelector("span.ut-select-chevron") ?? documentObject.createElement("span");
    chevron.classList.add("ut-select-chevron");
    chevron.setAttribute("aria-hidden", "true");

    wrapper.insertBefore(value, select);
    wrapper.insertBefore(chevron, select);

    const record = { select, value };
    records.set(select, record);
    sync(record);
  }

  function refresh() {
    // Recommended and managed options use native option rows without the
    // generic interaction class. They need the same native hit target.
    root.querySelectorAll(":is(.ut-interactive, .ut-option-row) select").forEach(enhance);
    records.forEach((record, select) => {
      if (root.contains?.(select) === false) {
        records.delete(select);
        return;
      }
      sync(record);
    });
  }

  function handleChange(event) {
    const record = records.get(event.target);
    if (record) sync(record);
  }

  const MutationObserverClass =
    documentObject?.defaultView?.MutationObserver ?? globalThis.MutationObserver;
  const observer = MutationObserverClass
    ? new MutationObserverClass(refresh)
    : null;

  root.addEventListener?.("change", handleChange, true);
  observer?.observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  refresh();

  return {
    refresh,
    destroy() {
      observer?.disconnect();
      root.removeEventListener?.("change", handleChange, true);
      records.clear();
    },
  };
}

export function inputBlocksClear(root) {
  const inputs = root.querySelectorAll(".verification-input");

  inputs.forEach((input) => {
    input.value = "";
  });
}

export function inputsBlocksHandler(verifyEmailButton, verificationCode, root) {
  const inputs = root.querySelectorAll(".verification-input");

  function updateVerificationCode() {
    verificationCode.value = Array.from(inputs)
      .map((input) => input.value)
      .join("");

    if (verifyEmailButton) {
      if (verificationCode.value.length === 6 && verifyEmailButton.getAttribute("aria-busy") !== "true") {
        verifyEmailButton.removeAttribute("disabled");
      } else {
        verifyEmailButton.setAttribute("disabled", "");
      }
    }
  }

  inputs.forEach((input, index) => {
    input.addEventListener("input", (e) => {
      const value = e.target.value;

      // Allow only single digit
      if (value.length > 1) {
        e.target.value = value.slice(0, 1);
      }

      // Move to next input if current is filled, or blur if last input
      if (value.length === 1) {
        if (index < inputs.length - 1) {
          inputs[index + 1].focus();
        } else {
          input.blur(); // Remove focus from last input
        }
      }

      // Validate input
      if (value && !/^[0-9]$/.test(value)) {
        e.target.value = "";
      }

      updateVerificationCode();
    });

    input.addEventListener("keydown", (e) => {
      // Move to previous input on backspace if empty
      if (e.key === "Backspace" && !input.value && index > 0) {
        inputs[index - 1].focus();
      }

      // If the input has a value and a digit key is pressed, clear the input first
      if (input.value && /^[0-9]$/.test(e.key)) {
        input.value = ""; // Clear the existing value before new input
      }

      if (e.key === "Backspace") {
        setTimeout(updateVerificationCode, 0);
      }
    });

    // Handle paste event
    input.addEventListener("paste", (e) => {
      e.preventDefault();
      const pastedData = e.clipboardData.getData("text").replace(/\D/g, "");
      if (pastedData.length) {
        for (let i = 0; i < inputs.length && i < pastedData.length; i++) {
          inputs[i].value = pastedData[i];
          if (i < inputs.length - 1 && i < pastedData.length - 1) {
            inputs[i + 1].focus();
          } else {
            inputs[i].blur();
          }
        }
      }

      updateVerificationCode();
    });
  });
}
