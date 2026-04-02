import { useState, useCallback } from "react";
import { useRequestStore } from "../stores/requestStore";
import type { DetailTab, NetworkRequest } from "../types";
import { toCurl } from "../utils/curl";
import { copyToClipboard } from "../utils/copy";
import HeadersView from "./HeadersView";
import BodyView from "./BodyView";
import RawView from "./RawView";
import GraphQLView from "./GraphQLView";
import ReplayView from "./ReplayView";
import SchemaViewer from "./SchemaViewer";

export default function RequestDetail() {
  const selectedId = useRequestStore((s) => s.selectedId);
  const requests = useRequestStore((s) => s.requests);
  const [activeTab, setActiveTab] = useState<DetailTab>("headers");
  const [curlCopied, setCurlCopied] = useState(false);

  const request = requests.find((r) => r.id === selectedId);

  const handleCopyCurl = useCallback(async () => {
    if (!request) return;
    const curl = toCurl(request);
    const success = await copyToClipboard(curl);
    if (success) {
      setCurlCopied(true);
      setTimeout(() => setCurlCopied(false), 1500);
    }
  }, [request]);

  if (!request) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500 text-sm">
        Select a request to view details
      </div>
    );
  }

  const tabs: { id: DetailTab; label: string; show: boolean }[] = [
    { id: "headers", label: "Headers", show: true },
    { id: "request", label: "Request", show: true },
    { id: "response", label: "Response", show: true },
    { id: "raw", label: "Raw", show: true },
    { id: "graphql", label: "GraphQL", show: !!request.graphql },
    { id: "replay", label: "Replay", show: true },
  ];

  const visibleTabs = tabs.filter((t) => t.show);

  return (
    <div className="flex flex-col h-full">
      <div className="flex border-b border-gray-700 bg-gray-900 shrink-0">
        {visibleTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? "border-blue-500 text-blue-400"
                : "border-transparent text-gray-500 hover:text-gray-300"
            }`}
          >
            {tab.label}
          </button>
        ))}
        <div className="flex-1" />
        <button
          onClick={handleCopyCurl}
          className="px-3 py-1 mr-2 my-1 text-xs rounded bg-gray-800 text-gray-400 hover:text-gray-200 border border-gray-700"
        >
          {curlCopied ? "Copied!" : "Copy as cURL"}
        </button>
      </div>
      <div className="flex-1 overflow-hidden">
        <TabContent tab={activeTab} request={request} />
      </div>
    </div>
  );
}

function TabContent({
  tab,
  request,
}: {
  tab: DetailTab;
  request: NetworkRequest;
}) {
  switch (tab) {
    case "headers":
      return <HeadersView request={request} />;
    case "request":
      return <BodyView body={request.requestBody} label="Request" />;
    case "response":
      return <BodyView body={request.responseBody} label="Response" />;
    case "raw":
      return <RawView body={request.responseBody} />;
    case "graphql":
      if (request.graphql?.isIntrospection) {
        return <SchemaViewer responseBody={request.responseBody} />;
      }
      return request.graphql ? (
        <GraphQLView graphql={request.graphql} />
      ) : null;
    case "replay":
      return <ReplayView request={request} />;
    default:
      return null;
  }
}
