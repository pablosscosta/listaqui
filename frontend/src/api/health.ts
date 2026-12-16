export type ServerStatus = "checking" | "online" | "offline";

export async function fetchServerStatus(signal?: AbortSignal): Promise<ServerStatus> {
  try {
    const response = await fetch("/api/health/", { signal });
    return response.ok ? "online" : "offline";
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    return "offline";
  }
}
