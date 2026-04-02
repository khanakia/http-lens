import { useState } from "react";
import JsonViewer from "./JsonViewer";

interface SchemaViewerProps {
  responseBody: string | null;
}

interface SchemaType {
  name: string;
  kind: string;
  fields?: Array<{
    name: string;
    type: { name?: string; kind: string; ofType?: { name?: string; kind: string } };
  }>;
}

export default function SchemaViewer({ responseBody }: SchemaViewerProps) {
  const [selectedType, setSelectedType] = useState<string | null>(null);

  if (!responseBody) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500 text-sm">
        No response body to parse
      </div>
    );
  }

  let schema: { types: SchemaType[] } | null = null;
  try {
    const parsed = JSON.parse(responseBody);
    schema = parsed?.data?.__schema || null;
  } catch {
    return (
      <div className="flex items-center justify-center h-full text-gray-500 text-sm">
        Response is not a valid introspection result
      </div>
    );
  }

  if (!schema) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500 text-sm">
        No __schema found in response
      </div>
    );
  }

  const userTypes = schema.types.filter(
    (t) => !t.name.startsWith("__") && t.kind !== "SCALAR"
  );

  const selected = selectedType
    ? schema.types.find((t) => t.name === selectedType)
    : null;

  return (
    <div className="flex h-full">
      <div className="w-56 border-r border-gray-700 overflow-auto">
        <div className="p-2 text-xs text-gray-500 uppercase tracking-wider font-semibold">
          Types ({userTypes.length})
        </div>
        {userTypes.map((type) => (
          <button
            key={type.name}
            onClick={() => setSelectedType(type.name)}
            className={`w-full text-left px-3 py-1.5 text-sm hover:bg-gray-800 ${
              selectedType === type.name
                ? "bg-gray-800 text-blue-400"
                : "text-gray-300"
            }`}
          >
            <span className="text-gray-500 text-xs mr-1.5">{type.kind[0]}</span>
            {type.name}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-auto p-4">
        {selected ? (
          <div>
            <h3 className="text-lg font-mono text-blue-400 mb-1">
              {selected.name}
            </h3>
            <span className="text-xs text-gray-500 uppercase">{selected.kind}</span>
            {selected.fields && (
              <div className="mt-4 space-y-1">
                {selected.fields.map((field) => (
                  <div
                    key={field.name}
                    className="flex items-center gap-2 text-sm font-mono bg-gray-800 rounded px-3 py-1.5"
                  >
                    <span className="text-purple-400">{field.name}</span>
                    <span className="text-gray-500">:</span>
                    <span className="text-cyan-400">
                      {formatType(field.type)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-6">
              <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                Raw
              </h4>
              <div className="bg-gray-800 rounded-lg p-3">
                <JsonViewer data={selected} defaultExpanded={false} />
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full text-gray-500 text-sm">
            Select a type to view its fields
          </div>
        )}
      </div>
    </div>
  );
}

function formatType(type: { name?: string; kind: string; ofType?: { name?: string; kind: string } }): string {
  if (type.name) return type.name;
  if (type.kind === "NON_NULL" && type.ofType) return `${formatType(type.ofType)}!`;
  if (type.kind === "LIST" && type.ofType) return `[${formatType(type.ofType)}]`;
  return type.kind;
}
