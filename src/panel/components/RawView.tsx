import { useState, useCallback } from "react";
import { copyToClipboard } from "../utils/copy";

interface RawViewProps {
  body: string | null;
}

export default function RawView({ body }: RawViewProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    if (!body) return;
    const success = await copyToClipboard(body);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }, [body]);

  if (!body) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500 text-sm">
        No response body
      </div>
    );
  }

  return (
    <div className="p-4 overflow-auto h-full relative group">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
          Raw Response
        </h3>
        <button
          onClick={handleCopy}
          className="px-2 py-0.5 text-xs rounded bg-gray-700 hover:bg-gray-600 text-gray-300"
        >
          {copied ? "Copied!" : "Copy Raw"}
        </button>
      </div>
      <div className="bg-gray-800 rounded-lg p-3">
        <pre className="text-sm text-gray-300 whitespace-pre-wrap break-all font-mono">
          {body}
        </pre>
      </div>
    </div>
  );
}
