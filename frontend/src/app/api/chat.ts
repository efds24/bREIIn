// SPDX-License-Identifier: MIT
// Copyright (c) 2026 bREIIn Contributors

const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const API_KEY = import.meta.env.VITE_API_KEY ?? "";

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
    headers: { "Content-Type": "application/json", "X-API-Key": API_KEY },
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
    headers: { "Content-Type": "application/json", "X-API-Key": API_KEY },
    body: JSON.stringify({ role, content }),
  });
  if (!res.ok) throw new Error(`Error ${res.status}`);
  return res.json();
}

/** Delete a session. */
export async function deleteSession(sessionId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/chat/sessions/${sessionId}`, {
    method: "DELETE",
    headers: { "X-API-Key": API_KEY },
  });
  if (!res.ok && res.status !== 204) throw new Error(`Error ${res.status}`);
}

/** RAG-powered ask: sends question, gets back both user & assistant messages. */
export async function askQuestion(
  sessionId: string,
  question: string
): Promise<{ user_message: ChatMessage; assistant_message: ChatMessage }> {
  const res = await fetch(`${API_BASE}/chat/sessions/${sessionId}/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-API-Key": API_KEY },
    body: JSON.stringify({ question }),
  });
  if (!res.ok) throw new Error(`Error ${res.status}`);
  return res.json();
}

/** RAG-powered ask scoped to a single document via /search/{docId}. */
export async function askQuestionAboutDocument(
  sessionId: string,
  docId: string,
  question: string
): Promise<{ user_message: ChatMessage; assistant_message: ChatMessage }> {
  const params = new URLSearchParams({ q: question });
  const res = await fetch(
    `${API_BASE}/search/${docId}?${params}`,
    {
      headers: { "X-API-Key": API_KEY },
    }
  );
  if (!res.ok) throw new Error(`Error ${res.status}`);
  return res.json();
}


export async function getDailyDigest(sessionId: string): Promise<{ user_message: ChatMessage; assistant_message: ChatMessage }> {
  console.log("lfkjsdklfs")
  const res = await fetch(
    `${API_BASE}/chat/sessions/${sessionId}/daily_digest`,
    {
      headers: { "X-API-Key": API_KEY },
    }
  );
  if (!res.ok) throw new Error(`Error ${res.status}`);
  return res.json();
}
