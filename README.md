# script-to-film

把一段中文文案做成高冲击力的 **横屏无配音短片（Vibe 知识短片）** 的 Agent Skill。

适用于 **Claude Code、Codex、Antigravity** 等支持读写文件、执行命令和看图能力的 AI Agent。全程不用打开 AE，也不用靠视频模型盲抽卡：AI 负责定画风、写分镜、出详细生图提示词、自动抠图拆层、写渲染代码、抽帧盲看验收，最后交给你一个 **双击就能在本地浏览器直接导出 1080p MP4** 的单文件网页（外加 3:4 和 4:3 两张封面）。

---

## 成品质感示例（《没有调查，没有发言权》范例关键画面）

| 第 1 镜 | 第 3 镜 | 第 37 镜 |
| :---: | :---: | :---: |
| ![](examples/范例_没有调查没有发言权/关键画面/1_第1镜_你爸往外走.jpg) | ![](examples/范例_没有调查没有发言权/关键画面/2_第3镜_爸的脸.jpg) | ![](examples/范例_没有调查没有发言权/关键画面/4_第37镜_填成爸.jpg) |

> 完整 48 镜分镜、10 条生图提示词与代码范例见 [`examples/范例_没有调查没有发言权/`](examples/范例_没有调查没有发言权/)；纯代码无生图范例见 [`examples/分镜范例_论持久战.md`](examples/分镜范例_论持久战.md)。

---

## 核心特点

- **画风从文案长出来，不套模板**：每次自动提出 3 套不同画风并推荐 1 套，内置 `风格记录.md` 自动避开最近 3 条用过的画风和主色。
- **代码 + 生图按物体混打**：能用代码做动效的直接写代码，需要厚重手工/绘画质感的出完整生图提示词，再由脚本自动抠图（`cutout.py`）、切零件（`parts.py`）、立体分层（`layers.py`），拒绝“一张背景图从头放大到尾”。
- **总指挥 `go.py` + 盲看验收闭环**：每做 5 镜抽帧交卷并强制返工最弱一镜；全片做完自动去掉字幕、打乱顺序让 AI 盲猜每镜内容，看不懂就重画，杜绝“黑底白字 PPT”。
- **音乐/人声自动卡点**：丢进音频即可用 `beat.py` 标出节拍、重音和高潮；不给音频也能用 `score.py` 合成配乐和音效。
- **双击网页出 MP4**：`seek(t)` 确定性引擎，最后交付 `双击渲染_片名.html`，双击点“开始渲染”即可在本机稳定导出 1920×1080 30fps MP4。

---

## 一句话安装

把下面这段话直接发给 **Claude Code / Codex / Antigravity**：

```text
请从 https://github.com/konlu/script-to-film 克隆仓库，安装到本机 Agent 的全局 skills 目录（如 ~/.agents/skills/script-to-film 或 ~/.claude/skills/script-to-film），然后运行 scripts/doctor.py 检查本机环境，缺什么告诉我怎么补，装好后告诉我怎么开始。
```

### 手动安装

```bash
git clone https://github.com/konlu/script-to-film.git ~/.agents/skills/script-to-film
# Claude Code 用户可同步链接到 ~/.claude/skills/script-to-film
python ~/.agents/skills/script-to-film/scripts/doctor.py
```

> **模型要求**：请使用**支持看图（多模态视觉）**的模型运行本 Skill。纯文本模型无法完成第 5、6 步的抽帧质检与看图改图。

---

## 4 步出片流程

1. **丢一段文案或题目给 AI**  
   告诉 AI 要做什么主题（可选附带背景音乐）。AI 会调用 `script-to-film` 输出：一句话主旨、预估时长与镜头数、3 套画风对比、完整分镜表，以及需要生图时的完整提示词。
2. **用 Muse 或 ChatGPT 按提示词生图**  
   先生成第 1 张「定调图」，确认画风满意后，把定调图作为参考图在同一个对话里连续生成剩余图片。
3. **把原图放进 `<片>/images/原图/`**  
   按提示词里的指定文件名放好图片，告诉 AI「图放好了」。
4. **AI 自动接管后续并交付 MP4 渲染页**  
   AI 自动执行 `go.py` 抠图、核对原图质量、切零件/立体拆层、先出关键三镜、5 镜一批写完代码并盲看验收，最后交付 `双击渲染_片名.html` 与 3:4 / 4:3 两张封面。双击网页即可一键导出 MP4（也可直接用 `scripts/render.mjs` 命令行出片）。

---

## 目录结构

```text
script-to-film/
├── SKILL.md               # Skill 核心调度指令
├── references/            # 01–13 步细则 + 文案写法指南
├── scripts/               # go.py 总指挥、doctor、beat、cutout、parts、layers、qa、render 等
├── engine/                # 确定性网页渲染引擎与 MP4 导出器
├── templates/             # 新建片子模板
├── fonts/                 # 思源宋体 + 马善政毛笔楷书（SIL OFL 1.1）
├── examples/              # 示例片、好坏对照、立体分层与完整质量范例
└── 来源与许可.md
```

---

## 开源许可

- 本项目代码、脚本与文档采用 [MIT License](LICENSE) 开源。
- `fonts/` 目录下的字体文件遵循各自对应的 SIL Open Font License 1.1（详见 `fonts/OFL-*.txt`）。
- 思路参考与素材说明见 [`来源与许可.md`](来源与许可.md)。
