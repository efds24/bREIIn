// SPDX-License-Identifier: MIT
// Copyright (c) 2026 bREIIn Contributors

const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

export interface IngestResponse {
  type: string;
  content: string;
  metadata: Record<string, unknown>;
  entry_id: string;
}

export interface EntryResponse {
  id: string;
  type: string;
  content: string;
  metadata: Record<string, unknown>;
  file_url?: string | null;
  source_url?: string | null;
  created_at?: string;
}

/**
 * Call POST /ingest with a file, url, or plain text.
 */
export async function ingest(params: {
  file?: File;
  url?: string;
  text?: string;
}): Promise<IngestResponse> {
  const form = new FormData();

  if (params.file) form.append("file", params.file);
  if (params.url) form.append("url", params.url);
  if (params.text) form.append("text", params.text);

  const res = await fetch(`${API_BASE}/ingest`, {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.detail ?? `Error ${res.status}`);
  }

  return res.json();
}

/**
 * Fetch all ingested entries from MongoDB.
 */
export async function fetchEntries(): Promise<EntryResponse[]> {
  const res = await fetch(`${API_BASE}/entries`);
  if (!res.ok) {
    throw new Error(`Error ${res.status}`);
  }
  return res.json();
}

/**
 * Delete an entry by ID.
 */
export async function deleteEntry(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/entries/${id}`, { method: "DELETE" });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.detail ?? `Error ${res.status}`);
  }
}
