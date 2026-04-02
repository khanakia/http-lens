import type { NetworkRequest } from "../types";
import { detectGraphQL } from "./graphql";

export function importFile(file: File): Promise<NetworkRequest[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const data = JSON.parse(text);

        // Check if it's HAR format
        if (data.log?.entries) {
          resolve(importHar(data));
        } else if (Array.isArray(data)) {
          // Assume it's our JSON export format
          resolve(data);
        } else {
          reject(new Error("Unknown format"));
        }
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsText(file);
  });
}

function importHar(har: {
  log: {
    entries: Array<{
      startedDateTime: string;
      time: number;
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
        content: { size: number; mimeType: string; text?: string };
      };
    }>;
  };
}): NetworkRequest[] {
  let counter = 0;
  return har.log.entries.map((entry) => {
    const requestBody = entry.request.postData?.text || null;
    return {
      id: `import_${Date.now()}_${counter++}`,
      url: entry.request.url,
      method: entry.request.method,
      status: entry.response.status,
      statusText: entry.response.statusText,
      timestamp: new Date(entry.startedDateTime).getTime(),
      duration: Math.round(entry.time),
      size: entry.response.content.size,
      mimeType: entry.response.content.mimeType,
      requestHeaders: entry.request.headers,
      responseHeaders: entry.response.headers,
      requestBody,
      responseBody: entry.response.content.text || null,
      graphql: detectGraphQL(entry.request.url, requestBody),
      isReplay: false,
      originalRequestId: null,
    };
  });
}
