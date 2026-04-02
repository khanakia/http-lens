import { useRequestStore } from "../stores/requestStore";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];
const STATUS_RANGES = ["2xx", "3xx", "4xx", "5xx"];
const TYPES = [
  { value: "all" as const, label: "All" },
  { value: "graphql" as const, label: "GraphQL" },
  { value: "rest" as const, label: "REST" },
];

export default function SearchBar() {
  const filters = useRequestStore((s) => s.filters);
  const setFilter = useRequestStore((s) => s.setFilter);

  return (
    <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-700 bg-gray-850">
      <div className="relative flex-1">
        <svg
          className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        <input
          type="text"
          placeholder="Filter by URL dd or operation name..."
          value={filters.search}
          onChange={(e) => setFilter({ search: e.target.value })}
          className="w-full pl-8 pr-3 py-1.5 text-sm bg-gray-800 border border-gray-700 rounded text-gray-200 placeholder-gray-500 focus:outline-none focus:border-blue-500"
        />
      </div>

      <input
        type="text"
        placeholder="Domain filter (e.g. api.example.com, -analytics.google.com)"
        value={filters.domain}
        onChange={(e) => setFilter({ domain: e.target.value })}
        className="w-48 px-2 py-1.5 text-xs bg-gray-800 border border-gray-700 rounded text-gray-200 placeholder-gray-500 focus:outline-none focus:border-blue-500"
        title="Comma-separated domains. Prefix with - to exclude."
      />

      <select
        value={filters.method || ""}
        onChange={(e) => setFilter({ method: e.target.value || null })}
        className="text-xs bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-gray-300 focus:outline-none focus:border-blue-500"
      >
        <option value="">Method</option>
        {METHODS.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>

      <select
        value={filters.statusRange || ""}
        onChange={(e) => setFilter({ statusRange: e.target.value || null })}
        className="text-xs bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-gray-300 focus:outline-none focus:border-blue-500"
      >
        <option value="">Status</option>
        {STATUS_RANGES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>

      <div className="flex rounded overflow-hidden border border-gray-700">
        {TYPES.map((t) => (
          <button
            key={t.value}
            onClick={() => setFilter({ type: t.value })}
            className={`px-2 py-1 text-xs ${filters.type === t.value
              ? "bg-blue-600 text-white"
              : "bg-gray-800 text-gray-400 hover:text-gray-200"
              }`}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}
