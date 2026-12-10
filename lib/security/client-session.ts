export async function switchPersonaSession(viewerId: string): Promise<void> {
  if (typeof document !== "undefined") {
    document.cookie = `medsurge_viewer=${encodeURIComponent(viewerId)}; path=/; max-age=86400; SameSite=Lax`;
  }
  await fetch("/api/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ viewerId }),
  }).catch(() => null);
}
