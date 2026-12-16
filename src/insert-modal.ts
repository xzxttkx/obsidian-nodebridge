import { App, ButtonComponent, Modal, Notice, Setting, ToggleComponent } from 'obsidian';
import type { GraphEdge } from './graph-adapter';
import { createBridgeNote } from './note-creator';
import { FolderPicker } from './folder-picker';
import { t } from './i18n';

export class InsertNoteModal extends Modal {
  private title = '';
  private body = '';
  private busy = false;
  private createButton!: ButtonComponent;
  private errorEl!: HTMLElement;
  private location!: FolderPicker;
  private disconnectOriginal = false;
  private disconnectToggle!: ToggleComponent;

  constructor(app: App, private edge: GraphEdge, private folder: string,
    private closed: () => void, private created: (folder: string) => void) {
    super(app);
  }

  onOpen(): void {
    this.setTitle(t('Add a note between two nodes', '在两个节点之间添加笔记'));
    this.contentEl.addClass('graph-insert-modal');
    const label = (path: string): string => this.app.vault.getFileByPath(path)?.basename ?? path;
    this.contentEl.createEl('p', {
      text: label(this.edge.source.id) + ' ↔ ' + t('New note', '新笔记') + ' ↔ ' + label(this.edge.target.id),
    });
    const keptText = (): string => t(
      'Original link kept: A—B and A—new note—B form a triangle. The graph arranges nodes automatically.',
      '原连接保留：A—B、A—新笔记—B，形成三角关系。节点位置由图谱自动排列。');
    const removedText = (): string => t(
      'Original link will be removed: A—new note—B becomes a chain. The graph arranges nodes automatically.',
      '原连接将断开：A—新笔记—B，形成链式关系。节点位置由图谱自动排列。');
    const explanation = this.contentEl.createEl('p', {
      cls: 'graph-insert-explanation',
      text: keptText(),
    });
    let titleInput: HTMLInputElement | undefined;
    new Setting(this.contentEl).setName(t('New note name', '新节点名称')).addText(text => {
      text.setPlaceholder(t('e.g. How the two connect', '例如：两者之间的联系')).onChange(value => { this.title = value; });
      titleInput = text.inputEl;
      text.inputEl.setAttribute('aria-label', t('New note name', '新节点名称'));
      text.inputEl.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.isComposing) {
          event.preventDefault();
          void this.create();
        }
      });
    });
    new Setting(this.contentEl).setName(t('Note content (optional)', '笔记内容（可选）')).addTextArea(text => {
      text.setPlaceholder(t('Write what this new node is about…', '写下这个新节点的内容……')).onChange(value => { this.body = value; });
      text.inputEl.rows = 5;
      text.inputEl.setAttribute('aria-label', t('Note content', '笔记内容'));
    });
    this.location = new FolderPicker(this.app, this.contentEl, this.folder);
    const connectionSetting = new Setting(this.contentEl)
      .setName(t('Disconnect original link', '断开原连接'))
      .setDesc(t('When enabled, the two original notes stop linking to each other',
        '开启后取消两篇原笔记正文中互相指向的链接') + t(' (display text is kept), so A—new note—B becomes a chain.',
        '，保留显示文字，形成 A—新笔记—B。'))
      .addToggle(toggle => {
        this.disconnectToggle = toggle.setValue(false).onChange(value => {
          this.disconnectOriginal = value;
          explanation.textContent = value ? removedText() : keptText();
        });
        toggle.toggleEl.setAttribute('aria-label', t('Disconnect original link', '断开原连接'));
      });
    connectionSetting.settingEl.addClass('graph-insert-connection');
    this.errorEl = this.contentEl.createDiv({ cls: 'graph-insert-error', attr: { role: 'alert' } });
    new Setting(this.contentEl)
      .addButton(button => button.setButtonText(t('Cancel', '取消')).onClick(() => this.close()))
      .addButton(button => {
        this.createButton = button.setButtonText(t('Create note', '创建节点')).setCta().onClick(() => this.create());
      });
    titleInput?.focus();
  }

  onClose(): void {
    this.contentEl.empty();
    this.closed();
  }

  private async create(): Promise<void> {
    if (this.busy) return;
    this.setBusy(true);
    this.errorEl.textContent = '';
    try {
      const selection = this.location.getSelection();
      const file = await createBridgeNote(this.app, this.edge.source.id, this.edge.target.id,
        this.title, this.body, selection.folder, {
          createFolder: selection.createFolder,
          disconnectOriginal: this.disconnectOriginal,
        });
      this.created(selection.folder);
      new Notice(t('Created note: ', '已创建节点：') + file.basename
        + (this.disconnectOriginal
          ? t(', original link removed.', '，已断开原连接。')
          : t(', original link kept.', '，保留原连接。')));
      this.close();
    } catch (error) {
      this.errorEl.textContent = error instanceof Error ? error.message
        : t('Could not create the note. Please try again.', '创建失败，请重试。');
    } finally {
      this.setBusy(false);
    }
  }

  private setBusy(value: boolean): void {
    this.busy = value;
    this.createButton.setDisabled(value);
    this.disconnectToggle.setDisabled(value);
    this.contentEl.querySelectorAll<HTMLInputElement | HTMLSelectElement
      | HTMLTextAreaElement | HTMLButtonElement>('input, select, textarea, button').forEach(control => {
      control.disabled = value;
    });
  }
}
