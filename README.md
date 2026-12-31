# 搞点创作 / Gaodian Chuangzuo

本仓库是「搞点创作」skill，用于微信公众号写作与视觉设计：按内容统筹主视觉、排版、插图、动效、交互和预览；按需新增草稿，不群发。入口说明见 `SKILL.md`。

This repository is the 搞点创作 skill for WeChat public-account writing and visual design: it plans key visuals, layout, illustrations, motion, interaction, and preview from the article, and can add a draft when asked. It does not mass-send. Start with `SKILL.md`.

## 安装 / Install

下面的命令从本仓库安装「搞点创作」skill，包含 `SKILL.md`、`scripts/`、`references/` 和 `assets/`。

```bash
npx skills add yheng0970/gaodian-chuangzuo -g -y
```

The command above installs the 搞点创作 skill from this repository, including `SKILL.md`, `scripts/`, `references/`, and `assets/`.

如果是在对话里让 agent 安装，而不是在终端执行命令，可以把下面这句话发给它：

请安装「搞点创作」skill：https://github.com/yheng0970/gaodian-chuangzuo 。把仓库根目录的 SKILL.md、scripts/、references/、assets/ 完整装上，skill 名称用 gaodian-chuangzuo，不要漏掉附属文件。

If you give the instruction to an agent in chat rather than in a terminal, send it this sentence:

请安装「搞点创作」skill：https://github.com/yheng0970/gaodian-chuangzuo 。把仓库根目录的 SKILL.md、scripts/、references/、assets/ 完整装上，skill 名称用 gaodian-chuangzuo，不要漏掉附属文件。

## 目录 / Layout

```
SKILL.md
scripts/
references/
assets/
```

- `SKILL.md`：skill 入口与工作流程
- `scripts/`：预览、编辑器、草稿提交及相关脚本与组件
- `references/`：路由、设计、创意与交互说明
- `assets/`：编辑器页面

- `SKILL.md`: skill entry and workflow
- `scripts/`: preview, editor, draft submission, and related scripts and components
- `references/`: routing, design, creative, and interaction notes
- `assets/`: editor page

## 旧发行包 / Previous archives

原先的 Mac 与 Windows 发行压缩包不再提供。

The previous Mac and Windows release archives are no longer provided.
