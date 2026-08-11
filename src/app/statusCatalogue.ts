/*
 * The case lifecycle, as the citizen sees it.
 *
 * The stages below are the *initial* state so a progress bar never renders
 * blank, and the fallback when the backend cannot be reached. The real order is
 * /status-catalogue, fetched once and cached in this module — so a stage added
 * or renamed on the backend does not leave the app quietly drawing the wrong
 * step count.
 *
 * The API's `pipeline_order` opens with `draft`. This app does not: a draft has
 * not entered the pipeline at all, and `progressOf` gives it a nominal sliver
 * instead of a first step. `draft` is therefore dropped from whatever the API
 * sends, which is what keeps "step 1 of 5" meaning "submitted".
 *
 * Mirrors the caching in serviceConfig.ts, including the mutate-in-place so the
 * exported array identity — captured at import time by the pages — stays valid.
 */
import { useEffect, useState } from "react";

import { catalog } from "./api/endpoints";
import type { CaseStatus, StatusMeta } from "./api/types";

/** The stage a case is in before it has entered the pipeline. */
const PRE_PIPELINE: CaseStatus = "draft";

/** The stages a citizen sees a case move through, in order. */
export const PIPELINE: CaseStatus[] = [
  "submitted",
  "certified",
  "under-review",
  "registered",
  "issued",
];

/** Per-status presentation from the API, keyed by status. Empty until loaded. */
export const STATUS_META: Record<string, StatusMeta> = {};

let loaded = false;
let pending: Promise<void> | null = null;
const listeners = new Set<() => void>();

/** True once /status-catalogue has been read at least once in this tab. */
export function isStatusCatalogueLoaded(): boolean {
  return loaded;
}

/**
 * Read /status-catalogue once per tab and fold it into PIPELINE / STATUS_META.
 * Concurrent callers share the request; a failure is swallowed (the seeded order
 * stays in use) and the next call retries.
 */
export function loadStatusCatalogue(): Promise<void> {
  if (loaded) return Promise.resolve();
  if (pending) return pending;

  pending = catalog
    .statusCatalogue()
    .then((cat) => {
      const order = (cat?.pipeline_order ?? []).filter((s) => s !== PRE_PIPELINE);
      // An empty or draft-only answer would wipe the bar; keep the seed instead.
      if (order.length > 0) PIPELINE.splice(0, PIPELINE.length, ...order);
      for (const meta of cat?.statuses ?? []) {
        if (meta?.status) STATUS_META[meta.status] = meta;
      }
      loaded = true;
    })
    .catch(() => {
      // Offline or the API is down — the seeded order above is the fallback.
    })
    .finally(() => {
      pending = null;
      listeners.forEach((fn) => fn());
    });

  return pending;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The live pipeline, re-rendering the caller when the catalogue lands.
 *
 *   const { pipeline } = usePipeline();
 *
 * `pipeline` is never empty: until the catalogue arrives it is the seeded order.
 */
export function usePipeline(): { pipeline: CaseStatus[]; loading: boolean } {
  const [, setVersion] = useState(0);
  const [loading, setLoading] = useState(!loaded);

  useEffect(() => {
    if (loaded) {
      setLoading(false);
      return;
    }

    let alive = true;
    setLoading(true);

    const unsubscribe = subscribe(() => {
      if (!alive) return;
      setVersion((n) => n + 1);
      setLoading(false);
    });

    void loadStatusCatalogue();

    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  return { pipeline: PIPELINE, loading };
}
