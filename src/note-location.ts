import { App, TFolder, normalizePath } from 'obsidian';
import { isChinese, t } from './i18n';

export function validateFolder(value: string): string {
  const input = value.trim().replace(/\\/g, '/');
  if (!input) return '';
  const folder = input.replace(/\/$/, '');
  if (input.startsWith('/') || folder.split('/').some(segment =>
    !segment || segment.startsWith('.') || /[. ]$/.test(segment)
    || /[<>:"|?*]/.test(segment) || [...segment].some(ch => ch.charCodeAt(0) <= 31)
    || /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(segment))) {
    throw new Error(t('Pick a folder in the vault, or type a plain folder path such as Notes/graph.',
      '请选择笔记库中的文件夹，或填写普通文件夹路径，例如：学习/图谱笔记。'));
  }
  return normalizePath(folder);
}

export function getVaultFolders(app: App): string[] {
  return app.vault.getAllFolders().map(folder => folder.path)
    .filter(folder => folder !== '/' && !folder.split('/').some(part => part.startsWith('.')))
    .sort((left, right) => left.localeCompare(right, isChinese() ? 'zh-CN' : 'en'));
}

export async function ensureNoteFolder(app: App, folder: string, create: boolean): Promise<void> {
  if (!folder) return;
  if (!create) {
    if (!(app.vault.getAbstractFileByPath(folder) instanceof TFolder)) {
      throw new Error(t('The save folder no longer exists. Pick another location, or choose "New folder".',
        '保存文件夹已不存在，请重新选择位置，或选择“新建文件夹”。'));
    }
    return;
  }
  let current = '';
  for (const segment of folder.split('/')) {
    current = current ? current + '/' + segment : segment;
    if (!app.vault.getAbstractFileByPath(current)) {
      try {
        await app.vault.createFolder(current);
      } catch (error) {
        if (!(app.vault.getAbstractFileByPath(current) instanceof TFolder)) throw error;
      }
    }
    if (!(app.vault.getAbstractFileByPath(current) instanceof TFolder)) {
      throw new Error(t('A file with this name already exists, so the folder cannot be created: ',
        '路径中已有同名文件，无法创建文件夹：') + current);
    }
  }
}
