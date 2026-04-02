import { useMemo } from "react";
import { useRequestStore } from "../stores/requestStore";
import type { NetworkRequest } from "../types";

export function useFilteredRequests(): NetworkRequest[] {
  const requests = useRequestStore((s) => s.requests);
  const filters = useRequestStore((s) => s.filters);

  return useMemo(() => {
    return requests.filter((req) => {
      // Text search
      if (filters.search) {
        const term = filters.search.toLowerCase();
        const matchUrl = req.url.toLowerCase().includes(term);
        const matchOp = req.graphql?.operationName
          ?.toLowerCase()
          .includes(term);
        if (!matchUrl && !matchOp) return false;
      }

      // Method filter
      if (filters.method && req.method !== filters.method) return false;

      // Status range filter
      if (filters.statusRange) {
        const firstDigit = String(req.status)[0];
        if (filters.statusRange !== `${firstDigit}xx`) return false;
      }

      // Type filter
      if (filters.type === "graphql" && !req.graphql) return false;
      if (filters.type === "rest" && req.graphql) return false;

      // Domain filter — supports multiple comma-separated domains.
      // Prefix with "-" to exclude. Examples:
      //   "api.example.com"                → only show this domain
      //   "api.example.com, cdn.example.com" → show both
      //   "-analytics.google.com"          → exclude this domain
      //   "api.example.com, -cdn.example.com" → show api, exclude cdn
      if (filters.domain) {
        const rules = filters.domain
          .split(",")
          .map((d) => d.trim().toLowerCase())
          .filter(Boolean);

        if (rules.length > 0) {
          let hostname: string;
          try {
            hostname = new URL(req.url).hostname.toLowerCase();
          } catch {
            hostname = "";
          }

          const includes = rules.filter((r) => !r.startsWith("-"));
          const excludes = rules
            .filter((r) => r.startsWith("-"))
            .map((r) => r.slice(1));

          // If any exclude rule matches, reject
          if (excludes.some((ex) => hostname.includes(ex))) return false;

          // If there are include rules, at least one must match
          if (includes.length > 0 && !includes.some((inc) => hostname.includes(inc)))
            return false;
        }
      }

      return true;
    });
  }, [requests, filters]);
}
