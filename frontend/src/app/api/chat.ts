// SPDX-License-Identifier: MIT
// Copyright (c) 2026 bREIIn Contributors

const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

// ── Types ────────────────────────────────────────────────────────────────

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export interface ChatSessionSummary {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface ChatSessionFull extends ChatSessionSummary {
  messages: ChatMessage[];
}

// ── API calls ────────────────────────────────────────────────────────────

/** List all sessions (without messages), newest first. */
export async function listSessions(): Promise<ChatSessionSummary[]> {
  const res = await fetch(`${API_BASE}/chat/sessions`);
  if (!res.ok) throw new Error(`Error ${res.status}`);
  return res.json();
}

/** Create a new empty session. Returns the id + title. */
export async function createSession(
  title = "Nueva conversación"
): Promise<{ id: string; title: string; created_at: string }> {
  const res = await fetch(`${API_BASE}/chat/sessions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  });
  if (!res.ok) throw new Error(`Error ${res.status}`);
  return res.json();
}

/** Get a full session with all messages. */
export async function getSession(sessionId: string): Promise<ChatSessionFull> {
  const res = await fetch(`${API_BASE}/chat/sessions/${sessionId}`);
  if (!res.ok) throw new Error(`Error ${res.status}`);
  return res.json();
}

/** Append a message to a session. */
export async function addMessage(
  sessionId: string,
  role: "user" | "assistant",
  content: string
): Promise<ChatMessage> {
  const res = await fetch(`${API_BASE}/chat/sessions/${sessionId}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role, content }),
  });
  if (!res.ok) throw new Error(`Error ${res.status}`);
  return res.json();
}

/** Delete a session. */
export async function deleteSession(sessionId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/chat/sessions/${sessionId}`, {
    method: "DELETE",
  });
  if (!res.ok && res.status !== 204) throw new Error(`Error ${res.status}`);
}
