// SPDX-License-Identifier: MIT
// Graph API – fetch Neo4j visualization data

import { API_BASE, authHeaders } from "./client";

export interface GraphNode {
  id: string;
  title: string;
  type: string;   // doc_type: document, audio, web, youtube, text …
  topic: string;   // main_topic / category
  subtopics: string[];
}

export interface GraphLink {
  source: string;
  target: string;
  type: string;    // SEMANTIC_SIMILARITY, SIMILAR_TOPIC, SAME_SOURCE, etc.
  score?: number;
}

export interface GraphData {
  nodes: GraphNode[];
  relationships: GraphLink[];
}

export async function fetchGraphData(limit = 200): Promise<GraphData> {
  const res = await fetch(`${API_BASE}/graph/visualize?limit=${limit}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error(`Error ${res.status}`);
  return res.json();
}
