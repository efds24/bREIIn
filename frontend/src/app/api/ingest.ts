// SPDX-License-Identifier: MIT
// Copyright (c) 2026 bREIIn Contributors

import { API_BASE, authHeaders } from "./client";

export interface IngestResponse {
  type: string;
  content: string;
  metadata: Record<string, unknown>;
  entry_id: string;
  main_category: string;
  subcategories: string[];
}

export interface EntryResponse {
  id: string;
  type: string;
  content: string;
  metadata: Record<string, unknown>;
  main_category: string;
  subcategories: string[];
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
    headers: authHeaders(),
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
  const res = await fetch(`${API_BASE}/entries`, { headers: authHeaders() });
  if (!res.ok) {
    throw new Error(`Error ${res.status}`);
  }
  return res.json();
}

export interface SearchHit {
  entry_id: string;
  score: number;
}

/**
 * Semantic search: return entry IDs ranked by similarity.
 */
export async function searchEntries(query: string, limit = 20): Promise<SearchHit[]> {
  const params = new URLSearchParams({ q: query, limit: String(limit) });
  const res = await fetch(`${API_BASE}/entries/search?${params}`, {
    headers: authHeaders(),
  });
  if (!res.ok) {
    throw new Error(`Error ${res.status}`);
  }
  return res.json();
}

/**
 * Delete an entry by ID.
 */
export async function deleteEntry(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/entries/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.detail ?? `Error ${res.status}`);
  }
}
