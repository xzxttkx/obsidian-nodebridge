import { App, Notice, PluginSettingTab, Setting } from 'obsidian';
import type GraphInsertPlugin from './main';
import { getVaultFolders } from './note-location';

export interface GraphSettings {
  noteFolder: string;
}

export const DEFAULT_SETTINGS: GraphSettings = { noteFolder: '' };

export class GraphSettingTab extends PluginSettingTab {
  constructor(app: App, private plugin: GraphInsertPlugin) {
    super(app, plugin);
  }

  display(): void {
    this.containerEl.empty();
    const folders = getVaultFolders(this.app);
    new Setting(this.containerEl)
      .setName('默认保存位置')
      .setDesc('创建窗口中仍可重新选择位置或新建文件夹；成功创建后会记住所选位置。')
      .addDropdown(dropdown => {
        dropdown.addOption('', '笔记库根目录（独立笔记）');
        for (const folder of folders) dropdown.addOption(folder, folder);
        dropdown.setValue(folders.includes(this.plugin.settings.noteFolder) ? this.plugin.settings.noteFolder : '')
          .onChange(async value => {
            this.plugin.settings.noteFolder = value;
            try {
              await this.plugin.saveSettings();
            } catch {
              new Notice('保存默认位置失败，请重试。');
            }
          });
      });
    this.containerEl.createEl('p', {
      text: '在关系图谱中开启“插入节点”，再点击连线。在创建窗口中决定是否断开原连接；默认保留。节点位置由 Obsidian 自动排列。',
    });
  }
}
