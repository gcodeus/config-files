/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function installSummaryExecutionClient(root) {
  root.UnTrapShared ??= {};
  if (root.UnTrapShared.summaryExecutionClient) return;
  function error(code, status = 0, details = null) {
    const result = new Error(code);
    Object.assign(result, { code, status });
    if (details) result.details = details;
    return result;
  }
  function aborted() {
    const result = error("summary_observation_aborted");
    result.name = "AbortError";
    return result;
  }
  function bounded(operation, signal, milliseconds) {
    if (signal?.aborted) return Promise.reject(aborted());
    return new Promise((resolve, reject) => {
      let settled = false;
      let timer;
      const finish = (callback, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
        callback(value);
      };
      const onAbort = () => finish(reject, aborted());
      signal?.addEventListener("abort", onAbort, { once: true });
      timer = setTimeout(() => finish(reject, error("summary_connection_lost")), milliseconds);
      Promise.resolve().then(() => {
        if (!settled && !signal?.aborted) return operation();
      }).then(value => finish(resolve, value), reason => finish(reject, reason));
    });
  }
  function wait(milliseconds, signal) {
    if (signal?.aborted) return Promise.reject(aborted());
    return new Promise((resolve, reject) => {
      const onAbort = () => { clearTimeout(timer); reject(aborted()); };
      const timer = setTimeout(() => { signal?.removeEventListener("abort", onAbort); resolve(); }, milliseconds);
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }
  function transient(value) {
    // A schema failure is reported as 502 by the API adapter, but repeating
    // that response cannot repair it. Preserve the error for the surface.
    if (value?.code === "summary_invalid_response") return false;
    return value?.status === 0 || value?.status === 408 || value?.status >= 500 ||
      ["summary_connection_lost", "summary_network_error", "summary_timeout", "native_auth_timeout", "native_auth_unavailable"].includes(value?.code);
  }
  function create({ sendMessage = message => root.browser.runtime.sendMessage(message),
    now = () => Date.now(), delay = wait, hopTimeoutMs = 30_000 } = {}) {
    async function request({ operation, body, signal, timeoutMs = 900_000 }) {
      const contract = root.UnTrapShared?.summaryRequestMessages;
      if (!contract?.execution || !contract.operations[operation] || operation === "limits") throw error("summary_invalid_request", 400);
      if (signal?.aborted) throw aborted();
      const clientId = Array.from(root.crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, "0")).join("");
      const startedAt = now();
      const deadline = startedAt + Math.min(900_000, Math.max(1000, Number.isFinite(timeoutMs) ? timeoutMs : 900_000));
      async function call(command, fields) {
        let failures = 0;
        while (now() < deadline) {
          if (signal?.aborted) throw aborted();
          try {
            let response;
            try {
              response = await bounded(() => sendMessage({ action: contract.action, command, ...fields }), signal,
                Math.min(hopTimeoutMs, deadline - now()));
            } catch (failure) {
              if (failure?.name === "AbortError") throw failure;
              throw error("summary_connection_lost");
            }
            if (!response || typeof response.ok !== "boolean") throw error("summary_connection_lost");
            if (!response.ok) throw error(response.error?.code ?? "summary_unavailable", response.error?.status ?? 0, response.error?.details);
            return response;
          } catch (failure) {
            if (failure?.name === "AbortError" || !transient(failure)) throw failure;
            await delay(Math.min(8000, 500 * (2 ** Math.min(failures++, 4)), Math.max(0, deadline - now())), signal);
          }
        }
        throw error("summary_timeout", 408);
      }
      const opened = await call(contract.execution.open, { clientId, startedAt, operation, body });
      if (opened.observationId !== clientId) throw error("summary_invalid_response", 502);
      while (now() < deadline) {
        const response = await call(contract.execution.step, { observationId: clientId });
        if (response.state === "completed") return { payload: response.payload, delivery: response.delivery };
        if (response.state === "failed") {
          const payload = response.payload;
          throw error(payload?.code ?? payload?.error?.code ?? (typeof payload?.error === "string" ? payload.error : "summary_execution_failed"), response.responseStatus, payload?.details);
        }
        if (!["queued", "running"].includes(response.state)) throw error("summary_invalid_response", 502);
        await delay(Math.min(1000, Math.max(0, deadline - now())), signal);
      }
      throw error("summary_timeout", 408);
    }
    return Object.freeze({ request });
  }
  root.UnTrapShared.summaryExecutionClient = Object.freeze({ create, ...create() });
})(globalThis);
