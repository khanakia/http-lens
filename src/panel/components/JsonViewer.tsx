import { useState, useCallback } from "react";
import { copyToClipboard } from "../utils/copy";

interface JsonViewerProps {
  data: unknown;
  label?: string;
  defaultExpanded?: boolean;
}

export default function JsonViewer({
  data,
  label,
  defaultExpanded = true,
}: JsonViewerProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    const success = await copyToClipboard(data);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }, [data]);

  return (
    <div className="relative group">
      <button
        onClick={handleCopy}
        className="absolute top-1 right-1 z-10 px-2 py-0.5 text-xs rounded bg-gray-700 hover:bg-gray-600 text-gray-300 opacity-0 group-hover:opacity-100 transition-opacity"
      >
        {copied ? "Copied!" : "Copy"}
      </button>
      {label && (
        <div className="text-xs text-gray-500 mb-1 font-medium uppercase tracking-wide">
          {label}
        </div>
      )}
      <div className="font-mono text-sm leading-relaxed">
        <JsonNode data={data} depth={0} defaultExpanded={defaultExpanded} />
      </div>
    </div>
  );
}

function JsonNode({
  data,
  depth,
  keyName,
  defaultExpanded,
}: {
  data: unknown;
  depth: number;
  keyName?: string;
  defaultExpanded: boolean;
}) {
  const [expanded, setExpanded] = useState(
    defaultExpanded && depth < 3
  );

  if (data === null)
    return (
      <span>
        {keyName !== undefined && <Key name={keyName} />}
        <span className="text-gray-500">null</span>
      </span>
    );

  if (typeof data === "boolean")
    return (
      <span>
        {keyName !== undefined && <Key name={keyName} />}
        <span className="text-yellow-400">{String(data)}</span>
      </span>
    );

  if (typeof data === "number")
    return (
      <span>
        {keyName !== undefined && <Key name={keyName} />}
        <span className="text-blue-400">{data}</span>
      </span>
    );

  if (typeof data === "string") {
    // Try to parse as JSON for nested objects
    if (data.length < 10000) {
      try {
        const parsed = JSON.parse(data);
        if (typeof parsed === "object" && parsed !== null) {
          return (
            <JsonNode
              data={parsed}
              depth={depth}
              keyName={keyName}
              defaultExpanded={defaultExpanded}
            />
          );
        }
      } catch {
        // Not JSON
      }
    }
    return (
      <span>
        {keyName !== undefined && <Key name={keyName} />}
        <span className="text-green-400">"{data}"</span>
      </span>
    );
  }

  if (Array.isArray(data)) {
    if (data.length === 0) {
      return (
        <span>
          {keyName !== undefined && <Key name={keyName} />}
          <span className="text-gray-400">[]</span>
        </span>
      );
    }
    return (
      <div style={{ paddingLeft: depth > 0 ? 16 : 0 }}>
        <span
          className="cursor-pointer select-none hover:text-white text-gray-400"
          onClick={() => setExpanded(!expanded)}
        >
          {keyName !== undefined && <Key name={keyName} />}
          {expanded ? "▾" : "▸"}{" "}
          <span className="text-gray-500">[{data.length}]</span>
        </span>
        {expanded && (
          <div className="border-l border-gray-700 ml-1 pl-3">
            {data.map((item, i) => (
              <div key={i}>
                <JsonNode
                  data={item}
                  depth={depth + 1}
                  keyName={String(i)}
                  defaultExpanded={defaultExpanded}
                />
                {i < data.length - 1 && (
                  <span className="text-gray-600">,</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (typeof data === "object") {
    const entries = Object.entries(data as Record<string, unknown>);
    if (entries.length === 0) {
      return (
        <span>
          {keyName !== undefined && <Key name={keyName} />}
          <span className="text-gray-400">{"{}"}</span>
        </span>
      );
    }
    return (
      <div style={{ paddingLeft: depth > 0 ? 16 : 0 }}>
        <span
          className="cursor-pointer select-none hover:text-white text-gray-400"
          onClick={() => setExpanded(!expanded)}
        >
          {keyName !== undefined && <Key name={keyName} />}
          {expanded ? "▾" : "▸"}{" "}
          <span className="text-gray-500">
            {"{"}
            {entries.length}
            {"}"}
          </span>
        </span>
        {expanded && (
          <div className="border-l border-gray-700 ml-1 pl-3">
            {entries.map(([key, value], i) => (
              <div key={key}>
                <JsonNode
                  data={value}
                  depth={depth + 1}
                  keyName={key}
                  defaultExpanded={defaultExpanded}
                />
                {i < entries.length - 1 && (
                  <span className="text-gray-600">,</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return <span className="text-gray-500">{String(data)}</span>;
}

function Key({ name }: { name: string }) {
  return (
    <>
      <span className="text-purple-400">"{name}"</span>
      <span className="text-gray-500">: </span>
    </>
  );
}
