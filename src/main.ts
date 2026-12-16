import { Notice, Plugin } from 'obsidian';
import { GraphInteraction } from './graph-interaction';
import { InsertNoteModal } from './insert-modal';
import { DEFAULT_SETTINGS, GraphSettings, GraphSettingTab } from './settings';
import { GraphEdge } from './graph-adapter';
import { LinkGesture } from './link-gesture';
import { createOutgoingLink } from './link-writer';
import { disconnectNotes } from './connection-editor';
import { t } from './i18n';

export default class GraphInsertPlugin extends Plugin {
  settings: GraphSettings = { ...DEFAULT_SETTINGS };
  private interactions = new Map<HTMLElement, GraphInteraction>();
  private linkGestures = new Map<HTMLElement, LinkGesture>();
  private enabled = false;
  private disposed = false;
  private modal: InsertNoteModal | null = null;

  async onload(): Promise<void> {
    const saved = await this.loadData() as Partial<GraphSettings> | null;
    this.settings.noteFolder = typeof saved?.noteFolder === 'string' ? saved.noteFolder : '';
    this.addSettingTab(new GraphSettingTab(this.app, this));
    this.addCommand({
      id: 'toggle-graph-insertion',
      name: t('Toggle graph insertion mode', '切换图谱插入节点模式'),
      callback: () => this.toggleMode(),
    });
    this.registerEvent(this.app.workspace.on('layout-change', () => this.syncGraphs()));
    this.app.workspace.onLayoutReady(() => this.syncGraphs());
    this.registerInterval(window.setInterval(() => this.syncGraphs(), 1500));
    this.register(() => {
      this.disposed = true;
      this.modal?.close();
      for (const interaction of this.interactions.values()) interaction.destroy();
      this.interactions.clear();
      for (const gesture of this.linkGestures.values()) gesture.unload();
      this.linkGestures.clear();
    });
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  private syncGraphs(): void {
    if (this.disposed) return;
    const leaves = ['graph', 'localgraph'].flatMap(type => this.app.workspace.getLeavesOfType(type));
    const containers = new Set(leaves.map(leaf => leaf.view.containerEl));
    for (const [container, interaction] of this.interactions) {
      if (!containers.has(container)) {
        interaction.destroy();
        this.interactions.delete(container);
      }
    }
    for (const [container, gesture] of this.linkGestures) {
      if (!containers.has(container)) {
        gesture.unload();
        this.linkGestures.delete(container);
      }
    }
    for (const leaf of leaves) {
      const container = leaf.view.containerEl;
      const existing = this.interactions.get(container);
      if (existing) {
        existing.setEnabled(this.enabled);
      } else {
        const interaction = new GraphInteraction(
          leaf.view, () => this.toggleMode(), edge => this.insertNote(edge),
          edge => this.disconnectEdge(edge),
          path => this.app.vault.getFileByPath(path)?.extension === 'md',
        );
        this.interactions.set(container, interaction);
        interaction.setEnabled(this.enabled);
      }
      if (!this.linkGestures.has(container)) {
        const host = container.querySelector<HTMLElement>('.view-content') ?? container;
        this.linkGestures.set(container, new LinkGesture(
          leaf.view, host,
          path => this.app.vault.getFileByPath(path)?.extension === 'md',
          (source, target) => createOutgoingLink(this.app, source, target),
        ));
      }
    }
  }

  private toggleMode(): void {
    this.enabled = !this.enabled;
    this.syncGraphs();
    for (const interaction of this.interactions.values()) interaction.setEnabled(this.enabled);
    new Notice(this.enabled
      ? t('Insertion mode on: click the edge between two notes in the graph.', '插入模式已开启：在关系图谱中点击两个笔记之间的连线。')
      : t('Insertion mode off.', '插入模式已关闭。'));
  }

  private disconnectEdge(edge: GraphEdge): void {
    disconnectNotes(this.app, edge.source.id, edge.target.id)
      .then(() => new Notice(t('Disconnected the two notes.', '已断开两篇笔记之间的连接。')))
      .catch(error => {
        const message = error instanceof Error ? error.message : String(error);
        new Notice(message);
      });
  }

  private insertNote(edge: GraphEdge): void {
    if (this.modal) return;
    this.modal = new InsertNoteModal(this.app, edge, this.settings.noteFolder, () => {
      this.modal = null;
    }, folder => {
      this.settings.noteFolder = folder;
      void this.saveSettings().catch(() => new Notice(t('Note created, but the save location could not be remembered.', '节点已创建，但未能记住这次的保存位置。')));
    });
    this.modal.open();
  }
}
