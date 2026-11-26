/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { configureButton, runButtonAction } from "../../../../shared/ui/button.js";
import {
  getConst,
  getConstNotSyncing,
} from "../../../../shared/constants/storageKeys.js";
import { htmlTemplates } from "../../../constants/html-templates.js";

import { isBrowserSafari } from "../../../application/optionsCatalog.js";
import { createPlusPromoFlow } from "../../../application/plusPromoFlow.js";
import { createUiActionHandler } from "../../../application/uiAction.js";
import { storageMutations } from "../../../core/storageContext.js";
import {
  getCloudSyncStatus,
  resolveLegacyCloudSync,
  setCrossPlatformSync,
  tryToSyncFromServer,
} from "../../../scripts/syncMethods.js";

import { storageService } from "../../../services/storageService.js";
import { nativeAppService } from "../../../services/nativeAppService.js";
import { messagingService } from "../../../services/messagingService.js";
import { plusPromoModalService } from "../../../services/plusPromoModalService.js";
import { getCrossPlatformSyncPresentation } from "./profileSyncPresentation.js";

const t = (key) => globalThis.UnTrapUiCopy.get(key);

const cloudSyncUpdateVersions = new WeakMap();
const cloudSyncRecoveries = new WeakMap();
const cloudSyncRecoveryPending = new WeakSet();

function updateRecoveryChoice(root, syncStatus = {}) {
  const recovery = syncStatus.recovery;
  cloudSyncRecoveries.set(root, recovery);
  root.querySelector("#syncRecoveryCard").hidden = recovery?.required !== true;
  for (const button of root.querySelectorAll("[data-sync-recovery]")) {
    button.disabled = cloudSyncRecoveryPending.has(root) || !recovery?.reviewToken;
  }
}

async function openSafariApp(destination) {
  try {
    await nativeAppService.open(destination);
  } catch (error) {
    console.error("Unable to open the UnTrap app", error);
  }
}

async function accountOptionClick(context) {
  const { [getConst.system]: systemState = {} } = await storageService.get(
    getConst.system,
  );

  const sharedState = systemState[getConst.sharedState] ?? {};
  const uuid = sharedState[getConst.userUniqueIdentifier] ?? "";

  if (uuid) {
    context.navigate("accountManageScreen");
  } else {
    context.navigate("proLoginScreen");
  }
}

function createStartPlusPromoFlow(context) {
  return createPlusPromoFlow({
    isSafari: isBrowserSafari,
    openNativePlus: () => nativeAppService.open("plus"),
    requestPurchaseFlow: (plusFeature) =>
      messagingService.openPlusPromo({ plusFeature }),
  });
}

function getAccountName(root) {
  storageService
    .get([getConstNotSyncing.notSyncingState, getConst.system])
    .then((result) => {
      const systemState = result[getConst.system] ?? {};
      const notSyncingState = result[getConstNotSyncing.notSyncingState] ?? {};

      const sharedState = systemState[getConst.sharedState] ?? {};

      const userName =
        notSyncingState[getConstNotSyncing.pro_usernameData] ?? "";
      const uuid = sharedState[getConst.userUniqueIdentifier] ?? "";

      if (uuid && userName) {
        root.querySelector("#userLoginEmail").textContent = userName;
      } else {
        root.querySelector("#userLoginEmail").textContent = "";
      }
    })
    .catch((error) =>
      console.error("Unable to load the UnTrap account name", error),
    );
}

function updatePlusSetupAlert(root) {
  storageService
    .get([getConstNotSyncing.notSyncingState, getConst.system])
    .then((result) => {
      const systemState = result[getConst.system] ?? {};
      const notSyncingState = result[getConstNotSyncing.notSyncingState] ?? {};

      const sharedState = systemState[getConst.sharedState] ?? {};

      const isPro = notSyncingState[getConstNotSyncing.isUserPro] ?? false;
      const uuid = sharedState[getConst.userUniqueIdentifier] ?? "";

      const plusSetupAlert = root.querySelector("#plusSetupAlert");

      if (isPro && !uuid) {
        plusSetupAlert.dataset.state = "visible";
      } else {
        plusSetupAlert.dataset.state = "hidden";
      }
    })
    .catch((error) =>
      console.error("Unable to load the UnTrap Pro status", error),
    );
}

async function updateCloudSyncingState(root) {
  const updateVersion = (cloudSyncUpdateVersions.get(root) ?? 0) + 1;
  cloudSyncUpdateVersions.set(root, updateVersion);

  return storageService
    .get(getConstNotSyncing.notSyncingState)
    .then(async ({ [getConstNotSyncing.notSyncingState]: notSyncingState = {} }) => {
      const enabled = Boolean(
        notSyncingState[getConstNotSyncing.isCloudSyncingData] ?? false,
      );
      root.querySelector(`#${getConstNotSyncing.isCloudSyncingData}`).checked = enabled;
      const cross = root.querySelector("#untrap_crossPlatformSync");
      const row = root.querySelector("#crossPlatformSyncRow");
      const status = root.querySelector("#crossPlatformSyncStatus");

      if (!enabled) {
        const presentation = getCrossPlatformSyncPresentation({
          syncEnabled: false,
        });
        row.hidden = presentation.hidden;
        cross.checked = presentation.checked;
        cross.disabled = presentation.disabled;
        status.textContent = presentation.statusText;
        updateRecoveryChoice(root);
        return;
      }

      let syncStatus;
      try {
        syncStatus = await getCloudSyncStatus();
      } catch (error) {
        console.error("Unable to load cross-platform sync status", error);
        syncStatus = { lastError: true };
      }

      if (cloudSyncUpdateVersions.get(root) !== updateVersion) return;

      const presentation = getCrossPlatformSyncPresentation({
        syncEnabled: true,
        syncStatus,
      });
      row.hidden = presentation.hidden;
      cross.checked = presentation.checked;
      cross.disabled = presentation.disabled;
      status.textContent = presentation.statusText;
      updateRecoveryChoice(root, syncStatus);
    })
    .catch((error) =>
      console.error("Unable to load the UnTrap cloud sync state", error),
    );
}

function authStorageChangeListener(root) {
  return (changes, areaName) => {
    if (
      areaName !== "local" ||
      (!changes[getConst.system] &&
        !changes[getConstNotSyncing.notSyncingState] &&
        !changes[getConst.cloudSyncMeta])
    ) {
      return;
    }

    getAccountName(root);
    updatePlusSetupAlert(root);
    updateCloudSyncingState(root);
  };
}

export function createProfileScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";

  root.id = "profileScreen";
  root.innerHTML = htmlTemplates.profileScreen;
  root.querySelector(".crossPlatformSyncTitle").textContent = t(
    "sync.desktopMobile",
  );
  globalThis.UnTrapUiCopy.localize(root);
  const recoveryActions = document.createElement("div");
  recoveryActions.className = "ut-button-group";
  root.querySelector("[data-sync-recovery]").before(recoveryActions);
  recoveryActions.append(...root.querySelectorAll("[data-sync-recovery]"));

  const profileScreenController = new AbortController();
  const { signal } = profileScreenController;
  const profileAuthStorageListener = authStorageChangeListener(root);
  const startPlusPromoFlow = createStartPlusPromoFlow(context);

  function mount() {
    getAccountName(root);
    updatePlusSetupAlert(root);
    updateCloudSyncingState(root);
    storageService.subscribe(profileAuthStorageListener);

    for (const button of root.querySelectorAll("[data-sync-recovery]")) {
      configureButton(button, { variant: button.dataset.syncRecovery === "local" ? "primary" : "secondary" });
      button.addEventListener("click", createUiActionHandler(async () => {
        if (cloudSyncRecoveryPending.has(root)) return;
        const reviewToken = cloudSyncRecoveries.get(root)?.reviewToken;
        if (!reviewToken) return;
        cloudSyncRecoveryPending.add(root);
        const feedback = root.querySelector("#syncRecoveryFeedback");
        feedback.textContent = "";
        let result;
        try {
          result = await runButtonAction(button, async () => {
            updateRecoveryChoice(root, { recovery: cloudSyncRecoveries.get(root) });
            return resolveLegacyCloudSync(button.dataset.syncRecovery, reviewToken);
          });
        } finally {
          cloudSyncRecoveryPending.delete(root);
          await updateCloudSyncingState(root);
        }
        if (result?.synced !== true) {
          feedback.textContent = t(result?.reason === "recovery_protected"
            ? "sync.recoveryProtected" : "sync.recoveryChanged");
        }
      }, { label: "Unable to recover unsent sync settings" }), { signal });
    }

    root.querySelector(".profileInfo").addEventListener(
      "click",
      createUiActionHandler(async () => {
        if (isBrowserSafari()) {
          await openSafariApp("account");
        } else {
          await accountOptionClick(context);
        }
      }, { label: "Unable to open the UnTrap account" }),
      { signal },
    );

    root.querySelector("#plusSetupAlert").addEventListener(
      "click",
      createUiActionHandler(async () => {
        if (isBrowserSafari()) {
          await openSafariApp("account");
        }
      }, { label: "Unable to finish the UnTrap Pro setup" }),
      { signal },
    );

    const plusButton = configureButton(root.querySelector("#profilePlusCta"), { variant: "primary", size: "large", fullWidth: true });
    const plusIcon = document.createElement("span");
    plusIcon.className = "ut-button__icon";
    plusIcon.setAttribute("aria-hidden", "true");
    plusIcon.append(plusButton.querySelector("i"));
    plusButton.append(plusIcon);
    plusButton.addEventListener(
      "click",
      createUiActionHandler(
        () => runButtonAction(plusButton, startPlusPromoFlow),
        { label: "Unable to start the Pro offer" },
      ),
      { signal },
    );

    root
      .querySelector(`#${getConstNotSyncing.isCloudSyncingData}`)
      .addEventListener(
        "change",
        createUiActionHandler(async function () {
          const {
            [getConst.system]: systemState = {},
            [getConstNotSyncing.notSyncingState]: notSyncingState = {},
          } = await storageService.get([
            getConst.system,
            getConstNotSyncing.notSyncingState,
          ]);

          const isPro = notSyncingState[getConstNotSyncing.isUserPro] ?? false;

          const sharedState = systemState[getConst.sharedState] ?? {};
          const uuid = sharedState[getConst.userUniqueIdentifier] ?? "";

          if (uuid) {
            if (isPro) {
              await storageMutations.setCloudSyncingState(this.checked);

              if (this.checked) {
                await storageMutations.resetLastSyncingDate();
                await tryToSyncFromServer();
              }

              await updateCloudSyncingState(root);
            } else {
              root.querySelector(
                `#${getConstNotSyncing.isCloudSyncingData}`,
              ).checked = false;

              await storageMutations.setCloudSyncingState(false);

              if (isBrowserSafari()) {
                await startPlusPromoFlow();
              } else {
                plusPromoModalService.show({ promoSource: "sync" });
              }
            }
          } else {
            root.querySelector(
              `#${getConstNotSyncing.isCloudSyncingData}`,
            ).checked = false;
            await storageMutations.setCloudSyncingState(false);

            if (isBrowserSafari()) {
              await openSafariApp("account");
            } else {
              context.navigate("proLoginScreen");
            }
          }
        }, { label: "Unable to update UnTrap cloud syncing" }),
        { signal },
      );

    root.querySelector("#untrap_crossPlatformSync").addEventListener(
      "change",
      createUiActionHandler(async function () {
        const requested = this.checked;
        this.disabled = true;
        root.querySelector("#crossPlatformSyncStatus").textContent = t(
          "sync.syncing",
        );
        const result = await setCrossPlatformSync(requested);
        if (result?.synced !== true) this.checked = !requested;
        await updateCloudSyncingState(root);
      }, { label: "Unable to update cross-platform synchronization" }),
      { signal },
    );
  }

  function unmount() {
    storageService.unsubscribe(profileAuthStorageListener);
    profileScreenController.abort();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
