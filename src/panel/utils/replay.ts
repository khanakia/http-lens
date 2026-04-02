import type { NetworkRequest } from "../types";

export interface ReplayResponse {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: string;
  duration: number;
}

// Request host permission for the target URL's origin.
// Uses optional_host_permissions so the extension doesn't need broad access upfront.
// Chrome prompts the user to grant access on first replay to a new origin.
async function ensureHostPermission(url: string): Promise<void> {
  try {
    const origin = new URL(url).origin + "/*";
    const granted = await chrome.permissions.request({
      origins: [origin],
    });
    if (!granted) {
      throw new Error(`Permission denied for ${new URL(url).hostname}. Allow access to replay.`);
    }
  } catch (err) {
    if (err instanceof Error) throw err;
    throw new Error("Failed to request host permission.");
  }
}

export async function replayRequest(
  request: NetworkRequest
): Promise<ReplayResponse> {
  if (!chrome?.runtime?.sendMessage) {
    throw new Error("Extension runtime disconnected. Close and reopen DevTools.");
  }

  // Request permission for this origin before replaying
  await ensureHostPermission(request.url);

  return new Promise((resolve, reject) => {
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
