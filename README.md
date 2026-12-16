# NodeBridge

NodeBridge is a desktop-only Obsidian plugin. In the native graph view, click the edge between two existing Markdown notes to create a new note connecting both. You can also long-press a node to create an outgoing link, or long-press an edge in insertion mode to disconnect two notes.

![Insert mode is on, the edge under the cursor is highlighted](docs/screenshots/insert-mode.png)

![Create a note between the two endpoints of the edge](docs/screenshots/create-note-dialog.png)

![The new note links back to both sides](docs/screenshots/created-note.png)

## Installation

### From the community directory

Open **Settings → Community plugins → Browse**, search for "NodeBridge", then install and enable it. A new release can take a few hours before the directory shows it.

### Manual install

1. Download `main.js`, `manifest.json`, and `styles.css` from the [latest GitHub release](https://github.com/xzxttkx/obsidian-nodebridge/releases).
2. Create the folder `<your vault>/.obsidian/plugins/nodebridge/` and copy the three files into it.
3. In Obsidian, open **Settings → Community plugins**, turn off restricted mode if needed, and enable **NodeBridge**.

## Usage

1. Enable **NodeBridge**, then open the graph view or a local graph.
2. Click "Insert mode: off" at the bottom-left of the graph to turn on insertion mode.
3. Click the middle of an edge, enter a name for the new note and optional content.
4. In the "Save to" dropdown, choose the vault root, an existing folder, or "+ New folder…". New folder paths are created level by level, for example `study/graph-notes`.
5. Choose whether to turn on "Disconnect original link", then click "Create note". A new `.md` file appears and the plugin remembers the save location.

You can also run the command "Toggle graph insert mode" from the command palette. When insertion mode is off, the graph behaves exactly like the native graph. Duplicate names are numbered automatically; existing files are never overwritten.

## Long-press to create an outgoing link

No insertion mode needed. Long-press any node for about 0.5 seconds without moving, then choose "Create outgoing link":

1. The source node gets a purple highlight and a thin line follows your cursor.
2. Move to another note node and click when the cursor changes to a hand. An `[[target]]` link is appended to the source note.
3. Click empty space, the source node itself, or press Esc to cancel.
4. If the two notes are already linked, you are notified and nothing is written twice.

This writes a one-way link: only the source note is modified.

## Long-press an edge to disconnect

Turn on insertion mode, long-press an edge for about 0.5 seconds, then choose "Disconnect notes":

1. The mutual links in both notes turn into plain text, and the edge disappears from the graph.
2. The link text is kept, for example `[[7]]` becomes `7`. Everything else stays unchanged.
3. Links inside YAML properties, or formats that cannot be safely removed, are reported and left untouched.
4. A quick click on an edge still opens the new-note dialog; the two gestures do not interfere.

## Disconnect original link

- Off (default): the new note C links to A and B while the original A–B link stays, forming a triangle.
- On: the links from A to B and B to A become plain text, while C links to both, forming A–C–B. The original notes and their other content are preserved.
- Regular wiki links, aliases, heading/block links, inline Markdown links, reference-style links recognized by the cache, and embeds are supported. Targets are resolved the same way Obsidian resolves them, so same-name notes are not edited by mistake.
- If the two notes also link to each other inside YAML properties, the plugin stops and asks you to handle the property links manually.
- Link positions are verified before editing, and concurrent edits are detected while writing. Failures roll back; if other edits happened at the same time and a safe rollback is impossible, the files needing review are listed instead of overwriting your work.

## Compatibility

- Node positions are arranged by Obsidian; the new node is not guaranteed to sit at the geometric midpoint. Graph filters may also hide new nodes.
- Only edges whose two endpoints are existing Markdown notes are supported. Tags, attachments, and unresolved notes are excluded.
- The graph interaction uses internal rendering fields of Obsidian 1.14.5 and may need adaptation after app updates.
- Everything runs locally. There are no network requests and no runtime dependencies.

---

# 中文说明

NodeBridge 是仅桌面端的 Obsidian 插件。在原生关系图谱中，点击两篇现有 Markdown 笔记之间的连线，可以创建连接两端的新笔记；也可以长按节点直接创建出链，或在插入模式下长按连线断开彼此的连接。

## 安装

### 社区目录安装

插件已在社区目录上架：打开 **设置 → 第三方插件 → 浏览**，搜索「NodeBridge」，安装并启用即可。新版本发布后，目录里可能需要几小时才更新。

### 手动安装

1. 从 [GitHub 最新发布页](https://github.com/xzxttkx/obsidian-nodebridge/releases) 下载 `main.js`、`manifest.json`、`styles.css`。
2. 在笔记库中创建 `<你的库>/.obsidian/plugins/nodebridge/` 文件夹，把三个文件复制进去。
3. 打开 Obsidian，在 **设置 → 第三方插件** 中关闭安全模式（如需要），并启用 **NodeBridge**。

## 使用

1. 启用 **NodeBridge**，打开关系图谱或局部关系图。
2. 点击图谱左下角的「插入节点：关」，开启插入模式。
3. 点击连线中部，填写新节点名称和可选内容。
4. 在「保存到」下拉框选择笔记库根目录、已有文件夹，或「＋ 新建文件夹…」。选择新建时填写库内路径，支持逐层创建，例如 `study/graph-notes`。
5. 决定是否开启「断开原连接」，再点击「创建节点」。创建成功后，文件列表中会出现新的 `.md` 文件，插件会记住本次保存位置。

也可以在命令面板运行「切换图谱插入节点模式」。关闭模式后图谱恢复原生操作。重名笔记自动编号，不覆盖已有文件。

## 长按创建出链

无需开启插入模式，在任意节点上按住约 0.5 秒（期间不移动），弹出菜单后选择「创建出链」：

1. 源节点上出现紫色高亮圆点，一条浅色细线跟随鼠标延伸。
2. 移动到另一个笔记节点，鼠标指针变为手型时点击，即在源笔记末尾追加指向目标笔记的双链。
3. 点击空白处、源节点自身，或按 Esc 取消。
4. 两篇笔记之间已经存在链接时会提示，不会重复写入。

该功能写入的是单向出链：只修改源笔记。

## 长按连线断开连接

先开启插入模式，在任意连线上按住约 0.5 秒（期间不移动），弹出菜单后选择「断开连接」：

1. 两篇笔记正文中互相指向对方的双链会转为普通文字，连接随即从图谱消失。
2. 链接的显示文字保留，例如 `[[7]]` 转为 `7`，笔记的其他内容不变。
3. 如果链接位于 YAML 属性中，或格式无法安全取消，会明确提示并保持原样，不做破坏性修改。
4. 快速点击连线仍然打开创建节点窗口，两种操作互不干扰。

## 原连接开关

- 关闭（默认）：新笔记 C 链接 A、B，保留原有 A—B，形成三角关系。
- 开启：将 A 指向 B、B 指向 A 的正文链接都转为普通文字，同时创建 C 到 A、B 的链接，形成 A—C—B。原笔记及其其他正文保留。
- 支持普通双链、别名、标题/块链接、Markdown 行内链接、缓存可识别的引用式链接及笔记嵌入。按 Obsidian 实际解析的目标识别链接，避免误改同名笔记；代码示例和其他链接不参与处理。
- 如果两端还在 YAML 属性中互相链接，本版会明确提示手动处理属性链接，并在写入前停止。
- 改写前验证链接位置与正文，写入时检测并发修改。改写或新建失败会尝试恢复原连接；如果同时发生其他编辑而无法安全恢复，会显示需要检查的文件，不覆盖新的编辑。

## 显示与兼容性

- 节点位置由 Obsidian 自动排列，不保证新节点在几何中点。图谱筛选也可能隐藏新节点。
- 仅支持连线两端都对应已存在 Markdown 笔记；标签、附件和未创建的笔记不参与。
- 图谱交互使用 Obsidian 1.14.5 的内部渲染字段，未来更新可能需要适配。
- 全部在本地运行，不使用网络服务，不添加运行时依赖。
