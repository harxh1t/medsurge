export interface DemoSessionStatus {
  viewerId: string;
  created: boolean;
}

const DEFAULT_DEMO_PERSONA = "analyst";
let sessionInitPromise: Promise<DemoSessionStatus> | null = null;

export async function switchPersonaSession(
  viewerId: string,
  accessCode?: string
): Promise<void> {
  const res = await fetch("/api/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(accessCode ? { viewerId, accessCode } : { viewerId }),
  });
  if (!res.ok) {
    throw new Error(`Failed to switch persona (${res.status})`);
  }
}

export async function ensureDemoSession(): Promise<DemoSessionStatus> {
  if (typeof window === "undefined") {
    return { viewerId: "anonymous", created: false };
  }
  if (!sessionInitPromise) {
    sessionInitPromise = fetch("/api/session", { method: "GET" })
      .then(async (r) => {
        if (r.ok) {
          const data = (await r.json()) as { signed?: boolean; viewerId?: string };
          if (data.signed && data.viewerId) {
            return { viewerId: data.viewerId, created: false };
          }
        }
        await switchPersonaSession(DEFAULT_DEMO_PERSONA);
        return { viewerId: DEFAULT_DEMO_PERSONA, created: true };
      })
      .catch(() => {
        sessionInitPromise = null;
        return { viewerId: "anonymous", created: false };
      });
  }
  return sessionInitPromise;
}
