import type { NetworkRequest } from "../types";
import { diffObjects, type DiffEntry } from "../utils/diff";
import { useMemo } from "react";

interface DiffViewProps {
  left: NetworkRequest;
  right: NetworkRequest;
}

export default function DiffView({ left, right }: DiffViewProps) {
  const sections = useMemo(() => {
    const tryParse = (s: string | null) => {
      if (!s) return null;
      try {
        return JSON.parse(s);
      } catch {
        return s;
      }
    };

    return [
      {
        label: "Request Headers",
        diff: diffObjects(
          Object.fromEntries(left.requestHeaders.map((h) => [h.name, h.value])),
          Object.fromEntries(right.requestHeaders.map((h) => [h.name, h.value]))
        ),
      },
      {
        label: "Response Headers",
        diff: diffObjects(
          Object.fromEntries(left.responseHeaders.map((h) => [h.name, h.value])),
          Object.fromEntries(right.responseHeaders.map((h) => [h.name, h.value]))
        ),
      },
      {
        label: "Request Body",
        diff: diffObjects(
          tryParse(left.requestBody),
          tryParse(right.requestBody)
        ),
      },
      {
        label: "Response Body",
        diff: diffObjects(
          tryParse(left.responseBody),
          tryParse(right.responseBody)
        ),
      },
    ];
  }, [left, right]);

  return (
    <div className="p-4 overflow-auto h-full space-y-6">
      <div className="flex gap-4 text-sm">
        <div className="flex-1 bg-gray-800 rounded-lg p-3">
          <div className="text-gray-500 text-xs mb-1">Left</div>
          <div className="text-gray-200 truncate">
            {left.method} {left.url}
          </div>
        </div>
        <div className="flex-1 bg-gray-800 rounded-lg p-3">
          <div className="text-gray-500 text-xs mb-1">Right</div>
          <div className="text-gray-200 truncate">
            {right.method} {right.url}
          </div>
        </div>
      </div>

      {sections.map(({ label, diff }) => {
        const changes = diff.filter((d) => d.type !== "unchanged");
        if (changes.length === 0) return null;

        return (
          <section key={label}>
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
              {label}{" "}
              <span className="text-gray-600">({changes.length} changes)</span>
            </h3>
            <div className="bg-gray-800 rounded-lg p-3 space-y-1">
              {changes.map((entry, i) => (
                <DiffRow key={i} entry={entry} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function DiffRow({ entry }: { entry: DiffEntry }) {
  const colors = {
    added: "text-green-400 bg-green-900/20",
    removed: "text-red-400 bg-red-900/20",
    changed: "text-yellow-400 bg-yellow-900/20",
    unchanged: "text-gray-400",
  };

  const labels = {
    added: "+",
    removed: "-",
    changed: "~",
    unchanged: " ",
  };

  return (
    <div
      className={`flex items-start gap-2 text-xs font-mono rounded px-2 py-1 ${colors[entry.type]}`}
    >
      <span className="font-bold w-3 shrink-0">{labels[entry.type]}</span>
      <span className="text-gray-400 shrink-0">{entry.path}</span>
      {entry.type === "changed" && (
        <span>
          <span className="text-red-400 line-through">
            {formatValue(entry.left)}
          </span>
          {" → "}
          <span className="text-green-400">{formatValue(entry.right)}</span>
        </span>
      )}
      {entry.type === "added" && (
        <span className="text-green-400">{formatValue(entry.right)}</span>
      )}
      {entry.type === "removed" && (
        <span className="text-red-400">{formatValue(entry.left)}</span>
      )}
    </div>
  );
}

function formatValue(value: unknown): string {
  if (typeof value === "string") return `"${value}"`;
  return JSON.stringify(value);
}
