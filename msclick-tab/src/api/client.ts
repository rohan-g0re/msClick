const BASE_URL: string =
  (import.meta.env.VITE_API_BASE_URL as string) || "http://localhost:8000";

export interface Commitment {
  id: string;
  what: string;
  recipient: string;
  conversation_id: string;
  source_message_id: string;
  source_subject: string;
  source_snippet: string;
  sent_at: string | null;
  due_date: string | null;
  stakes: "high" | "normal";
  tier: "P0" | "P1" | "P2" | "P3";
  status: "open" | "done";
  draft: string | null;
}

export interface CommitmentsResponse {
  commitments: Commitment[];
  last_refresh: number | null;
  openai_ready: boolean;
}

async function request<T>(
  path: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`${res.status} ${res.statusText}: ${text}`);
  }
  return res.json() as Promise<T>;
}

export async function getCommitments(
  token: string,
  refresh = false
): Promise<CommitmentsResponse> {
  return request<CommitmentsResponse>(
    `/api/commitments${refresh ? "?refresh=true" : ""}`,
    token
  );
}

export async function setTier(
  token: string,
  id: string,
  tier: string
): Promise<Commitment> {
  return request<Commitment>(`/api/commitments/${id}/tier`, token, {
    method: "POST",
    body: JSON.stringify({ tier }),
  });
}

export async function getDraft(
  token: string,
  id: string
): Promise<{ draft: string }> {
  return request<{ draft: string }>(`/api/commitments/${id}/draft`, token, {
    method: "POST",
  });
}

export async function sendCommitment(
  token: string,
  id: string,
  draft?: string
): Promise<{ status: "done" }> {
  return request<{ status: "done" }>(`/api/commitments/${id}/send`, token, {
    method: "POST",
    body: JSON.stringify({ draft }),
  });
}

export async function createCalendarEvent(
  token: string,
  id: string
): Promise<{ created: boolean; web_link: string | null }> {
  return request<{ created: boolean; web_link: string | null }>(
    `/api/commitments/${id}/calendar`,
    token,
    { method: "POST" }
  );
}

export async function runNudge(
  token: string
): Promise<{ sent: boolean; count: number }> {
  return request<{ sent: boolean; count: number }>(`/api/run-nudge`, token, {
    method: "POST",
  });
}
