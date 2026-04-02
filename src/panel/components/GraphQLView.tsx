import type { GraphQLInfo } from "../types";
import JsonViewer from "./JsonViewer";
import { useState, useCallback } from "react";
import { copyToClipboard } from "../utils/copy";

interface GraphQLViewProps {
  graphql: GraphQLInfo;
}

export default function GraphQLView({ graphql }: GraphQLViewProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyQuery = useCallback(async () => {
    const success = await copyToClipboard(graphql.query);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }, [graphql.query]);

  return (
    <div className="p-4 overflow-auto h-full space-y-4">
      {graphql.operationName && (
        <section>
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            Operation
          </h3>
          <div className="bg-gray-800 rounded-lg p-3">
            <span className="text-cyan-400 font-mono text-sm">
              {graphql.operationName}
            </span>
            {graphql.isIntrospection && (
              <span className="ml-2 px-1.5 py-0.5 text-xs rounded bg-yellow-900 text-yellow-300">
                Introspection
              </span>
            )}
          </div>
        </section>
      )}

      <section>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Query
          </h3>
          <button
            onClick={handleCopyQuery}
            className="px-2 py-0.5 text-xs rounded bg-gray-700 hover:bg-gray-600 text-gray-300"
          >
            {copied ? "Copied!" : "Copy Query"}
          </button>
        </div>
        <div className="bg-gray-800 rounded-lg p-3">
          <pre className="text-sm text-green-300 whitespace-pre-wrap font-mono">
            {graphql.query}
          </pre>
        </div>
      </section>

      {graphql.variables && Object.keys(graphql.variables).length > 0 && (
        <section>
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            Variables
          </h3>
          <div className="bg-gray-800 rounded-lg p-3">
            <JsonViewer data={graphql.variables} />
          </div>
        </section>
      )}
    </div>
  );
}
