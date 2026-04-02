export async function copyToClipboard(data: unknown): Promise<boolean> {
  try {
    const text =
      typeof data === "string" ? data : JSON.stringify(data, null, 2);
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for contexts where clipboard API is unavailable
    try {
      const textarea = document.createElement("textarea");
      textarea.value =
        typeof data === "string" ? data : JSON.stringify(data, null, 2);
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      return true;
    } catch {
      return false;
    }
  }
}
