import { Component, Menu, Notice, View } from 'obsidian';
import { t } from './i18n';
import {
  getNativeGraph,
  pickNode,
  screenPoint,
  type GraphNode,
  type NativeGraph,
  type Point,
} from './graph-adapter';

const LONG_PRESS_MS = 550;
const MOVE_TOLERANCE = 6;

export class LinkGesture extends Component {
  private overlay: SVGSVGElement;
  private marker: SVGCircleElement;
  private line: SVGLineElement;
  private longPressTimer: number | undefined;
  private pressStart: Point | null = null;
  private pressClient: Point | null = null;
  private pressedNode: GraphNode | null = null;
  private suppressClickUntil = 0;
  private source: GraphNode | null = null;
  private pointer: Point | null = null;
  private frame = 0;
  private pendingPointerId: number | null = null;

  constructor(
    private view: View,
    private host: HTMLElement,
    private isMarkdown: (path: string) => boolean,
    private writeLink: (sourcePath: string, targetPath: string) => Promise<void>,
  ) {
    super();
    const document = host.ownerDocument;
    this.overlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.overlay.classList.add('nodebridge-link-overlay');
    this.overlay.setAttribute('aria-hidden', 'true');
    this.line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    this.marker = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    this.marker.setAttribute('r', '7');
    this.overlay.appendChild(this.line);
    this.overlay.appendChild(this.marker);
    this.host.appendChild(this.overlay);

    this.registerDomEvent(this.host, 'pointerdown', event => this.onPointerDown(event), true);
    this.registerDomEvent(this.host, 'pointermove', event => this.onPointerMove(event), true);
    this.registerDomEvent(this.host, 'pointerup', event => this.onPointerUp(event), true);
    this.registerDomEvent(this.host, 'pointercancel', () => this.cancelPress(), true);
    for (const type of ['click', 'dblclick'] as const) {
      this.registerDomEvent(this.host, type, event => {
        if (this.source || performance.now() < this.suppressClickUntil) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      }, true);
    }
    this.registerDomEvent(document, 'keydown', event => {
      if (event.key === 'Escape') this.exitLinking();
    });

    this.register(() => {
      this.cancelPress();
      this.exitLinking();
      this.overlay.remove();
    });
  }

  private get window(): Window {
    return this.host.ownerDocument.defaultView!;
  }

  private isCanvas(event: Event): boolean {
    return event.target === getNativeGraph(this.view)?.interactiveEl;
  }

  private canvasPoint(event: PointerEvent): Point | null {
    const graph = getNativeGraph(this.view);
    if (!graph) return null;
    const rect = graph.interactiveEl.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private onPointerDown(event: PointerEvent): void {
    if (event.button !== 0 || !event.isPrimary || !this.isCanvas(event)) return;
    if (this.source) {
      event.preventDefault();
      event.stopImmediatePropagation();
      void this.confirmAt(event);
      return;
    }
    const point = this.canvasPoint(event);
    const graph = getNativeGraph(this.view);
    if (!point || !graph) return;
    const node = pickNode(graph, point, this.window.devicePixelRatio);
    if (!node || !this.isMarkdown(node.id)) return;
    this.pressedNode = node;
    this.pressStart = point;
    this.pressClient = { x: event.clientX, y: event.clientY };
    this.pendingPointerId = event.pointerId;
    this.longPressTimer = this.window.setTimeout(() => this.openMenu(), LONG_PRESS_MS);
  }

  private onPointerMove(event: PointerEvent): void {
    if (this.longPressTimer && this.pressStart) {
      const point = this.canvasPoint(event);
      if (point && Math.hypot(point.x - this.pressStart.x, point.y - this.pressStart.y) > MOVE_TOLERANCE) {
        this.cancelPress();
      }
    }
    if (this.source) {
      event.preventDefault();
      this.pointer = { x: event.clientX, y: event.clientY };
      this.startFrame();
    }
  }

  private onPointerUp(event: PointerEvent): void {
    if (this.pendingPointerId !== null && event.pointerId !== this.pendingPointerId) return;
    this.cancelPress();
  }

  private cancelPress(): void {
    if (this.longPressTimer !== undefined) {
      this.window.clearTimeout(this.longPressTimer);
      this.longPressTimer = undefined;
    }
    this.pressedNode = null;
    this.pressStart = null;
    this.pressClient = null;
    this.pendingPointerId = null;
  }

  private openMenu(): void {
    const node = this.pressedNode;
    const position = this.pressClient;
    this.longPressTimer = undefined;
    if (!node || !position) return;
    this.suppressClickUntil = performance.now() + 700;
    const menu = new Menu();
    menu.addItem(item => {
      item.setTitle(t('Create outgoing link', '创建出链')).setIcon('link').onClick(() => this.beginLinking(node));
    });
    this.cancelNativeDrag();
    menu.showAtPosition(position);
    this.cancelPress();
  }

  private cancelNativeDrag(): void {
    const renderer = (this.view as unknown as {
      renderer?: { dragNode?: unknown };
    }).renderer;
    if (renderer) renderer.dragNode = null;
  }

  private beginLinking(node: GraphNode): void {
    this.source = node;
    this.pointer = null;
    this.overlay.classList.add('nodebridge-overlay-visible');
    this.startFrame();
  }

  private async confirmAt(event: PointerEvent): Promise<void> {
    const graph = getNativeGraph(this.view);
    const point = this.canvasPoint(event);
    if (!graph || !point || !this.source) return;
    const target = pickNode(graph, point, this.window.devicePixelRatio);
    const source = this.source;
    if (!target || target.id === source.id || !this.isMarkdown(target.id)) {
      this.exitLinking();
      this.suppressClickUntil = performance.now() + 400;
      return;
    }
    this.exitLinking();
    this.suppressClickUntil = performance.now() + 400;
    try {
      await this.writeLink(source.id, target.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      new Notice(message);
    }
  }

  private startFrame(): void {
    if (this.frame) return;
    this.frame = this.window.requestAnimationFrame(() => {
      this.frame = 0;
      this.paint();
      if (this.source) this.startFrame();
    });
  }

  private toHostPosition(node: GraphNode, graph: NativeGraph): Point {
    const ratio = this.window.devicePixelRatio;
    const local = screenPoint(node, graph, ratio);
    const canvasRect = graph.interactiveEl.getBoundingClientRect();
    const hostRect = this.host.getBoundingClientRect();
    return {
      x: local.x + canvasRect.left - hostRect.left,
      y: local.y + canvasRect.top - hostRect.top,
    };
  }

  private paint(): void {
    const graph = getNativeGraph(this.view);
    if (!graph || !this.source) {
      this.exitLinking();
      return;
    }
    const start = this.toHostPosition(this.source, graph);
    this.marker.setAttribute('cx', String(start.x));
    this.marker.setAttribute('cy', String(start.y));
    this.line.setAttribute('x1', String(start.x));
    this.line.setAttribute('y1', String(start.y));
    if (this.pointer) {
      const hostRect = this.host.getBoundingClientRect();
      this.line.setAttribute('x2', String(this.pointer.x - hostRect.left));
      this.line.setAttribute('y2', String(this.pointer.y - hostRect.top));
    }
    if (this.pointer) {
      const rect = graph.interactiveEl.getBoundingClientRect();
      const canvasPointValue: Point = {
        x: this.pointer.x - rect.left,
        y: this.pointer.y - rect.top,
      };
      const target = pickNode(graph, canvasPointValue, this.window.devicePixelRatio);
      const valid = Boolean(target && target.id !== this.source.id && this.isMarkdown(target.id));
      this.host.classList.toggle('nodebridge-link-targeting', valid);
    }
  }

  private exitLinking(): void {
    if (this.frame) this.window.cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.source = null;
    this.pointer = null;
    this.overlay.classList.remove('nodebridge-overlay-visible');
    this.host.classList.remove('nodebridge-link-targeting');
  }
}
