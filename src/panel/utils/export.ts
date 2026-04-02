import type { NetworkRequest } from "../types";

export function exportAsJson(requests: NetworkRequest[]): void {
  const blob = new Blob([JSON.stringify(requests, null, 2)], {
    type: "application/json",
  });
  downloadBlob(blob, `http-lens-export-${timestamp()}.json`);
}

export function exportAsHar(requests: NetworkRequest[]): void {
  const har = {
    log: {
      version: "1.2",
      creator: { name: "HTTP Lens", version: "0.1.0" },
      entries: requests.map((req) => ({
        startedDateTime: new Date(req.timestamp).toISOString(),
        time: req.duration,
        request: {
          method: req.method,
          url: req.url,
          headers: req.requestHeaders,
          postData: req.requestBody
            ? { mimeType: "application/json", text: req.requestBody }
            : undefined,
        },
        response: {
          status: req.status,
          statusText: req.statusText,
          headers: req.responseHeaders,
          content: {
            size: req.size,
            mimeType: req.mimeType,
            text: req.responseBody || "",
          },
        },
        timings: { send: 0, wait: req.duration, receive: 0 },
      })),
    },
  };

  const blob = new Blob([JSON.stringify(har, null, 2)], {
    type: "application/json",
  });
  downloadBlob(blob, `http-lens-export-${timestamp()}.har`);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function timestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
}
