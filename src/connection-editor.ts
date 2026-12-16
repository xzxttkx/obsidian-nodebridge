import { App, ReferenceCache, TFile, parseLinktext } from 'obsidian';
import { t } from './i18n';

export interface NoteEdit {
  file: TFile;
  before: string;
  after: string;
}

function pointsTo(app: App, link: string, source: TFile, target: TFile): boolean {
  const linkPath = parseLinktext(link).path;
  return !!linkPath && app.metadataCache.getFirstLinkpathDest(linkPath, source.path)?.path === target.path;
}

export function getUnlinkedText(reference: ReferenceCache): string {
  const original = reference.original;
  const offset = original.startsWith('!') ? 1 : 0;
  if (original.slice(offset, offset + 2) === '[[' && original.endsWith(']]')) {
    const inner = original.slice(offset + 2, -2);
    const separator = inner.indexOf('|');
    const text = reference.displayText ?? (separator < 0 ? inner : inner.slice(separator + 1));
    return text.replace(/\\\|/g, '|').replace(/[\\[\]<>*_]/g, '\\$&');
  }
  if (original[offset] === '[') {
    let depth = 1;
    for (let index = offset + 1; index < original.length; index++) {
      if (original[index] === '\\') {
        index++;
        continue;
      }
      if (original[index] === '[') depth++;
      if (original[index] === ']' && --depth === 0) return original.slice(offset + 1, index);
    }
  }
  throw new Error(t('This link format cannot be unlinked safely. Unlink it manually, or turn off "Disconnect original link".',
    '遇到无法安全取消的链接格式，请手动取消此链接，或关闭“断开原连接”。'));
}

async function prepareNoteEdit(app: App, file: TFile, target: TFile): Promise<NoteEdit> {
  const before = await app.vault.read(file);
  const cache = app.metadataCache.getFileCache(file);
  if (!cache) throw new Error(t('The note index is not ready. Wait for the graph to update, then try again.',
    '笔记索引尚未就绪，请等待图谱更新后重试。'));
  if (cache.frontmatterLinks?.some(link => pointsTo(app, link.link, file, target))) {
    throw new Error(t('"' + file.basename + '" also links to the other node from its properties. Remove that link first, or turn off "Disconnect original link".',
      '「' + file.basename + '」的属性中也链接了另一节点。请先在属性中取消该链接，或关闭“断开原连接”。'));
  }
  const ranges = new Map<number, { start: number; end: number; text: string }>();
  for (const reference of [...(cache.links ?? []), ...(cache.embeds ?? [])]) {
    const start = reference.position.start.offset;
    const end = reference.position.end.offset;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start
      || end > before.length || before.slice(start, end) !== reference.original) {
      throw new Error(t('"' + file.basename + '" just changed. Wait for the graph to update, then try again.',
        '「' + file.basename + '」刚刚发生变化，请等待图谱更新后重试。'));
    }
    if (pointsTo(app, reference.link, file, target)) {
      ranges.set(start, { start, end, text: getUnlinkedText(reference) });
    }
  }
  const sorted = [...ranges.values()].sort((left, right) => right.start - left.start);
  let after = before;
  let previousStart = before.length;
  for (const range of sorted) {
    if (range.end > previousStart) throw new Error(t('Link ranges in this note overlap. Turn off "Disconnect original link" and try again.',
      '笔记中的链接范围重叠，请关闭“断开原连接”后重试。'));
    after = after.slice(0, range.start) + range.text + after.slice(range.end);
    previousStart = range.start;
  }
  return { file, before, after };
}

export async function disconnectNotes(app: App, sourcePath: string, targetPath: string): Promise<void> {
  const source = app.vault.getFileByPath(sourcePath);
  const target = app.vault.getFileByPath(targetPath);
  if (!source || !target) throw new Error(t('The note does not exist. It may have been deleted or renamed.',
    '笔记不存在，可能已被删除或重命名。'));
  const edits = await prepareDisconnection(app, source, target);
  await withNoteEdits(app, edits, async () => {});
}

export async function prepareDisconnection(app: App, source: TFile, target: TFile): Promise<NoteEdit[]> {
  const edits = await Promise.all([prepareNoteEdit(app, source, target), prepareNoteEdit(app, target, source)]);
  const changed = edits.filter(edit => edit.before !== edit.after);
  if (!changed.length) throw new Error(t('No body link between these two notes could be removed. Wait for the graph to update, then pick the edge again.',
    '未找到两篇笔记之间可取消的正文链接，请等待图谱更新后重新选择连线。'));
  return changed;
}

export async function withNoteEdits<Result>(app: App, edits: NoteEdit[], action: () => Promise<Result>): Promise<Result> {
  const attempted: NoteEdit[] = [];
  try {
    for (const edit of edits) {
      await app.vault.process(edit.file, current => {
        if (current !== edit.before) {
          throw new Error(t('"' + edit.file.basename + '" changed while the note was being created. The operation was stopped, so please try again.',
            '「' + edit.file.basename + '」在创建期间被修改，本次操作已停止，请重试。'));
        }
        attempted.push(edit);
        return edit.after;
      });
    }
    return await action();
  } catch (error) {
    const failed: string[] = [];
    for (const edit of attempted.reverse()) {
      try {
        await app.vault.process(edit.file, current => {
          if (current === edit.before) return current;
          if (current !== edit.after) throw new Error(t('The note was modified by another action.',
            '笔记已被其他操作修改'));
          return edit.before;
        });
      } catch {
        failed.push(edit.file.path);
      }
    }
    if (failed.length) {
      throw new Error(t('The operation did not finish; these notes could not be restored automatically: ',
        '操作未完成，以下笔记的原连接未能自动恢复，请检查：') + failed.join(t(', ', '、'))
        + t('. Reason: ', '。原因：') + (error instanceof Error ? error.message : String(error)));
    }
    throw error;
  }
}
