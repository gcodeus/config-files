/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { mountPasswordVisibility } from "../../shared/ui/passwordVisibility.js";
import { configureButton, runButtonAction } from "../../shared/ui/button.js";
import { createRecoveryClient, recoveryErrorCode } from "./client.js";

// Recovery follows system appearance without reading or waiting for popup state.
const appearance = matchMedia("(prefers-color-scheme: dark)");
const updateAppearance = () => {
  document.documentElement.dataset.theme = appearance.matches ? "dark" : "light";
};
updateAppearance();
appearance.addEventListener("change", updateAppearance);

const text = globalThis.UnTrapRecoveryCopy;
const client = createRecoveryClient();
const node = id => document.getElementById(id);
for (const element of document.querySelectorAll("[data-copy]")) element.textContent = text(element.dataset.copy);
document.title = text("title");
for (const [id, variant] of [["refresh", "text"], ["disable", "primary"], ["cancel", "secondary"], ["confirm", "primary"]]) {
  configureButton(node(id), { variant });
}
let busy = false, disposed = false, enabled = null, challenge = null, challengeGeneration = 0;
const dialog = node("protection");
const passwordVisibility = mountPasswordVisibility(dialog);
function updateButtons() {
  node("refresh").disabled = busy;
  node("disable").disabled = busy || enabled === false;
  node("confirm").disabled = busy || node("credential").value.length === 0;
}
function messageFor(error) {
  const code = recoveryErrorCode(error);
  if (code === "settings_profile_identity_unavailable") return text("profile");
  if (code === "settings_protection_challenge_expired" || code === "settings_protection_inactive") return text("expired");
  if (code === "settings_protection_wrong_credential") return text("wrong");
  return text("unavailable");
}
function showStatus(status) {
  enabled = status.enabled;
  node("enabled-status").textContent = text(enabled === true ? "enabled" : enabled === false ? "disabled" : "unknown");
  node("runtime-status").textContent = text(status.readiness);
}
async function refresh() {
  node("result").textContent = text("pending");
  const status = await client.status();
  if (disposed) return;
  showStatus(status);
  node("result").textContent = "";
}
function clearProtection() {
  challengeGeneration += 1;
  challenge = null;
  node("credential").value = "";
  node("phrase").textContent = "";
  if (dialog.open) dialog.close();
}
function requestProtection(value) {
  clearProtection();
  challenge = value;
  const phrase = value.method === "phrase";
  node("credential-label").textContent = text(phrase ? "phrase" : "password");
  node("credential").dataset.passwordVisibility = phrase ? "off" : "on";
  node("credential").type = phrase ? "text" : "password";
  passwordVisibility.refresh();
  node("phrase").hidden = !phrase;
  node("phrase").textContent = phrase ? value.phrase : "";
  node("protection-error").textContent = "";
  dialog.showModal();
  node("credential").focus();
}
async function disable(protectionGrant) {
  node("result").textContent = text("busy");
  let response;
  try { response = await client.disable(protectionGrant); }
  catch (_error) {
    // A deadline cannot prove whether the background committed the change.
    if (!disposed) node("result").textContent = text("unconfirmed");
    return;
  }
  if (disposed) return;
  if (response.challenge) { node("result").textContent = ""; requestProtection(response.challenge); return; }
  if (!response.ok) { node("result").textContent = messageFor(response); return; }
  const status = await client.status();
  if (disposed) return;
  showStatus(status);
  node("result").textContent = text(status.enabled === false ? "confirmed" : "unconfirmed");
}
function run(operation, button = node("refresh")) {
  if (busy || disposed) return;
  busy = true;
  void runButtonAction(button, async () => {
    updateButtons();
    await operation();
  }).catch(error => {
    if (!disposed) node("result").textContent = messageFor(error);
  }).finally(() => { busy = false; if (!disposed) updateButtons(); });
}
node("refresh").addEventListener("click", () => run(refresh));
node("disable").addEventListener("click", () => run(() => disable(), node("disable")));
node("cancel").addEventListener("click", clearProtection);
dialog.addEventListener("cancel", clearProtection);
node("credential").addEventListener("input", updateButtons);
node("protection-form").addEventListener("submit", event => {
  event.preventDefault();
  if (!challenge || !node("credential").value || busy) return;
  const current = challenge, generation = challengeGeneration;
  const credential = node("credential").value;
  node("credential").value = "";
  run(async () => {
    let response;
    try { response = await client.verify(current, credential); }
    catch (_error) { response = { ok: false, error: "recovery_request_failed" }; }
    if (disposed || generation !== challengeGeneration) return;
    if (!response.ok) { node("protection-error").textContent = messageFor(response); node("credential").focus(); return; }
    clearProtection();
    await disable(response.grant);
  }, node("confirm"));
});
window.addEventListener("pagehide", event => {
  if (event.persisted) return;
  disposed = true; clearProtection(); passwordVisibility.destroy();
  appearance.removeEventListener("change", updateAppearance);
});
run(refresh);
