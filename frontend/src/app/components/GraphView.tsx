import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import ForceGraph3D from 'react-force-graph-3d';
import * as THREE from 'three';
import { ZoomIn, ZoomOut, Maximize, Filter, X, RotateCcw } from 'lucide-react';
import { fetchGraphData, type GraphNode } from '../api/graph';

// ── Simplified animated graph skeleton while loading ─────────────────
const SKEL_NODES = [
  { x: 50, y: 35, r: 5, dx: 3, dy: 2 },
  { x: 25, y: 65, r: 3.5, dx: -4, dy: 3 },
  { x: 75, y: 65, r: 3.5, dx: 4, dy: -3 },
  { x: 20, y: 30, r: 3, dx: -3, dy: -4 },
  { x: 80, y: 30, r: 3, dx: 3, dy: 4 },
];
const SKEL_LINKS: [number, number][] = [
  [0, 1], [0, 2], [0, 3], [0, 4], [1, 2],
];

function GraphSkeleton() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 select-none">
      <svg viewBox="0 0 100 100" className="w-48 h-48">
        {/* Animated links that follow the nodes */}
        {SKEL_LINKS.map(([a, b], i) => {
          const na = SKEL_NODES[a], nb = SKEL_NODES[b];
          return (
            <line key={`l${i}`}
              stroke="#c4b5fd" strokeWidth="0.6" opacity="0.5"
            >
              <animate attributeName="x1" values={`${na.x};${na.x + na.dx};${na.x}`} dur={`${3 + a * 0.5}s`} repeatCount="indefinite" />
              <animate attributeName="y1" values={`${na.y};${na.y + na.dy};${na.y}`} dur={`${3 + a * 0.5}s`} repeatCount="indefinite" />
              <animate attributeName="x2" values={`${nb.x};${nb.x + nb.dx};${nb.x}`} dur={`${3 + b * 0.5}s`} repeatCount="indefinite" />
              <animate attributeName="y2" values={`${nb.y};${nb.y + nb.dy};${nb.y}`} dur={`${3 + b * 0.5}s`} repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.2;0.5;0.2" dur={`${2 + i * 0.3}s`} repeatCount="indefinite" />
            </line>
          );
        })}
        {/* Animated nodes that float around */}
        {SKEL_NODES.map((n, i) => (
          <circle key={`n${i}`} r={n.r} fill={PALETTE[i % PALETTE.length]} opacity="0.6">
            <animate attributeName="cx" values={`${n.x};${n.x + n.dx};${n.x}`} dur={`${3 + i * 0.5}s`} repeatCount="indefinite" />
            <animate attributeName="cy" values={`${n.y};${n.y + n.dy};${n.y}`} dur={`${3 + i * 0.5}s`} repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.4;0.9;0.4" dur={`${1.8 + i * 0.2}s`} repeatCount="indefinite" />
          </circle>
        ))}
      </svg>
      <p className="text-sm text-foreground/50 animate-pulse">Cargando grafo…</p>
    </div>
  );
}

// ── colour palettes ──────────────────────────────────────────────────
const TOPIC_PALETTE: Record<string, string> = {};
const PALETTE = [
  '#9b87f5', '#f472b6', '#fb923c', '#fbbf24', '#4ade80',
  '#38bdf8', '#a78bfa', '#f87171', '#34d399', '#818cf8',
  '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6', '#10b981',
];
let _palIdx = 0;
function colorForTopic(topic: string) {
  if (!TOPIC_PALETTE[topic]) {
    TOPIC_PALETTE[topic] = PALETTE[_palIdx % PALETTE.length];
    _palIdx++;
  }
  return TOPIC_PALETTE[topic];
}

const REL_COLORS: Record<string, string> = {
  SEMANTIC_SIMILARITY: '#9b87f5',
  SIMILAR_TOPIC: '#f472b6',
  RELATED_SUBTOPIC: '#fb923c',
  SAME_SOURCE: '#4ade80',
  TEMPORAL_SEQUENCE: '#38bdf8',
  REFERENCES: '#fbbf24',
};
function colorForRel(type: string) {
  return REL_COLORS[type] ?? '#94a3b8';
}

const TYPE_SHAPES: Record<string, string> = {
  document: '📄',
  audio: '🎙️',
  web: '🌐',
  youtube: '▶️',
  text: '📝',
};

const TYPE_LABELS: Record<string, string> = {
  document: 'Documento',
  audio: 'Audio',
  web: 'Enlace web',
  youtube: 'YouTube',
  text: 'Texto',
  unknown: 'Otro',
};
function typeLabel(t: string) { return TYPE_LABELS[t] ?? t; }

// ── types for the force graph ────────────────────────────────────────
interface FGNode extends GraphNode {
  x?: number;
  y?: number;
  z?: number;
  __bckgColor?: string;
  __isCluster?: boolean;
  __memberCount?: number;
  __memberIds?: string[];
}
interface FGLink {
  source: string | FGNode;
  target: string | FGNode;
  type: string;
  score?: number;
}

type DetailLevel = 'cluster' | 'detail';
const CLUSTER_THRESHOLD = 700;  // zoom out beyond → cluster
const DETAIL_THRESHOLD  = 300;  // zoom in below  → expand

// ── cache for THREE sprite textures ──────────────────────────────────
const spriteCache = new Map<string, THREE.Texture>();
function getTextTexture(text: string, color: string, size = 128): THREE.Texture {
  const key = `${text}_${color}_${size}`;
  if (spriteCache.has(key)) return spriteCache.get(key)!;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // circle
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 2, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // emoji
  ctx.font = `${size * 0.45}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, size / 2, size / 2 + 2);

  const texture = new THREE.CanvasTexture(canvas);
  spriteCache.set(key, texture);
  return texture;
}

// Cluster node texture (big circle with number)
const clusterCache = new Map<string, THREE.Texture>();
function getClusterTexture(count: number, color: string, size = 256): THREE.Texture {
  const key = `cluster_${count}_${color}_${size}`;
  if (clusterCache.has(key)) return clusterCache.get(key)!;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // outer glow
  const grad = ctx.createRadialGradient(size/2, size/2, size*0.25, size/2, size/2, size/2);
  grad.addColorStop(0, color);
  grad.addColorStop(0.7, color + 'cc');
  grad.addColorStop(1, color + '00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // inner circle
  ctx.beginPath();
  ctx.arc(size/2, size/2, size*0.35, 0, 2*Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // count number
  ctx.font = `bold ${size*0.3}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(String(count), size/2, size/2);

  const texture = new THREE.CanvasTexture(canvas);
  clusterCache.set(key, texture);
  return texture;
}

export function GraphView() {
  const fgRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [nodes, setNodes] = useState<FGNode[]>([]);
  const [links, setLinks] = useState<FGLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState({ w: 800, h: 600 });

  // filters
  const [showFilters, setShowFilters] = useState(false);
  const [activeTopics, setActiveTopics] = useState<Set<string>>(new Set());
  const [activeTypes, setActiveTypes] = useState<Set<string>>(new Set());
  const [selectedNode, setSelectedNode] = useState<FGNode | null>(null);

  // semantic zoom level-of-detail
  const [detailLevel, setDetailLevel] = useState<DetailLevel>('detail');
  const detailRef = useRef<DetailLevel>('detail');

  // ── load data ──────────────────────────────────────────────────────
  useEffect(() => {
    const minDelay = new Promise((r) => setTimeout(r, 1200));
    Promise.all([fetchGraphData(200), minDelay])
      .then(([data]) => {
        const fgNodes: FGNode[] = (data.nodes ?? [])
          .filter((n: any) => n?.id)
          .map((n: any) => {
            const rawType = (n.type || 'unknown').replace(/^InputType\./i, '').toLowerCase();
            return {
              id: n.id,
              title: n.title || 'Sin título',
              type: rawType,
              topic: n.topic || 'General',
              subtopics: Array.isArray(n.subtopics) ? n.subtopics : [],
              __bckgColor: colorForTopic(n.topic || 'General'),
            };
          });
        const nodeIds = new Set(fgNodes.map((n) => n.id));
        const fgLinks: FGLink[] = (data.relationships ?? [])
          .filter((r: any) => r?.source && r?.target && nodeIds.has(r.source) && nodeIds.has(r.target))
          .map((r: any) => ({
            source: r.source,
            target: r.target,
            type: r.type || 'RELATED',
            score: r.score,
          }));
        setNodes(fgNodes);
        setLinks(fgLinks);
        setActiveTopics(new Set(fgNodes.map((n) => n.topic)));
        setActiveTypes(new Set(fgNodes.map((n) => n.type)));
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  // ── resize observer ────────────────────────────────────────────────
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setDimensions({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ── filtered data ──────────────────────────────────────────────────
  const filteredNodes = useMemo(
    () => nodes.filter((n) => activeTopics.has(n.topic) && activeTypes.has(n.type)),
    [nodes, activeTopics, activeTypes],
  );
  const filteredNodeIds = useMemo(
    () => new Set(filteredNodes.map((n) => n.id)),
    [filteredNodes],
  );
  const filteredLinks = useMemo(
    () =>
      links.filter((l) => {
        const srcId = typeof l.source === 'string' ? l.source : l.source.id;
        const tgtId = typeof l.target === 'string' ? l.target : l.target.id;
        return filteredNodeIds.has(srcId) && filteredNodeIds.has(tgtId);
      }),
    [links, filteredNodeIds],
  );
  // ── clustered data for LOD  ─────────────────────────────────────────
  const clusteredGraphData = useMemo(() => {
    // group by topic
    const groups: Record<string, FGNode[]> = {};
    for (const n of filteredNodes) (groups[n.topic] ??= []).push(n);

    const clusterNodes: FGNode[] = Object.entries(groups).map(([topic, members]) => ({
      id: `__cluster_${topic}`,
      title: topic,
      type: 'cluster',
      topic,
      subtopics: [...new Set(members.flatMap(m => m.subtopics))].slice(0, 5),
      __bckgColor: colorForTopic(topic),
      __isCluster: true,
      __memberCount: members.length,
      __memberIds: members.map(m => m.id),
    }));

    // aggregate inter-topic links
    const topicOf: Record<string, string> = {};
    for (const n of filteredNodes) topicOf[n.id] = n.topic;
    const seen = new Map<string, FGLink>();
    for (const l of filteredLinks) {
      const sId = typeof l.source === 'string' ? l.source : l.source.id;
      const tId = typeof l.target === 'string' ? l.target : l.target.id;
      const sT = topicOf[sId], tT = topicOf[tId];
      if (!sT || !tT || sT === tT) continue;
      const key = [sT, tT].sort().join('||');
      if (!seen.has(key)) {
        seen.set(key, { source: `__cluster_${sT}`, target: `__cluster_${tT}`, type: 'TOPIC_LINK', score: 0.5 });
      }
    }
    return { nodes: clusterNodes, links: [...seen.values()] };
  }, [filteredNodes, filteredLinks]);

  const graphData = useMemo(
    () => detailLevel === 'cluster' ? clusteredGraphData : { nodes: filteredNodes, links: filteredLinks },
    [detailLevel, clusteredGraphData, filteredNodes, filteredLinks],
  );

  // ── unique values for filter panel ─────────────────────────────────
  const allTopics = useMemo(() => [...new Set(nodes.map((n) => n.topic))].sort(), [nodes]);
  const allTypes = useMemo(() => [...new Set(nodes.map((n) => n.type))].sort(), [nodes]);

  // ── monitor camera distance for LOD ────────────────────────────────
  useEffect(() => {
    if (loading) return;
    let rafId: number;
    let lastSwitch = 0;
    const COOLDOWN = 1500; // ms between LOD switches to prevent loops
    const check = () => {
      const fg = fgRef.current;
      if (fg) {
        const dist = fg.camera().position.length();
        const now = performance.now();
        if (now - lastSwitch > COOLDOWN) {
          const prev = detailRef.current;
          const next: DetailLevel =
            prev === 'detail'  ? (dist > CLUSTER_THRESHOLD ? 'cluster' : 'detail') :
            /* cluster */         (dist < DETAIL_THRESHOLD  ? 'detail'  : 'cluster');
          if (next !== prev) {
            detailRef.current = next;
            lastSwitch = now;
            setDetailLevel(next);
          }
        }
      }
      rafId = requestAnimationFrame(check);
    };
    rafId = requestAnimationFrame(check);
    return () => cancelAnimationFrame(rafId);
  }, [loading]);

  // ── camera helpers ─────────────────────────────────────────────────
  const zoomIn = useCallback(() => {
    const fg = fgRef.current;
    if (!fg) return;
    const cam = fg.camera();
    cam.position.multiplyScalar(0.7);
  }, []);
  const zoomOut = useCallback(() => {
    const fg = fgRef.current;
    if (!fg) return;
    const cam = fg.camera();
    cam.position.multiplyScalar(1.4);
  }, []);
  const zoomFit = useCallback(() => {
    fgRef.current?.zoomToFit(400, 60);
  }, []);
  const resetRotation = useCallback(() => {
    const fg = fgRef.current;
    if (!fg) return;
    fg.cameraPosition({ x: 0, y: 0, z: 300 }, { x: 0, y: 0, z: 0 }, 600);
  }, []);

  // ── 3D node object ────────────────────────────────────────────────
  const nodeThreeObject = useCallback((node: any) => {
    const n = node as FGNode;
    const col = n.__bckgColor ?? '#9b87f5';

    if (n.__isCluster) {
      const count = n.__memberCount ?? 0;
      const r = 14 + Math.min(count * 0.8, 14);
      const texture = getClusterTexture(count, col, 256);
      const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
      const sprite = new THREE.Sprite(material) as any;
      sprite.scale.set(r, r, 1);
      return sprite;
    }

    const emoji = TYPE_SHAPES[n.type] ?? '📄';
    const r = 5 + Math.min((n.subtopics?.length ?? 0) * 1, 4);
    const texture = getTextTexture(emoji, col, 128);
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
    const sprite = new THREE.Sprite(material) as any;
    sprite.scale.set(r, r, 1);
    return sprite;
  }, []);

  // ── link color ─────────────────────────────────────────────────────
  const linkColor = useCallback((link: any) => {
    return colorForRel(link.type);
  }, []);

  // ── toggle helpers ─────────────────────────────────────────────────
  const toggleTopic = (t: string) => {
    setActiveTopics((prev) => {
      const next = new Set(prev);
      next.has(t) ? next.delete(t) : next.add(t);
      return next;
    });
  };
  const toggleType = (t: string) => {
    setActiveTypes((prev) => {
      const next = new Set(prev);
      next.has(t) ? next.delete(t) : next.add(t);
      return next;
    });
  };

  // ── handle node click: focus camera / expand cluster ───────────────
  const handleNodeClick = useCallback((node: any) => {
    const n = node as FGNode;
    const fg = fgRef.current;

    // Clicking a cluster → zoom into it to trigger detail level
    if (n.__isCluster && fg && n.x !== undefined) {
      const dist = 60;
      fg.cameraPosition(
        { x: n.x! + dist, y: n.y! + dist / 2, z: n.z! + dist },
        { x: n.x, y: n.y, z: n.z },
        800,
      );
      setSelectedNode(null);
      return;
    }

    setSelectedNode((prev) => (prev?.id === n.id ? null : n));
    if (fg && n.x !== undefined) {
      const dist = 80;
      fg.cameraPosition(
        { x: n.x! + dist, y: n.y! + dist, z: n.z! + dist },
        { x: n.x, y: n.y, z: n.z },
        600,
      );
    }
  }, []);

  // ── render ─────────────────────────────────────────────────────────
  if (loading) return <GraphSkeleton />;

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center text-red-500">
        Error: {error}
      </div>
    );
  }

  if (nodes.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-foreground/50">
        No hay datos en el grafo. Ingesta documentos primero.
      </div>
    );
  }

  return (
    <div className="relative flex-1 w-full h-full" ref={containerRef}>
      {/* ── 3D Graph ──────────────────────────────────────────────── */}
      <ForceGraph3D
        ref={fgRef}
        graphData={graphData}
        width={dimensions.w}
        height={dimensions.h}
        nodeThreeObject={nodeThreeObject as any}
        nodeLabel={(node: any) => {
          const n = node as FGNode;
          if (n.__isCluster) {
            return `<div style="background:rgba(0,0,0,.85);color:#fff;padding:8px 12px;border-radius:10px;font-size:13px;max-width:240px;text-align:center">
              <b>${n.topic}</b><br/>
              <span style="opacity:.7">${n.__memberCount} documentos</span><br/>
              <span style="opacity:.5;font-size:10px">Clic para expandir</span>
            </div>`;
          }
          return `<div style="background:rgba(0,0,0,.8);color:#fff;padding:6px 10px;border-radius:8px;font-size:12px;max-width:220px">
            <b>${n.title}</b><br/>
            <span style="opacity:.7">${n.topic} · ${typeLabel(n.type)}</span>
          </div>`;
        }}
        linkColor={linkColor}
        linkWidth={(link: any) => (link.score ? 0.3 + link.score * 1.5 : 0.5)}
        linkOpacity={0.35}
        onNodeClick={handleNodeClick}
        cooldownTicks={80}
        onEngineStop={() => fgRef.current?.zoomToFit(400, 60)}
        backgroundColor="rgba(245,243,255,0)"
        showNavInfo={false}
      />

      {/* ── LOD indicator ─────────────────────────────────────────── */}
      <div className="absolute top-2 left-2 sm:top-4 sm:left-4 z-10">
        <div className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-full text-[10px] sm:text-xs font-medium shadow transition-all ${
          detailLevel === 'cluster'
            ? 'bg-amber-100 text-amber-700'
            : 'bg-emerald-100 text-emerald-700'
        }`}>
          {detailLevel === 'cluster'
            ? `📦 ${clusteredGraphData.nodes.length} grupos`
            : `🔍 ${filteredNodes.length} nodos`}
        </div>
      </div>

      {/* ── Camera controls ─────────────────────────────────────────── */}
      <div className="absolute bottom-2 right-2 sm:bottom-4 sm:right-4 flex flex-col gap-1">
        <button onClick={zoomIn} className="p-1.5 sm:p-2 bg-white/90 shadow rounded-lg hover:bg-white transition-colors" title="Acercar">
          <ZoomIn className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-700" />
        </button>
        <button onClick={zoomOut} className="p-1.5 sm:p-2 bg-white/90 shadow rounded-lg hover:bg-white transition-colors" title="Alejar">
          <ZoomOut className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-700" />
        </button>
        <button onClick={zoomFit} className="p-1.5 sm:p-2 bg-white/90 shadow rounded-lg hover:bg-white transition-colors" title="Ajustar">
          <Maximize className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-700" />
        </button>
        <button onClick={resetRotation} className="p-1.5 sm:p-2 bg-white/90 shadow rounded-lg hover:bg-white transition-colors" title="Resetear vista">
          <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-700" />
        </button>
      </div>

      {/* ── Filter toggle button ────────────────────────────────────── */}
      <button
        onClick={() => setShowFilters((p) => !p)}
        className="absolute top-2 right-2 sm:top-4 sm:right-4 p-1.5 sm:p-2 bg-white/90 shadow rounded-lg hover:bg-white transition-colors"
        title="Filtros"
      >
        <Filter className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-700" />
      </button>

      {/* ── Filter panel ──────────────────────────────────────────────── */}
      {showFilters && (
        <div className="absolute top-12 right-2 sm:top-14 sm:right-4 w-[calc(100vw-2rem)] sm:w-72 bg-white rounded-2xl shadow-2xl p-4 sm:p-5 max-h-[70vh] overflow-y-auto z-10">
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-semibold text-sm text-gray-700">Filtros</h4>
            <button onClick={() => setShowFilters(false)} className="p-1 hover:bg-gray-100 rounded">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Topics */}
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">Temas</p>
          <div className="space-y-1.5 mb-4">
            {allTopics.map((t) => (
              <label key={t} className="flex items-center gap-2 cursor-pointer group">
                <input type="checkbox" checked={activeTopics.has(t)} onChange={() => toggleTopic(t)}
                  className="accent-[#9b87f5] w-3.5 h-3.5" />
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: colorForTopic(t) }} />
                <span className="text-xs text-gray-700 truncate group-hover:text-black">{t}</span>
              </label>
            ))}
          </div>

          {/* File types */}
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">Tipo de archivo</p>
          <div className="space-y-1.5">
            {allTypes.map((t) => (
              <label key={t} className="flex items-center gap-2 cursor-pointer group">
                <input type="checkbox" checked={activeTypes.has(t)} onChange={() => toggleType(t)}
                  className="accent-[#9b87f5] w-3.5 h-3.5" />
                <span className="text-sm">{TYPE_SHAPES[t] ?? '📄'}</span>
                <span className="text-xs text-gray-700 truncate group-hover:text-black">{typeLabel(t)}</span>
              </label>
            ))}
          </div>

          {/* Quick actions */}
          <div className="flex gap-2 mt-4 pt-3 border-t border-gray-100">
            <button
              onClick={() => { setActiveTopics(new Set(allTopics)); setActiveTypes(new Set(allTypes)); }}
              className="flex-1 text-xs py-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
            >
              Todos
            </button>
            <button
              onClick={() => { setActiveTopics(new Set()); setActiveTypes(new Set()); }}
              className="flex-1 text-xs py-1.5 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
            >
              Ninguno
            </button>
          </div>
        </div>
      )}

      {/* ── Selected node detail card ───────────────────────────────── */}
      {selectedNode && (
        <div className="absolute top-4 left-4 w-72 bg-white rounded-2xl shadow-2xl overflow-hidden z-10">
          <div className="p-4" style={{ backgroundColor: selectedNode.__bckgColor ?? '#9b87f5' }}>
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <p className="text-white font-semibold text-sm truncate">{selectedNode.title}</p>
                <p className="text-white/70 text-xs mt-0.5">{typeLabel(selectedNode.type)}</p>
              </div>
              <button onClick={() => setSelectedNode(null)}
                className="p-1 bg-white/20 rounded hover:bg-white/30 shrink-0 ml-2">
                <X className="w-3.5 h-3.5 text-white" />
              </button>
            </div>
          </div>
          <div className="p-4 space-y-2">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-gray-400 font-medium">Tema</p>
              <p className="text-sm text-gray-700">{selectedNode.topic}</p>
            </div>
            {selectedNode.subtopics.length > 0 && (
              <div>
                <p className="text-[10px] uppercase tracking-wider text-gray-400 font-medium">Subtemas</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {selectedNode.subtopics.map((s) => (
                    <span key={s} className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{s}</span>
                  ))}
                </div>
              </div>
            )}
            <div>
              <p className="text-[10px] uppercase tracking-wider text-gray-400 font-medium">Conexiones</p>
              <p className="text-sm text-gray-700">
                {links.filter((l) => {
                  const sid = typeof l.source === 'string' ? l.source : l.source.id;
                  const tid = typeof l.target === 'string' ? l.target : l.target.id;
                  return sid === selectedNode.id || tid === selectedNode.id;
                }).length}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Legend ───────────────────────────────────────────────────── */}
      <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur rounded-xl shadow px-3 py-2 max-w-xs">
        <p className="text-[10px] uppercase tracking-wider text-gray-400 font-medium mb-1">Leyenda</p>
        <div className="flex flex-wrap gap-x-3 gap-y-0.5">
          {allTopics.slice(0, 8).map((t) => (
            <div key={t} className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: colorForTopic(t) }} />
              <span className="text-[10px] text-gray-600 truncate max-w-[80px]">{t}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
