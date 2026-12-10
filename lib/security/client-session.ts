let sessionInitPromise: Promise<void> | null = null;

export async function switchPersonaSession(viewerId: string): Promise<void> {
  const res = await fetch("/api/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ viewerId }),
  });
  if (!res.ok) {
    throw new Error(`Failed to switch persona (${res.status})`);
  }
}

export async function ensureDemoSession(): Promise<void> {
  if (typeof window === "undefined") return;
  if (!sessionInitPromise) {
    sessionInitPromise = fetch("/api/session", { method: "GET" })
      .then(async (r) => {
        if (r.ok) {
          const data = (await r.json()) as { signed?: boolean };
          if (data.signed) return;
        }
        await switchPersonaSession("analyst");
      })
      .catch(() => {
        sessionInitPromise = null;
      });
  }
  await sessionInitPromise;
}
