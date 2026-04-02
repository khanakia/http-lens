import { create } from "zustand";
import type { NetworkRequest, FilterState } from "../types";

// Storage key for chrome.storage.session. All captured requests are persisted
// under this key so they survive extension reloads during development.
// chrome.storage.session clears when the browser closes (not on reload).
const STORAGE_KEY = "httplens_requests";

interface RequestStore {
  requests: NetworkRequest[];
  selectedId: string | null;
  diffIds: [string, string] | null;
  diffMode: boolean;
  filters: FilterState;
  hydrated: boolean;

  addRequest: (request: NetworkRequest) => void;
  selectRequest: (id: string | null) => void;
  clearRequests: () => void;
  setFilter: (filter: Partial<FilterState>) => void;
  toggleDiffMode: () => void;
  setDiffIds: (ids: [string, string] | null) => void;
  toggleDiffSelection: (id: string) => void;
  importRequests: (requests: NetworkRequest[]) => void;
  hydrate: () => void;
}

// Write the full requests array to chrome.storage.session.
// Called by addRequest(), importRequests(), and clearRequests().
// Uses optional chaining because chrome.storage may not exist outside
// the extension context (e.g., running in a regular browser tab for testing).
function persistRequests(requests: NetworkRequest[]) {
  try {
    chrome?.storage?.session?.set({ [STORAGE_KEY]: requests });
  } catch {
    // Storage unavailable (outside extension context)
  }
}

export const useRequestStore = create<RequestStore>((set) => ({
  requests: [],
  selectedId: null,
  diffIds: null,
  diffMode: false,
  hydrated: false,
  filters: {
    search: "",
    method: null,
    statusRange: null,
    type: "all",
    domain: "",
  },

  // Read stored requests from chrome.storage.session and load them into state.
  // Called once on App mount. Sets hydrated=true when done (whether data was found or not).
  hydrate: () => {
    try {
      chrome?.storage?.session?.get(STORAGE_KEY, (result) => {
        const stored = result?.[STORAGE_KEY];
        if (Array.isArray(stored) && stored.length > 0) {
          set({ requests: stored, hydrated: true });
        } else {
          set({ hydrated: true });
        }
      });
    } catch {
      set({ hydrated: true });
    }
  },

  addRequest: (request) =>
    set((state) => {
      const next = [...state.requests, request];
      persistRequests(next);
      return { requests: next };
    }),

  selectRequest: (id) => set({ selectedId: id }),

  clearRequests: () => {
    persistRequests([]);
    set({ requests: [], selectedId: null, diffIds: null });
  },

  setFilter: (filter) =>
    set((state) => ({
      filters: { ...state.filters, ...filter },
    })),

  toggleDiffMode: () =>
    set((state) => ({
      diffMode: !state.diffMode,
      diffIds: null,
    })),

  setDiffIds: (ids) => set({ diffIds: ids }),

  toggleDiffSelection: (id) =>
    set((state) => {
      if (!state.diffMode) return state;
      const current = state.diffIds;
      if (!current) return { diffIds: [id, id] as [string, string] };
      if (current[0] === id) return { diffIds: null };
      return { diffIds: [current[0], id] as [string, string] };
    }),

  importRequests: (requests) =>
    set((state) => {
      const next = [...state.requests, ...requests];
      persistRequests(next);
      return { requests: next };
    }),
}));
