/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import "../../shared/auth/summaryRequestIdentity.js";
import { UserAuthApiError } from "../../shared/auth/userAuthApi.js";

export const SUMMARY_EXECUTIONS_STORAGE_KEY = "untrap_summary_executions_v1";
const DAY = 86_400_000;
const ID = /^[a-f0-9]{32}$/;
const fail = (code, status = 409) => { throw new UserAuthApiError(code, status); };
function randomId() {
  if (!globalThis.crypto?.getRandomValues) fail("summary_crypto_unavailable", 503);
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, "0")).join("");
}

export function createSummaryExecutionCoordinator({ repository, session, request, clock = { now: () => Date.now() }, createId = randomId }) {
  const epoch = createId();
  const inFlight = new Map();
  function readRegistry(store) {
    const registry = store[SUMMARY_EXECUTIONS_STORAGE_KEY];
    if (registry === undefined) return { version: 1, jobs: {}, observations: {} };
    if (registry?.version !== 1 || !registry.jobs || Array.isArray(registry.jobs) ||
        !registry.observations || Array.isArray(registry.observations)) fail("summary_local_state_invalid", 503);
    for (const job of Object.values(registry.jobs)) {
      if (job.body && Object.hasOwn(job.body, "isAddEmojis")) {
        job.body = globalThis.UnTrapShared.summaryRequestIdentity.normalize(job.operation, job.body);
        job.fingerprint = JSON.stringify([job.operation, job.body]);
      }
    }
    return registry;
  }
  function prune(registry, preserve = null) {
    for (const [key, job] of Object.entries(registry.jobs)) {
      if (job.expiresAt > clock.now() || key === preserve) continue;
      delete registry.jobs[key];
      for (const [id, observation] of Object.entries(registry.observations)) {
        if (observation.requestKey === key) delete registry.observations[id];
      }
    }
  }
  function checkObservation(observation, context) {
    if (!observation) fail("summary_request_lost", 410);
    if (!Array.isArray(observation.versions) || observation.versions.length !== context.versions.length ||
        !ID.test(observation.requestKey ?? "")) fail("summary_local_state_invalid", 503);
    if (observation.owner !== context.identity.owner || observation.sessionId !== context.identity.sessionId ||
        (observation.epoch === epoch && observation.versions.some((version, index) => version !== context.versions[index]))) {
      fail("summary_session_changed");
    }
  }
  async function open({ clientId, startedAt, operation, body }) {
    if (!ID.test(clientId ?? "") || !Number.isFinite(startedAt)) fail("summary_invalid_request", 400);
    const normalized = globalThis.UnTrapShared.summaryRequestIdentity.normalize(operation, body);
    const fingerprint = JSON.stringify([operation, normalized]);
    return session.run(async context => repository.transaction(async view => {
      await context.assertInView(view);
      const registry = readRegistry(await view.get(SUMMARY_EXECUTIONS_STORAGE_KEY));
      const existing = registry.observations[clientId];
      if (existing) {
        checkObservation(existing, context);
        const job = registry.jobs[existing.requestKey];
        if (!job || job.expiresAt <= clock.now()) fail("summary_job_expired", 410);
        if (job.fingerprint !== fingerprint) fail("summary_idempotency_conflict");
        if (existing.epoch !== epoch) {
          registry.observations[clientId] = { ...existing, epoch, versions: context.versions };
          await view.set({ [SUMMARY_EXECUTIONS_STORAGE_KEY]: registry });
        }
        return { observationId: clientId };
      }
      // A lost first open reply can be retried for one minute. After that, an
      // absent observation is never silently turned into new generation work.
      if (startedAt > clock.now() + 5_000 || clock.now() - startedAt > 60_000) fail("summary_request_lost", 410);
      prune(registry);
      let job = Object.values(registry.jobs).find(candidate => candidate.owner === context.identity.owner &&
        candidate.fingerprint === fingerprint && candidate.state !== "failed");
      if (Object.keys(registry.observations).length >= 2048 || (!job && Object.keys(registry.jobs).length >= 512)) fail("summary_local_capacity", 429);
      if (!job) {
        const key = createId();
        job = { requestKey: key, owner: context.identity.owner, operation, body: normalized, fingerprint,
          createdAt: clock.now(), expiresAt: clock.now() + DAY, jobId: null, state: "pending" };
        registry.jobs[key] = job;
      }
      registry.observations[clientId] = { owner: context.identity.owner, sessionId: context.identity.sessionId,
        requestKey: job.requestKey, epoch, versions: context.versions, createdAt: clock.now() };
      await view.set({ [SUMMARY_EXECUTIONS_STORAGE_KEY]: registry });
      return { observationId: clientId };
    }));
  }

  async function executeStep(observationId) {
    return session.run(async context => {
      const claimed = await repository.transaction(async view => {
        await context.assertInView(view);
        const registry = readRegistry(await view.get(SUMMARY_EXECUTIONS_STORAGE_KEY));
        const observation = registry.observations[observationId];
        checkObservation(observation, context);
        const job = registry.jobs[observation.requestKey];
        if (!job || job.owner !== context.identity.owner) fail("summary_request_lost", 410);
        if (job.expiresAt <= clock.now()) fail("summary_job_expired", 410);
        if (observation.epoch !== epoch) {
          registry.observations[observationId] = { ...observation, epoch, versions: context.versions };
          await view.set({ [SUMMARY_EXECUTIONS_STORAGE_KEY]: registry });
        }
        return { job, observation };
      });
      const result = await request({ accessToken: context.accessToken, ...claimed.job });
      await repository.transaction(async view => {
        await context.assertInView(view);
        const registry = readRegistry(await view.get(SUMMARY_EXECUTIONS_STORAGE_KEY));
        const observation = registry.observations[observationId];
        checkObservation(observation, context);
        const current = registry.jobs[claimed.job.requestKey];
        if (!current || current.owner !== context.identity.owner ||
            (current.jobId && current.jobId !== result.jobId)) fail("summary_request_lost", 410);
        // A slower 202 cannot overwrite a terminal result recorded by another
        // tab. Payloads and bearer/event tokens remain only in this reply.
        const terminal = ["completed", "failed"].includes(current.state);
        registry.jobs[current.requestKey] = { ...current, jobId: result.jobId,
          expiresAt: result.expiresAt, state: terminal ? current.state : result.state };
        registry.observations[observationId] = { ...observation, epoch, versions: context.versions };
        await view.set({ [SUMMARY_EXECUTIONS_STORAGE_KEY]: registry });
      });
      return result;
    });
  }
  function step({ observationId }) {
    if (!ID.test(observationId ?? "")) return Promise.reject(new UserAuthApiError("summary_invalid_request", 400));
    if (inFlight.has(observationId)) return inFlight.get(observationId);
    const pending = executeStep(observationId).finally(() => {
      if (inFlight.get(observationId) === pending) inFlight.delete(observationId);
    });
    inFlight.set(observationId, pending);
    return pending;
  }
  return Object.freeze({ open, step });
}
