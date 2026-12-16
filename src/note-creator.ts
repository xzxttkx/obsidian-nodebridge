import { App, TFile, normalizePath } from 'obsidian';
import { prepareDisconnection, withNoteEdits } from './connection-editor';
import { ensureNoteFolder, validateFolder } from './note-location';
import { t } from './i18n';

export { validateFolder } from './note-location';

export interface CreateNoteOptions {
  createFolder?: boolean;
  disconnectOriginal?: boolean;
}

export function validateTitle(value: string): string {
  const title = value.trim().replace(/\.md$/i, '').trim();
  if (!title) throw new Error(t('Enter a name for the new note.', '请填写新节点的名称。'));
  if (title.length > 120) throw new Error(t('Keep the name within 120 characters.', '名称请控制在 120 个字符以内。'));
  if (/[<>:"/\\|?*#^[\]]/.test(title) || [...title].some(ch => ch.charCodeAt(0) <= 31)
    || /[. ]$/.test(title)
    || title === '.' || title === '..'
    || /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(title)) {
    throw new Error(t('The name contains characters that are not allowed in file names.', '名称包含文件名不支持的字符，请换一个名称。'));
  }
  return title;
}

export async function createBridgeNote(app: App, sourcePath: string, targetPath: string,
  titleInput: string, body: string, folderInput: string, options: CreateNoteOptions = {}): Promise<TFile> {
  const title = validateTitle(titleInput);
  const folder = validateFolder(folderInput);
  const source = app.vault.getAbstractFileByPath(sourcePath);
  const target = app.vault.getAbstractFileByPath(targetPath);
  if (!(source instanceof TFile) || !(target instanceof TFile)
    || source.extension !== 'md' || target.extension !== 'md' || source === target) {
    throw new Error(t('The notes at either end changed or no longer exist. Close this dialog and pick the edge again.', '连线两端的笔记已改变或不存在，请关闭窗口后重新选择连线。'));
  }
  const edits = options.disconnectOriginal ? await prepareDisconnection(app, source, target) : [];
  await ensureNoteFolder(app, folder, options.createFolder ?? false);
  return withNoteEdits(app, edits, async () => {
    for (let suffix = 0; suffix < 1000; suffix++) {
      const filename = suffix ? title + ' ' + suffix : title;
      const path = normalizePath((folder ? folder + '/' : '') + filename + '.md');
      if (app.vault.getAbstractFileByPath(path)) continue;
      const links = [source, target].map(file => app.fileManager.generateMarkdownLink(file, path));
      const content = '# ' + filename + '\n\n' + (body.trim() ? body.trim() + '\n\n' : '')
        + t('## Related notes', '## 关联笔记') + '\n\n' + links.map(link => '- ' + link).join('\n') + '\n';
      try {
        return await app.vault.create(path, content);
      } catch (error) {
        if (!app.vault.getAbstractFileByPath(path)) throw error;
      }
    }
    throw new Error(t('Too many notes share this name. Pick another one.', '同名笔记过多，请换一个名称。'));
  });
}
