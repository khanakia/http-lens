import JsonViewer from "./JsonViewer";

interface BodyViewProps {
  body: string | null;
  label: string;
}

export default function BodyView({ body, label }: BodyViewProps) {
  if (!body) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500 text-sm">
        No {label.toLowerCase()} body
      </div>
    );
  }

  // Try parsing as JSON
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(body);
  } catch {
    // Not JSON, show as raw text
  }

  return (
    <div className="p-4 overflow-auto h-full">
      <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
        {label} Body
      </h3>
      <div className="bg-gray-800 rounded-lg p-3">
        {parsed !== null ? (
          <JsonViewer data={parsed} />
        ) : (
          <pre className="text-sm text-gray-300 whitespace-pre-wrap break-all font-mono">
            {body}
          </pre>
        )}
      </div>
    </div>
  );
}
