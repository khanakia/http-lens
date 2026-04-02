import type { NetworkRequest } from "../types";

export interface ReplayResponse {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: string;
  duration: number;
}

export async function replayRequest(
  request: NetworkRequest
): Promise<ReplayResponse> {
  return new Promise((resolve, reject) => {
    if (!chrome?.runtime?.sendMessage) {
      reject(new Error("Extension runtime disconnected. Close and reopen DevTools."));
      return;
    }
    chrome.runtime.sendMessage(
      {
        type: "REPLAY_REQUEST",
        payload: {
          url: request.url,
          method: request.method,
          headers: Object.fromEntries(
            request.requestHeaders
              // Filter out HTTP/2 pseudo-headers (start with ":") and
              // headers that fetch() sets automatically or rejects
              .filter((h) => {
                const name = h.name.toLowerCase();
                return (
                  !name.startsWith(":") &&
                  name !== "host" &&
                  name !== "connection" &&
                  name !== "content-length"
                );
              })
              .map((h) => [h.name, h.value])
          ),
          body: request.requestBody,
        },
      },
      (response) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (response?.error) {
          reject(new Error(response.error));
          return;
        }
        resolve(response);
      }
    );
  });
}
