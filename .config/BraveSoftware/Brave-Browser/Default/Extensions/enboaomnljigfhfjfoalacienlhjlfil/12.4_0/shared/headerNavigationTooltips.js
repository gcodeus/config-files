/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(() => {
  const EXPLORATION_ATTRIBUTE = "data-tooltip-exploring";
  const INITIAL_DELAY_MS = 650;
  const EXPLORATION_DELAY_MS = 80;
  const REVEAL_DURATION_MS = 120;
  const RESET_DELAY_MS = 650;
  const mountedGroups = new WeakMap();

  function isInactiveTooltipTab(item) {
    return Boolean(
      item?.matches?.(
        '.ut-header-nav__item[data-tooltip]:not([aria-selected="true"]):not([aria-pressed="true"])',
      ),
    );
  }

  function mountGroup(group) {
    const existingCleanup = mountedGroups.get(group);
    if (existingCleanup) return existingCleanup;

    const tabs = [...group.querySelectorAll(".ut-header-nav__item[data-tooltip]")];
    let hoveredTab = null;
    let explorationTimer = null;
    let resetTimer = null;

    const clearExplorationTimer = () => {
      clearTimeout(explorationTimer);
      explorationTimer = null;
    };

    const clearResetTimer = () => {
      clearTimeout(resetTimer);
      resetTimer = null;
    };

    const handleGroupEnter = () => clearResetTimer();

    const handleGroupLeave = () => {
      hoveredTab = null;
      clearExplorationTimer();
      clearResetTimer();
      resetTimer = setTimeout(() => {
        group.removeAttribute(EXPLORATION_ATTRIBUTE);
      }, RESET_DELAY_MS);
    };

    const syncTabStops = () => {
      if (group.getAttribute("role") !== "tablist") return;
      const selected = tabs.find(
        (tab) => tab.getAttribute("aria-selected") === "true",
      );
      tabs.forEach((tab, index) => {
        tab.tabIndex = tab === selected || (!selected && index === 0) ? 0 : -1;
      });
    };

    const handleTablistKeydown = (event) => {
      if (group.getAttribute("role") !== "tablist") return;
      const currentIndex = tabs.indexOf(event.target.closest?.("[role='tab']"));
      if (currentIndex < 0) return;

      let nextIndex;
      if (event.key === "Home") nextIndex = 0;
      if (event.key === "End") nextIndex = tabs.length - 1;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        nextIndex = (currentIndex + 1) % tabs.length;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
      }
      if (nextIndex === undefined) return;

      event.preventDefault();
      tabs[nextIndex]?.focus();
      tabs[nextIndex]?.click();
    };

    syncTabStops();

    const tabListeners = tabs.map((tab) => {
      const handleTabEnter = () => {
        hoveredTab = tab;
        clearExplorationTimer();
        if (
          group.hasAttribute(EXPLORATION_ATTRIBUTE) ||
          !isInactiveTooltipTab(tab)
        ) {
          return;
        }

        explorationTimer = setTimeout(() => {
          if (hoveredTab === tab && isInactiveTooltipTab(tab)) {
            group.setAttribute(EXPLORATION_ATTRIBUTE, "");
          }
        }, INITIAL_DELAY_MS + REVEAL_DURATION_MS);
      };

      const handleTabLeave = () => {
        if (hoveredTab === tab) hoveredTab = null;
        clearExplorationTimer();
      };

      tab.addEventListener("pointerenter", handleTabEnter);
      tab.addEventListener("pointerleave", handleTabLeave);
      return () => {
        tab.removeEventListener("pointerenter", handleTabEnter);
        tab.removeEventListener("pointerleave", handleTabLeave);
      };
    });

    group.addEventListener("pointerenter", handleGroupEnter);
    group.addEventListener("pointerleave", handleGroupLeave);
    group.addEventListener("keydown", handleTablistKeydown);

    const cleanup = () => {
      clearExplorationTimer();
      clearResetTimer();
      tabListeners.forEach((removeListeners) => removeListeners());
      group.removeEventListener("pointerenter", handleGroupEnter);
      group.removeEventListener("pointerleave", handleGroupLeave);
      group.removeEventListener("keydown", handleTablistKeydown);
      group.removeAttribute(EXPLORATION_ATTRIBUTE);
      mountedGroups.delete(group);
    };

    mountedGroups.set(group, cleanup);
    return cleanup;
  }

  function mount(root, { signal } = {}) {
    if (!root?.querySelectorAll) return () => {};

    const groups = [
      ...(root.matches?.(".ut-header-nav") ? [root] : []),
      ...root.querySelectorAll(".ut-header-nav"),
    ];
    const cleanups = groups.map((group) => mountGroup(group));
    const cleanup = () => cleanups.forEach((dispose) => dispose());

    signal?.addEventListener("abort", cleanup, { once: true });
    return cleanup;
  }

  globalThis.UnTrapHeaderNavigationTooltips = Object.freeze({
    mount,
    initialDelayMs: INITIAL_DELAY_MS,
    explorationDelayMs: EXPLORATION_DELAY_MS,
    resetDelayMs: RESET_DELAY_MS,
  });
})();
