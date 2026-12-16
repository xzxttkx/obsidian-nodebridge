import { App, PluginSettingTab, type SettingDefinitionItem } from 'obsidian';
import type GraphInsertPlugin from './main';
import { getVaultFolders } from './note-location';
import { t } from './i18n';

export interface GraphSettings {
  noteFolder: string;
}

export const DEFAULT_SETTINGS: GraphSettings = { noteFolder: '' };

export class GraphSettingTab extends PluginSettingTab {
  constructor(app: App, private plugin: GraphInsertPlugin) {
    super(app, plugin);
  }

  getSettingDefinitions(): SettingDefinitionItem[] {
    const options: Record<string, string> = { '': t('Vault root (standalone note)', '笔记库根目录（独立笔记）') };
    for (const folder of getVaultFolders(this.app)) options[folder] = folder;
    return [
      {
        name: t('Default save location', '默认保存位置'),
        desc: t('You can still change the location or create a folder in the dialog; the last choice is remembered.',
          '创建窗口中仍可重新选择位置或新建文件夹；成功创建后会记住所选位置。'),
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
