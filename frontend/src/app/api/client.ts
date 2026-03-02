// SPDX-License-Identifier: MIT
// Shared API helpers

export const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

/**
 * Build auth headers from the JWT token stored in localStorage.
 * Merges with any extra headers provided (e.g. Content-Type).
 */
export function authHeaders(
  extra: Record<string, string> = {},
): Record<string, string> {
  const token = localStorage.getItem("breiin_token");
  const headers: Record<string, string> = { ...extra };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}
