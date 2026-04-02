import { useMemo } from "react";
import { useRequestStore } from "../stores/requestStore";
import type { NetworkRequest } from "../types";

export interface DiffResult {
  left: NetworkRequest | null;
  right: NetworkRequest | null;
}

export function useDiff(): DiffResult {
  const requests = useRequestStore((s) => s.requests);
  const diffIds = useRequestStore((s) => s.diffIds);

  return useMemo(() => {
    if (!diffIds) return { left: null, right: null };
    return {
      left: requests.find((r) => r.id === diffIds[0]) || null,
      right: requests.find((r) => r.id === diffIds[1]) || null,
    };
  }, [requests, diffIds]);
}
