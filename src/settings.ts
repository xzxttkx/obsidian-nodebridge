import { App, PluginSettingTab, type SettingDefinitionItem } from 'obsidian';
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

  getSettingDefinitions(): SettingDefinitionItem[] {
    const options: Record<string, string> = { '': '笔记库根目录（独立笔记）' };
    for (const folder of getVaultFolders(this.app)) options[folder] = folder;
    return [
      {
        name: '默认保存位置',
        desc: '创建窗口中仍可重新选择位置或新建文件夹；成功创建后会记住所选位置。',
        control: {
          type: 'dropdown',
          key: 'noteFolder',
          defaultValue: '',
          options,
        },
      },
    ];
  }
}
