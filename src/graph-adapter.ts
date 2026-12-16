import type { View } from 'obsidian';

export interface Point { x: number; y: number }

export interface GraphNode extends Point {
  id: string;
  rendered: boolean;
  getSize?: () => number;
}

export interface GraphEdge {
  source: GraphNode;
  target: GraphNode;
  rendered: boolean;
  px?: { visible: boolean };
}

export interface NativeGraph {
  interactiveEl: HTMLCanvasElement;
  nodes: GraphNode[];
  links: GraphEdge[];
  scale: number;
  nodeScale: number;
  panX: number;
  panY: number;
}

export function getNativeGraph(view: View): NativeGraph | null {
  const renderer = (view as View & { renderer?: NativeGraph }).renderer;
  if (!renderer || renderer.interactiveEl?.tagName !== 'CANVAS'
    || !Array.isArray(renderer.nodes) || !Array.isArray(renderer.links)
    || ![renderer.scale, renderer.nodeScale, renderer.panX, renderer.panY].every(Number.isFinite)
    || renderer.scale <= 0) return null;
  return renderer;
}

export function screenPoint(node: Point, graph: NativeGraph, pixelRatio: number): Point {
  return { x: (node.x * graph.scale + graph.panX) / pixelRatio,
    y: (node.y * graph.scale + graph.panY) / pixelRatio };
}

export function segmentDistance(point: Point, start: Point, end: Point): number {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const lengthSquared = deltaX * deltaX + deltaY * deltaY;
  if (!lengthSquared) return Math.hypot(point.x - start.x, point.y - start.y);
  const progress = Math.max(0, Math.min(1,
    ((point.x - start.x) * deltaX + (point.y - start.y) * deltaY) / lengthSquared));
  return Math.hypot(point.x - start.x - progress * deltaX, point.y - start.y - progress * deltaY);
}

export function nodeHitRadius(node: GraphNode, graph: NativeGraph, pixelRatio: number): number {
  const size = node.getSize?.() ?? 8;
  return Math.max(10, size * graph.scale * graph.nodeScale / pixelRatio + 5);
}

export function pickNode(graph: NativeGraph, point: Point, pixelRatio: number): GraphNode | null {
  for (const node of graph.nodes) {
    if (!node.rendered || typeof node.id !== 'string'
      || !Number.isFinite(node.x) || !Number.isFinite(node.y)) continue;
    const screen = screenPoint(node, graph, pixelRatio);
    if (Math.hypot(point.x - screen.x, point.y - screen.y)
      <= nodeHitRadius(node, graph, pixelRatio)) return node;
  }
  return null;
}

export function pickEdge(graph: NativeGraph, point: Point, pixelRatio: number,
  isMarkdown: (path: string) => boolean): GraphEdge | null {
  const validNode = (node: GraphNode): boolean => Boolean(node && node.rendered
    && typeof node.id === 'string' && Number.isFinite(node.x) && Number.isFinite(node.y));
  for (const node of graph.nodes) {
    if (!validNode(node)) continue;
    const screen = screenPoint(node, graph, pixelRatio);
    if (Math.hypot(point.x - screen.x, point.y - screen.y)
      <= nodeHitRadius(node, graph, pixelRatio)) return null;
  }
  let closest: GraphEdge | null = null;
  let distance = 8;
  for (const edge of graph.links) {
    if (!edge?.rendered || edge.px?.visible === false || !validNode(edge.source)
      || !validNode(edge.target) || edge.source.id === edge.target.id
      || !isMarkdown(edge.source.id) || !isMarkdown(edge.target.id)) continue;
    const candidate = segmentDistance(point, screenPoint(edge.source, graph, pixelRatio),
      screenPoint(edge.target, graph, pixelRatio));
    if (candidate <= distance) {
      distance = candidate;
      closest = edge;
    }
  }
  return closest;
}
