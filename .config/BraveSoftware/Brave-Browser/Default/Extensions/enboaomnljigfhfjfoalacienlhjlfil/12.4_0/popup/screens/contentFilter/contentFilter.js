/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import "../../../shared/ui/segmentedControl.js";
import { configureButton, runButtonAction } from "../../../shared/ui/button.js";
import { htmlTemplates } from "../../constants/html-templates.js";
import { createUiActionHandler } from "../../application/uiAction.js";
import {
  getConst,
  getConstNotSyncing,
} from "../../../shared/constants/storageKeys.js";
import { countUniqueStringRulesAcrossKeys } from "../../../shared/plus/plusAccessPolicy.js";

import { storageService } from "../../services/storageService.js";
import { plusPromoModalService } from "../../services/plusPromoModalService.js";
import { storageMutations } from "../../core/storageContext.js";
import {
  selectNotSyncingState,
  selectYoutubePageState,
  subscribeToPopupState,
} from "../../state/popupStateSelectors.js";
import { POPUP_STATE_DOMAINS } from "../../state/popupStateStoreCore.js";
import { runPopupStateMutation } from "../../state/popupStateActions.js";

import {
  extractChannelId,
  extractCommentID,
  extractPostID,
  extractVideoId,
} from "../../../shared/globalHelpers.js";
import { isBrowserSafari } from "../../application/optionsCatalog.js";

import { createFilterEditor } from "./filterEditor.js";
const plusContract = globalThis.UnTrapShared.plusAccessContract;
const CONTENT_FILTER_KEYS = Object.freeze([
  getConst.filterChannelsRulesData,
  getConst.filterVideosRulesData,
  getConst.filterCommentsRulesData,
  getConst.filterPostsRulesData,
]);
const t = (key, replacements) =>
  globalThis.UnTrapUiCopy.get(key, replacements);

function syncContentFilterPreferences(root) {
  const state = selectYoutubePageState();
  root.querySelector("#blocklistFilterEnableFilter").checked = Boolean(
    state[getConst.filterIsEnabledData],
  );
  root.querySelector("#blocklistFilterContextButtons").checked = Boolean(
    state[getConst.blocklistContextMenuButtonsData],
  );
}

function syncContentFilterLimit(root) {
  const status = root.querySelector(".contentFilterLimitStatus");
  const isPlus = Boolean(
    selectNotSyncingState()[getConstNotSyncing.isUserPro],
  );
  const safari = isBrowserSafari();
  const nativeLocal = document.documentElement.dataset.localAccess;
  const nativePlus = document.documentElement.dataset.plusState === "active";
  if (safari ? nativeLocal !== "free" || nativePlus : isPlus) {
    status.hidden = true;
    return;
  }

  const count = countUniqueStringRulesAcrossKeys(
    selectYoutubePageState(),
    CONTENT_FILTER_KEYS,
  );
  status.querySelector(".contentFilterLimitCount").textContent = t(
    "contentFilter.freeRuleCount",
    { count, limit: plusContract.limits.contentFilterRules },
  );
  status.querySelector(".contentFilterLimitCta").textContent = t(
    "contentFilter.getUnlimited",
  );
  status.hidden = false;
}

function syncContentFilterScreen(root) {
  syncContentFilterPreferences(root);
  syncContentFilterLimit(root);
}

// Single and bulk entry keep the established normalization rules. Legacy bulk
// editing retained unrecognized links and leading @; single entry rejects an
// unrecognized YouTube link and strips a channel's leading @.
const extractionFunctions = [extractChannelId, extractVideoId, extractCommentID, extractPostID];
export function normalizeFilterInput(value, tab, { bulk = false } = {}) {
  let rule = value.trim();
  if (!rule || /[\r\n]/.test(rule)) return null;
  if (rule.includes("youtube.com/")) {
    const extracted = extractionFunctions[tab](rule);
    if (extracted) rule = extracted;
    else if (!bulk) return null;
  }
  if (!bulk && tab === 0) rule = rule.replace(/^@+/, "");
  return rule || null;
}

export function createContentFilterScreen(context) {
  let activeTabId = 0;
  let rules = [];
  let busy = true;
  const drafts = CONTENT_FILTER_KEYS.map(() => ({ single: "", bulk: null }));
  const root = document.createElement("div");
  root.className = "ut-screen";
  root.id = "contentFilterScreen";
  root.innerHTML = htmlTemplates.contentFilterScreen;
  syncContentFilterScreen(root);

  const controller = new AbortController();
  const { signal } = controller;
  const field = root.querySelector("#contentFilterField");
  const addButton = root.querySelector("#contentFilterFieldAddButton");
  const bulk = root.querySelector(".filterRulesWrapper");
  const bulkButton = root.querySelector(".contentFilterBulkAdd");
  const errorMessage = root.querySelector(".contentFilterStorageError");
  const singleError = root.querySelector("#contentFilterSingleError");
  const copy = (key, tab = "") => t(`contentFilter.editor.${key}${tab}`);

  function bulkRules() {
    return [...new Set(bulk.value.split(/\r?\n/)
      .map(line => normalizeFilterInput(line, activeTabId, { bulk: true }))
      .filter(Boolean))];
  }

  function updateControls() {
    field.disabled = busy;
    bulk.disabled = busy;
    addButton.disabled = busy || !field.value.trim();
    const changed = bulk.value !== rules.join("\n");
    bulkButton.hidden = !changed;
    bulkButton.disabled = busy || !changed;
  }

  function renderRules(nextRules) {
    rules = nextRules;
    bulk.value = drafts[activeTabId].bulk ?? rules.join("\n");
    errorMessage.hidden = true;
    syncContentFilterLimit(root);
  }

  const editor = createFilterEditor({
    read: async key => {
      const result = await storageService.get(getConst.system);
      return result[getConst.system]?.[getConst.youtubePageState]?.[key] ?? [];
    },
    replace: (key, values, baseline) => storageMutations.replaceContentFilterRules(key, values, baseline),
    add: (key, values) => storageMutations.addContentFilterRules(key, values),
    render: renderRules,
    setBusy: value => { busy = value; updateControls(); },
  });
  const onEditorError = error => {
    if (signal.aborted) return;
    errorMessage.textContent = t(error?.message === "storage_mutation_content_filter_conflict"
      ? "contentFilter.editConflict" : "contentFilter.editFailed");
    errorMessage.hidden = false;
  };

  function presentTab() {
    const draft = drafts[activeTabId];
    field.value = draft.single;
    bulk.value = draft.bulk ?? "";
    field.placeholder = copy("placeholder", activeTabId);
    root.querySelector("#contentFilterAddLabel").textContent = copy("add", activeTabId);
    addButton.setAttribute("aria-label", copy("add", activeTabId));
    root.querySelector(".contentFilterBulkLabel").textContent = copy("list", activeTabId);
    bulk.placeholder = copy("paste");
    bulkButton.textContent = copy("save");
    configureButton(bulkButton, {variant: "secondary"});
    field.removeAttribute("aria-invalid");
    singleError.hidden = true;
    errorMessage.hidden = true;
    void editor.load(CONTENT_FILTER_KEYS[activeTabId]).catch(onEditorError);
  }

  function mount() {
    root.querySelector(".contentFilterEnabledLabel").textContent = copy("enabled");
    root.querySelector(".contentFilterContextLabel").textContent = copy("context");
    document.addEventListener("native-local-access-changed", () => syncContentFilterLimit(root), { signal });
    subscribeToPopupState(() => syncContentFilterScreen(root), { signal });
    presentTab();

    root.querySelector(".contentFilterLimitCta").addEventListener("click", () =>
      plusPromoModalService.show({
        plusFeature: plusContract.features.contentFilter,
        plusReason: "rule_limit",
        promoSource: "content_filter_limit",
      }), { signal });

    const tabs = [...root.querySelectorAll(".contentFilterTabs [role='tab']")];
    globalThis.UnTrapSegmentedControl.mount(root.querySelector(".contentFilterTabs"), { signal });
    tabs.forEach((tab, index) => {
      tab.tabIndex = index === 0 ? 0 : -1;
      tab.addEventListener("click", () => {
        if (activeTabId === index) {
          if (!errorMessage.hidden) presentTab();
          return;
        }
        activeTabId = index;
        tabs.forEach((item, i) => {
          item.setAttribute("aria-selected", String(i === index));
          item.tabIndex = i === index ? 0 : -1;
        });
        presentTab();
      }, { signal });
    });

    field.addEventListener("input", () => {
      drafts[activeTabId].single = field.value;
      field.removeAttribute("aria-invalid");
      singleError.hidden = true;
      updateControls();
    }, { signal });
    bulk.addEventListener("input", () => {
      drafts[activeTabId].bulk = bulk.value;
      updateControls();
    }, { signal });

    root.querySelector(".filterAddWrapper").addEventListener("submit", event => {
      event.preventDefault();
      if (busy) return;
      void createUiActionHandler(async () => {
        const tab = activeTabId;
        const value = field.value;
        const rule = normalizeFilterInput(value, tab);
        if (!rule) {
          field.setAttribute("aria-invalid", "true");
          singleError.textContent = copy("invalid");
          singleError.hidden = false;
          return;
        }
        if (await editor.add([rule]) === false) return;
        if (drafts[tab].bulk !== null) {
          const lines = drafts[tab].bulk.split(/\r?\n/);
          if (!lines.some(line => normalizeFilterInput(line, tab, { bulk: true }) === rule)) {
            drafts[tab].bulk = [...lines, rule].filter(Boolean).join("\n");
          }
          if (activeTabId === tab) bulk.value = drafts[tab].bulk;
        }
        if (drafts[tab].single === value) drafts[tab].single = "";
        if (activeTabId === tab && !signal.aborted) {
          field.value = drafts[tab].single;
          updateControls();
          field.focus();
        }
      }, { label: "Unable to add the UnTrap content filter", onError: onEditorError })();
    }, { signal });

    bulkButton.addEventListener("click", createUiActionHandler(async () => {
      if (busy || bulkButton.disabled) return;
      return runButtonAction(bulkButton, async () => {
        const tab = activeTabId;
        const value = bulk.value;
        const nextRules = bulkRules();
        drafts[tab].bulk = null;
        try {
          if (await editor.save(nextRules) === false) drafts[tab].bulk = value;
        } catch (error) {
          drafts[tab].bulk = value;
          throw error;
        }
        if (activeTabId === tab && !signal.aborted) {
          bulk.value = drafts[tab].bulk ?? rules.join("\n");
          updateControls();
        }
      }).finally(updateControls);
    }, { label: "Unable to add UnTrap filter rules", onError: onEditorError }), { signal });

    root.querySelector("#blocklistFilterEnableFilter").addEventListener(
      "click",
      createUiActionHandler(async () => {
        const button = root.querySelector(
          "#blocklistFilterEnableFilter",
        ).checked;

        await runPopupStateMutation({
          patches: [
            {
              domain: POPUP_STATE_DOMAINS.youtubePage,
              key: getConst.filterIsEnabledData,
              value: button,
            },
          ],
          mutation: () =>
            storageMutations.setContentFilterConfig({
              [getConst.filterIsEnabledData]: button,
            }),
        });
      }, { label: "Unable to update the UnTrap blocklist filter" }),
      { signal },
    );

    root.querySelector("#blocklistFilterContextButtons").addEventListener(
      "click",
      createUiActionHandler(async () => {
        const button = root.querySelector(
          "#blocklistFilterContextButtons",
        ).checked;

        await runPopupStateMutation({
          patches: [
            {
              domain: POPUP_STATE_DOMAINS.youtubePage,
              key: getConst.blocklistContextMenuButtonsData,
              value: button,
            },
          ],
          mutation: () =>
            storageMutations.setContentFilterConfig({
              [getConst.blocklistContextMenuButtonsData]: button,
            }),
        });
      }, { label: "Unable to update the UnTrap context filter" }),
      { signal },
    );
  }

  function unmount() {
    editor.close();
    controller.abort();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
