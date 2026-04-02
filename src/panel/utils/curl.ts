import type { NetworkRequest } from "../types";

/**
 * Convert a NetworkRequest to a cURL command string.
 * Produces a command that can be pasted directly into a terminal.
 */
export function toCurl(request: NetworkRequest): string {
  const parts: string[] = ["curl"];

  // Method (omit for GET since it's the default)
  if (request.method !== "GET") {
    parts.push(`-X ${request.method}`);
  }

  // URL (quoted to handle special characters)
  parts.push(`'${escapeShell(request.url)}'`);

  // Headers
  for (const header of request.requestHeaders) {
    // Skip pseudo-headers and host (curl sets these automatically)
    const lower = header.name.toLowerCase();
    if (lower.startsWith(":") || lower === "host" || lower === "content-length") {
      continue;
    }
    parts.push(`-H '${escapeShell(`${header.name}: ${header.value}`)}'`);
  }

  // Request body
  if (request.requestBody && request.method !== "GET" && request.method !== "HEAD") {
    // Use --data-raw to send the body exactly as-is (no @ interpretation)
    parts.push(`--data-raw '${escapeShell(request.requestBody)}'`);
  }

  // Compressed response handling
  const acceptEncoding = request.requestHeaders.find(
    (h) => h.name.toLowerCase() === "accept-encoding"
  );
  if (acceptEncoding) {
    parts.push("--compressed");
  }

  return parts.join(" \\\n  ");
}

function escapeShell(str: string): string {
  // Escape single quotes for shell: replace ' with '\''
  return str.replace(/'/g, "'\\''");
}
