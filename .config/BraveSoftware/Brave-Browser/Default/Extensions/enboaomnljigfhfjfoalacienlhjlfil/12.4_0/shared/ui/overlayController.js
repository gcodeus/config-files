/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not(:disabled)",
  "input:not(:disabled)",
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  "[contenteditable]",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

const overlayStacks = new WeakMap();
const documentLocks = new WeakMap();
const inertLocks = new WeakMap();

function stackFor(documentRef) {
  const stack = overlayStacks.get(documentRef) ?? [];
  overlayStacks.set(documentRef, stack);
  return stack;
}

function isUnavailable(element) {
  if (
    element.hidden ||
    element.getAttribute?.("aria-hidden") === "true" ||
    element.closest?.("[hidden], [inert]")
  ) {
    return true;
  }
  if (
    typeof element.getClientRects === "function" &&
    element.getClientRects().length === 0
  ) {
    return true;
  }
  return false;
}

export function getOverlayFocusableElements(surface) {
  return [...surface.querySelectorAll(FOCUSABLE_SELECTOR)].filter(
    (element) => !isUnavailable(element),
  );
}

export function getOverlayBackgroundElements(overlay) {
  const background = new Set();
  let current = overlay;
  const body = overlay.ownerDocument?.body;

  while (current?.parentElement) {
    const parent = current.parentElement;
    for (const sibling of parent.children) {
      if (
        sibling !== current &&
        !sibling.matches?.("script, style, link, template")
      ) {
        background.add(sibling);
      }
    }
    if (parent === body) break;
    current = parent;
  }

  return [...background];
}

function lockElement(element) {
  const record = inertLocks.get(element);
  if (record) {
    record.count += 1;
    return;
  }
  inertLocks.set(element, {
    count: 1,
    wasInert: element.inert === true,
  });
  element.inert = true;
}

function unlockElement(element) {
  const record = inertLocks.get(element);
  if (!record) return;
  record.count -= 1;
  if (record.count > 0) return;
  element.inert = record.wasInert;
  inertLocks.delete(element);
}

function lockDocument(documentRef) {
  const record = documentLocks.get(documentRef);
  if (record) {
    record.count += 1;
    return;
  }

  const { documentElement, body } = documentRef;
  documentLocks.set(documentRef, {
    count: 1,
    documentOverflow: documentElement.style.overflow,
    documentOverscrollBehavior: documentElement.style.overscrollBehavior,
    bodyOverflow: body.style.overflow,
    bodyOverscrollBehavior: body.style.overscrollBehavior,
  });
  documentElement.style.overflow = "hidden";
  documentElement.style.overscrollBehavior = "none";
  body.style.overflow = "hidden";
  body.style.overscrollBehavior = "none";
}

function unlockDocument(documentRef) {
  const record = documentLocks.get(documentRef);
  if (!record) return;
  record.count -= 1;
  if (record.count > 0) return;

  const { documentElement, body } = documentRef;
  documentElement.style.overflow = record.documentOverflow;
  documentElement.style.overscrollBehavior =
    record.documentOverscrollBehavior;
  body.style.overflow = record.bodyOverflow;
  body.style.overscrollBehavior = record.bodyOverscrollBehavior;
  documentLocks.delete(documentRef);
}

function focusElement(element) {
  if (!element?.isConnected || typeof element.focus !== "function") return;
  element.focus({ preventScroll: true });
}

export function createOverlayController({
  overlay,
  surface = overlay?.querySelector?.(".ut-surface"),
  trigger = null,
  signal,
  closeDuration = 260,
  initialFocus = "surface",
  dismissOnBackdrop = true,
  dismissOnEscape = true,
  canDismiss = () => true,
  isolateBackground = true,
  lockScroll = true,
  restoreFocus = true,
  onStateChange = () => {},
} = {}) {
  if (!overlay || !surface) {
    throw new TypeError("OverlayController requires an overlay and surface");
  }

  const documentRef = overlay.ownerDocument;
  const windowRef = documentRef.defaultView ?? globalThis;
  const lifecycle = new AbortController();
  const stack = stackFor(documentRef);
  let backgroundElements = [];
  let restoreTarget = null;
  let environmentActive = false;
  let closeSequence = 0;
  let closeTimer = null;
  let cancelFrame = () => {};
  let cancelTransition = () => {};
  let destroyed = false;

  function isTopmost() {
    return stack.at(-1) === controller;
  }

  function setState(state, reason) {
    overlay.dataset.state = state;
    onStateChange({ state, reason, overlay, surface });
  }

  function activateEnvironment() {
    if (environmentActive) return;
    environmentActive = true;
    if (isolateBackground) {
      backgroundElements = getOverlayBackgroundElements(overlay);
      backgroundElements.forEach(lockElement);
    }
    if (lockScroll) lockDocument(documentRef);
    const previousIndex = stack.indexOf(controller);
    if (previousIndex >= 0) stack.splice(previousIndex, 1);
    stack.push(controller);
  }

  function deactivateEnvironment() {
    if (!environmentActive) return;
    environmentActive = false;
    backgroundElements.forEach(unlockElement);
    backgroundElements = [];
    if (lockScroll) unlockDocument(documentRef);
    const index = stack.indexOf(controller);
    if (index >= 0) stack.splice(index, 1);
  }

  function cancelPendingClose() {
    closeSequence += 1;
    if (closeTimer !== null) windowRef.clearTimeout(closeTimer);
    closeTimer = null;
    cancelTransition();
    cancelTransition = () => {};
  }

  function cancelPendingFrame() {
    cancelFrame();
    cancelFrame = () => {};
  }

  function focusInitialTarget() {
    let target = surface;
    if (initialFocus === "first") {
      target = getOverlayFocusableElements(surface)[0] ?? surface;
    } else if (typeof initialFocus === "string" && initialFocus !== "surface") {
      target = surface.querySelector(initialFocus) ?? surface;
    } else if (typeof initialFocus === "function") {
      target = initialFocus({ overlay, surface }) ?? surface;
    } else if (initialFocus?.nodeType === 1) {
      target = initialFocus;
    }
    focusElement(target);
  }

  function scheduleOpenFrame(reason) {
    const requestFrame = windowRef.requestAnimationFrame?.bind(windowRef) ??
      ((callback) => windowRef.setTimeout(callback, 0));
    const cancelRequest = windowRef.cancelAnimationFrame?.bind(windowRef) ??
      windowRef.clearTimeout?.bind(windowRef);
    const frameId = requestFrame(() => {
      cancelFrame = () => {};
      if (destroyed || overlay.dataset.state !== "opening") return;
      setState("open", reason);
      focusInitialTarget();
    });
    cancelFrame = () => cancelRequest?.(frameId);
  }

  function open({ reason = "programmatic" } = {}) {
    if (destroyed || overlay.dataset.state === "open") return;
    cancelPendingClose();
    cancelPendingFrame();
    restoreTarget =
      documentRef.activeElement && documentRef.activeElement !== documentRef.body
        ? documentRef.activeElement
        : trigger;
    overlay.hidden = false;
    overlay.removeAttribute("aria-hidden");
    trigger?.setAttribute("aria-expanded", "true");
    activateEnvironment();
    setState("opening", reason);
    scheduleOpenFrame(reason);
  }

  function finishClose(sequence, { shouldRestoreFocus, reason }) {
    if (sequence !== closeSequence) return;
    cancelPendingFrame();
    cancelTransition();
    cancelTransition = () => {};
    closeTimer = null;
    overlay.hidden = true;
    overlay.setAttribute("aria-hidden", "true");
    setState("closed", reason);
    deactivateEnvironment();
    surface.style.removeProperty("--ut-overlay-drag-y");
    if (shouldRestoreFocus) focusElement(restoreTarget ?? trigger);
    restoreTarget = null;
  }

  function close({
    reason = "programmatic",
    restoreFocus: shouldRestoreFocus = restoreFocus,
    immediate = false,
  } = {}) {
    if (destroyed || overlay.hidden || overlay.dataset.state === "closed") {
      return;
    }
    cancelPendingFrame();
    cancelPendingClose();
    const sequence = closeSequence;
    trigger?.setAttribute("aria-expanded", "false");
    setState("closing", reason);

    const finish = () =>
      finishClose(sequence, { shouldRestoreFocus, reason });
    const reduceMotion = windowRef.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (immediate || reduceMotion || closeDuration <= 0) {
      finish();
      return;
    }

    const onTransitionEnd = (event) => {
      if (event.target !== surface && event.target !== overlay) return;
      finish();
    };
    overlay.addEventListener("transitionend", onTransitionEnd);
    surface.addEventListener("transitionend", onTransitionEnd);
    cancelTransition = () => {
      overlay.removeEventListener("transitionend", onTransitionEnd);
      surface.removeEventListener("transitionend", onTransitionEnd);
    };
    closeTimer = windowRef.setTimeout(finish, closeDuration);
  }

  function trapFocus(event) {
    if (!isTopmost() || overlay.dataset.state !== "open") return;
    if (event.key === "Escape" && dismissOnEscape) {
      event.preventDefault();
      if (canDismiss()) close({ reason: "escape" });
      return;
    }
    if (event.key !== "Tab") return;

    const focusable = getOverlayFocusableElements(surface);
    if (focusable.length === 0) {
      event.preventDefault();
      focusElement(surface);
      return;
    }
    const first = focusable[0];
    const last = focusable.at(-1);
    const activeElement = documentRef.activeElement;
    if (event.shiftKey && (activeElement === first || activeElement === surface)) {
      event.preventDefault();
      focusElement(last);
    } else if (!event.shiftKey && activeElement === last) {
      event.preventDefault();
      focusElement(first);
    }
  }

  function keepFocusInside(event) {
    if (
      !isTopmost() ||
      overlay.dataset.state !== "open" ||
      surface.contains(event.target)
    ) {
      return;
    }
    focusInitialTarget();
  }

  function handleOverlayPointer(event) {
    if (!dismissOnBackdrop || !isTopmost() || !canDismiss()) return;
    if (
      event.target === overlay ||
      event.target.closest?.("[data-ut-overlay-dismiss]")
    ) {
      close({ reason: "backdrop" });
    }
  }

  function handleCloseAction(event) {
    if (!canDismiss()) return;
    if (!event.target.closest?.("[data-ut-overlay-close]")) return;
    close({ reason: "close-action" });
  }

  function destroy() {
    if (destroyed) return;
    if (!overlay.hidden) {
      close({ immediate: true, restoreFocus: false, reason: "destroy" });
    } else {
      deactivateEnvironment();
    }
    destroyed = true;
    cancelPendingClose();
    cancelPendingFrame();
    lifecycle.abort();
  }

  const controller = Object.freeze({
    close,
    destroy,
    get isOpen() {
      return !overlay.hidden && overlay.dataset.state !== "closing";
    },
    open,
  });

  overlay.addEventListener("pointerdown", handleOverlayPointer, {
    signal: lifecycle.signal,
  });
  overlay.addEventListener("click", handleCloseAction, {
    signal: lifecycle.signal,
  });
  documentRef.addEventListener("keydown", trapFocus, {
    signal: lifecycle.signal,
  });
  documentRef.addEventListener("focusin", keepFocusInside, {
    signal: lifecycle.signal,
  });
  documentRef.addEventListener(
    "visibilitychange",
    () => {
      if (documentRef.visibilityState !== "visible") {
        close({ reason: "visibility", restoreFocus: false });
      }
    },
    { signal: lifecycle.signal },
  );
  windowRef.addEventListener?.(
    "pagehide",
    () => close({ reason: "pagehide", restoreFocus: false, immediate: true }),
    { signal: lifecycle.signal },
  );
  signal?.addEventListener("abort", destroy, { once: true });

  overlay.hidden = true;
  overlay.setAttribute("aria-hidden", "true");
  overlay.dataset.state = "closed";
  trigger?.setAttribute("aria-expanded", "false");

  return controller;
}
