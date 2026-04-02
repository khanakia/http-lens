import { useEffect } from "react";
import { useRequestStore } from "../stores/requestStore";
import { detectGraphQL } from "../utils/graphql";
import type { NetworkRequest, Header } from "../types";

let idCounter = 0;

function generateId(): string {
  return `req_${Date.now()}_${idCounter++}`;
}

function mapHeaders(
  headers: Array<{ name: string; value: string }>
): Header[] {
  return headers.map((h) => ({ name: h.name, value: h.value }));
}

export function useNetworkRequests() {
  const addRequest = useRequestStore((s) => s.addRequest);

  useEffect(() => {
    if (!chrome?.devtools?.network) {
      console.warn("HTTP Lens: chrome.devtools.network not available");
      return;
    }

    const listener = (entry: chrome.devtools.network.Request) => {
      const har = entry as unknown as {
        request: {
          method: string;
          url: string;
          headers: Array<{ name: string; value: string }>;
          postData?: { text?: string };
        };
        response: {
          status: number;
          statusText: string;
          headers: Array<{ name: string; value: string }>;
          content: { size: number; mimeType: string };
        };
        time: number;
        startedDateTime: string;
      };

      const requestBody = har.request.postData?.text || null;

      entry.getContent((content) => {
        const request: NetworkRequest = {
          id: generateId(),
          url: har.request.url,
          method: har.request.method,
          status: har.response.status,
          statusText: har.response.statusText,
          timestamp: new Date(har.startedDateTime).getTime(),
          duration: Math.round(har.time),
          size: har.response.content.size,
          mimeType: har.response.content.mimeType,
          requestHeaders: mapHeaders(har.request.headers),
          responseHeaders: mapHeaders(har.response.headers),
          requestBody,
          responseBody: content || null,
          graphql: detectGraphQL(har.request.url, requestBody),
          isReplay: false,
          originalRequestId: null,
        };

        addRequest(request);
      });
    };

    chrome.devtools.network.onRequestFinished.addListener(
      listener as (request: chrome.devtools.network.Request) => void
    );

    return () => {
      chrome.devtools.network.onRequestFinished.removeListener(
        listener as (request: chrome.devtools.network.Request) => void
      );
    };
  }, [addRequest]);
}
