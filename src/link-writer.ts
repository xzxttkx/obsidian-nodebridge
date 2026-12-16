import { App, parseLinktext } from 'obsidian';
import { t } from './i18n';

export async function createOutgoingLink(
  app: App,
  sourcePath: string,
  targetPath: string,
): Promise<void> {
  const source = app.vault.getFileByPath(sourcePath);
  const target = app.vault.getFileByPath(targetPath);
  if (!source || !target) throw new Error(t('The note does not exist. It may have been deleted or renamed.',
    '笔记不存在，可能已被删除或重命名。'));
  if (source.path === target.path) throw new Error(t('A note cannot link to itself.', '不能把笔记链接到自身。'));

  const cache = app.metadataCache.getFileCache(source);
  const alreadyLinked = [...(cache?.links ?? []), ...(cache?.embeds ?? [])].some(reference =>
    app.metadataCache.getFirstLinkpathDest(parseLinktext(reference.link).path, source.path)?.path === target.path);
  if (alreadyLinked) throw new Error(t('These notes are already linked.', '两篇笔记之间已经存在链接，无需重复创建。'));

  const linkText = `[[${target.basename}]]`;
  await app.vault.process(source, (content) => {
    const separator = content.length === 0 || content.endsWith('\n') ? '' : '\n';
    return content + separator + linkText;
  });
}
