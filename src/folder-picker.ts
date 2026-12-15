import { App, Setting } from 'obsidian';
import { getVaultFolders, validateFolder } from './note-location';

const NEW_FOLDER = '\u0000new-folder';

export class FolderPicker {
  private selected: string;
  private newFolder = '';

  constructor(app: App, container: HTMLElement, initialFolder: string) {
    const folders = getVaultFolders(app);
    this.selected = folders.includes(initialFolder) ? initialFolder : '';
    const location = new Setting(container).setName('保存到')
      .setDesc('选择根目录可直接在文件列表中创建 Markdown 笔记。');
    location.settingEl.addClass('graph-insert-location');
    const newFolderSetting = new Setting(container).setName('新文件夹路径')
      .setDesc('相对于笔记库根目录；点击“创建节点”时自动创建。')
      .addText(text => {
        text.setPlaceholder('例如：学习/图谱笔记').onChange(value => { this.newFolder = value; });
        text.inputEl.setAttribute('aria-label', '新文件夹路径');
      });
    newFolderSetting.settingEl.hidden = true;
    location.addDropdown(dropdown => {
      dropdown.addOption('', '笔记库根目录（独立笔记）');
      for (const folder of folders) dropdown.addOption(folder, folder);
      dropdown.addOption(NEW_FOLDER, '＋ 新建文件夹…').setValue(this.selected)
        .onChange(value => {
          this.selected = value;
          newFolderSetting.settingEl.hidden = value !== NEW_FOLDER;
        });
      dropdown.selectEl.setAttribute('aria-label', '保存到');
    });
  }

  getSelection(): { folder: string; createFolder: boolean } {
    if (this.selected !== NEW_FOLDER) return { folder: this.selected, createFolder: false };
    const folder = validateFolder(this.newFolder);
    if (!folder) throw new Error('请填写要创建的文件夹路径。');
    return { folder, createFolder: true };
  }
}
