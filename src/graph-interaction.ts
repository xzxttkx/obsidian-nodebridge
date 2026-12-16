import { Component, Menu, View } from 'obsidian';
import { getNativeGraph, GraphEdge, Point, pickEdge, screenPoint } from './graph-adapter';
import { t } from './i18n';

const EDGE_LONG_PRESS_MS = 550;
const EDGE_MOVE_TOLERANCE = 6;

export class GraphInteraction extends Component {
  private host: HTMLElement;
  private toolbar: HTMLElement;
  private button: HTMLButtonElement;
  private hint: HTMLElement;
  private overlay: SVGSVGElement;
  private line: SVGLineElement;
  private enabled = false;
  private pointer: Point | null = null;
  private gesture: { edge: GraphEdge; point: Point; pointerId: number } | null = null;
  private edgePressTimer: number | undefined;
  private edgeLongPressFired = false;
  private suppressUntil = 0;
  private frame = 0;
  private lastPaint = 0;

  constructor(private view: View, toggle: () => void,
    private insert: (edge: GraphEdge) => void,
    private disconnect: (edge: GraphEdge) => void,
    private isMarkdown: (path: string) => boolean) {
    super();
    this.load();
    this.host = view.containerEl.querySelector<HTMLElement>('.view-content') ?? view.containerEl;
    this.host.addClass('graph-insert-host');
    this.toolbar = this.host.createDiv({ cls: 'graph-insert-toolbar' });
    this.button = this.toolbar.createEl('button', { text: t('Insert mode: off', '插入节点：关'), attr: { type: 'button' } });
    this.hint = this.toolbar.createDiv({ cls: 'graph-insert-hint' });
    const document = this.host.ownerDocument;
    this.overlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.overlay.classList.add('graph-insert-overlay');
    this.overlay.setAttribute('aria-hidden', 'true');
    this.line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    this.overlay.appendChild(this.line);
    this.host.appendChild(this.overlay);
    this.registerDomEvent(this.button, 'click', toggle);
    this.registerDomEvent(this.host, 'pointermove', event => {
      if (!this.isCanvas(event)) return;
      this.pointer = { x: event.clientX, y: event.clientY };
      this.startPaint();
    }, true);
    this.registerDomEvent(this.host, 'pointerleave', () => this.clearHover());
    this.registerDomEvent(this.host, 'pointermove', event => this.onGestureMove(event), true);
    this.registerDomEvent(this.host, 'pointerdown', event => this.onDown(event), true);
    this.registerDomEvent(this.host, 'pointerup', event => this.onUp(event), true);
    this.registerDomEvent(this.host, 'pointercancel', () => this.cancelEdgePress());
    for (const type of ['mousedown', 'mouseup', 'click', 'dblclick'] as const) {
      this.registerDomEvent(this.host, type, event => {
        if (this.isCanvas(event) && (this.gesture || performance.now() < this.suppressUntil)) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      }, true);
    }
    this.registerDomEvent(document, 'keydown', event => {
      if (event.key === 'Escape') {
        this.gesture = null;
        this.clearHover();
      }
    });
    this.register(() => {
      this.clearHover();
      this.cancelEdgePress();
      this.toolbar.remove();
      this.overlay.remove();
      this.host.removeClass('graph-insert-host');
    });
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    const supported = Boolean(getNativeGraph(this.view));
    this.button.disabled = !supported;
    this.button.textContent = enabled ? t('Insert mode: on', '插入节点：开') : t('Insert mode: off', '插入节点：关');
    this.button.setAttribute('aria-pressed', String(enabled));
    this.hint.textContent = !supported ? t('This graph is not ready yet, or its version is not supported.',
      '当前图谱尚未就绪或版本不兼容。')
      : enabled ? t('Click an edge to create a note. Existing links are kept.', '点击连线创建笔记；原有链接保留。') : '';
    if (!enabled) {
      this.gesture = null;
      this.clearHover();
    }
  }

  destroy(): void {
    this.unload();
  }

  private isCanvas(event: Event): boolean {
    return event.target === getNativeGraph(this.view)?.interactiveEl;
  }

  private edgeAt(point: Point): GraphEdge | null {
    const graph = getNativeGraph(this.view);
    if (!graph) return null;
    const rect = graph.interactiveEl.getBoundingClientRect();
    const ratio = this.host.ownerDocument.defaultView?.devicePixelRatio ?? 1;
    return pickEdge(graph, { x: point.x - rect.left, y: point.y - rect.top }, ratio, this.isMarkdown);
  }

  private onDown(event: PointerEvent): void {
    if (!this.enabled || event.button !== 0 || !event.isPrimary || !this.isCanvas(event)) return;
    const point = { x: event.clientX, y: event.clientY };
    const edge = this.edgeAt(point);
    if (!edge) return;
    this.gesture = { edge, point, pointerId: event.pointerId };
    this.edgeLongPressFired = false;
    event.preventDefault();
    event.stopImmediatePropagation();
    const canvas = getNativeGraph(this.view)?.interactiveEl;
    canvas?.setPointerCapture(event.pointerId);
    const win = this.host.ownerDocument.defaultView;
    this.edgePressTimer = win?.setTimeout(() => this.onEdgeLongPress(edge, point), EDGE_LONG_PRESS_MS);
  }

  private onGestureMove(event: PointerEvent): void {
    const gesture = this.gesture;
    if (!gesture || this.edgePressTimer === undefined) return;
    if (Math.hypot(event.clientX - gesture.point.x, event.clientY - gesture.point.y) > EDGE_MOVE_TOLERANCE) {
      this.cancelEdgePress();
    }
  }

  private cancelEdgePress(): void {
    if (this.edgePressTimer !== undefined) {
      this.host.ownerDocument.defaultView?.clearTimeout(this.edgePressTimer);
      this.edgePressTimer = undefined;
    }
  }

  private onEdgeLongPress(edge: GraphEdge, point: Point): void {
    this.edgePressTimer = undefined;
    this.edgeLongPressFired = true;
    this.gesture = null;
    this.suppressUntil = performance.now() + 700;
    const menu = new Menu();
    menu.addItem(item => {
      item.setTitle(t('Disconnect notes', '断开连接')).setIcon('unlink').onClick(() => this.disconnect(edge));
    });
    menu.showAtPosition(point);
  }

  private onUp(event: PointerEvent): void {
    const gesture = this.gesture;
    this.cancelEdgePress();
    if (this.edgeLongPressFired) {
      this.edgeLongPressFired = false;
      event.preventDefault();
      event.stopImmediatePropagation();
      const canvas = getNativeGraph(this.view)?.interactiveEl;
      if (canvas?.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      return;
    }
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    this.gesture = null;
    this.suppressUntil = performance.now() + 350;
    event.preventDefault();
    event.stopImmediatePropagation();
    const canvas = getNativeGraph(this.view)?.interactiveEl;
    if (canvas?.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    if (Math.hypot(event.clientX - gesture.point.x, event.clientY - gesture.point.y) > 6) return;
    this.clearHover();
    this.insert(gesture.edge);
  }

  private startPaint(): void {
    if (!this.enabled || this.frame || !this.pointer) return;
    const win = this.host.ownerDocument.defaultView;
    if (!win) return;
    this.frame = win.requestAnimationFrame(timestamp => {
      this.frame = 0;
      if (timestamp - this.lastPaint >= 50) {
        this.lastPaint = timestamp;
        this.paint();
      }
      this.startPaint();
    });
  }

  private paint(): void {
    const graph = getNativeGraph(this.view);
    const edge = this.pointer && this.edgeAt(this.pointer);
    this.host.toggleClass('graph-insert-hovering', Boolean(edge));
    this.overlay.classList.toggle('nodebridge-overlay-visible', Boolean(edge));
    if (!graph || !edge) return;
    const ratio = this.host.ownerDocument.defaultView?.devicePixelRatio ?? 1;
    const hostRect = this.host.getBoundingClientRect();
    const canvasRect = graph.interactiveEl.getBoundingClientRect();
    const start = screenPoint(edge.source, graph, ratio);
    const end = screenPoint(edge.target, graph, ratio);
    const offsetX = canvasRect.left - hostRect.left;
    const offsetY = canvasRect.top - hostRect.top;
    this.line.setAttribute('x1', String(start.x + offsetX));
    this.line.setAttribute('y1', String(start.y + offsetY));
    this.line.setAttribute('x2', String(end.x + offsetX));
    this.line.setAttribute('y2', String(end.y + offsetY));
  }

  private clearHover(): void {
    this.pointer = null;
    if (this.frame) this.host.ownerDocument.defaultView?.cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.overlay.classList.remove('nodebridge-overlay-visible');
    this.host.removeClass('graph-insert-hovering');
  }
}
