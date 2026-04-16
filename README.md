# opencli-plugin-feishu-mindmap

把独立飞书思维笔记页面导出成 Markdown 的 OpenCLI 插件。

## 适用范围

- 适用于“独立飞书思维笔记”页面
- 不依赖飞书官方导出接口
- 直接读取页面中的脑图 DOM 结构并还原成 Markdown 层级列表

当前不保证适配：

- 普通飞书文档中嵌入的思维导图块
- 完整评论区、协作者信息、画布装饰元素
- 飞书后续大改思维笔记 DOM 结构后的兼容性

## 功能特性

- 支持从当前打开页面导出，也支持直接传 URL
- 支持导出到文件
- 支持直接打印 Markdown 到终端
- 自动保留层级结构
- 自动保留完成状态为 `[x]`
- 普通链接会转成 Markdown 链接
- 默认输出 YAML front matter，方便后续进知识库、博客或文档系统
- 默认输出路径按标题生成，例如 `/tmp/屏蔽指定供稿人.md`

## 前置条件

使用前需要满足：

- 已安装 `opencli`
- 已安装并连通 OpenCLI Browser Bridge
- Chrome 中已经登录飞书
- 已能正常打开目标思维笔记页面

建议先自检：

```bash
opencli doctor
```

## 安装方式

### 方式一：本地目录安装

```bash
opencli plugin install file:///绝对路径/opencli-plugin-feishu-mindmap
```

### 方式二：发布到 GitHub 后安装

```bash
opencli plugin install github:<你的组织或用户名>/opencli-plugin-feishu-mindmap
```

安装后可检查命令是否存在：

```bash
opencli list | grep feishu-mindmap
```

## 命令说明

### 1. 导出到文件

```bash
opencli feishu-mindmap export
```

默认行为：

- 使用当前浏览器中打开的飞书思维笔记页面
- 自动导出到 `/tmp/<标题>.md`

显式传 URL：

```bash
opencli feishu-mindmap export 'https://xxx.feishu.cn/wiki/xxxx#mindmap'
```

指定输出文件：

```bash
opencli feishu-mindmap export 'https://xxx.feishu.cn/wiki/xxxx#mindmap' --output /tmp/mindmap.md
```

关闭 front matter：

```bash
opencli feishu-mindmap export 'https://xxx.feishu.cn/wiki/xxxx#mindmap' --frontmatter false
```

关闭正文中的 Source 行：

```bash
opencli feishu-mindmap export 'https://xxx.feishu.cn/wiki/xxxx#mindmap' --source false
```

### 2. 直接打印 Markdown

```bash
opencli feishu-mindmap print 'https://xxx.feishu.cn/wiki/xxxx#mindmap'
```

如果你已经在浏览器里打开了目标页面，也可以直接：

```bash
opencli feishu-mindmap print
```

## 输出示例

```md
---
title: "屏蔽指定供稿人"
source: "https://xxx.feishu.cn/wiki/xxxx#mindmap"
roots: 3
nodes: 128
exported_at: "2026-04-16T02:00:00.000Z"
---

# 屏蔽指定供稿人

Source: https://xxx.feishu.cn/wiki/xxxx#mindmap

- 定义
  - 问题
    - 部分供稿人大量上传雷同或低质量作品，影响搜索体验
- 检查
  - 团队
    - 客服口径
      - [x] 需要把方案同步客服部
```

## 团队分发建议

如果你希望其他同事也能方便安装，建议这样做：

1. 把这个目录单独放到一个独立 Git 仓库
2. 仓库名直接用 `opencli-plugin-feishu-mindmap`
3. 同事统一执行：

```bash
opencli plugin install github:<组织名>/opencli-plugin-feishu-mindmap
```

这样后续插件更新后，同事只需要执行：

```bash
opencli plugin update feishu-mindmap
```

## 已知限制

- 目前导出的核心内容是思维笔记节点，不包含完整评论线程
- 某些飞书内部 mention/特殊控件会退化为纯文本
- 如果页面尚未完全加载，插件会等待最多 20 秒；超过后会报错
- 如果飞书改了思维笔记 DOM 结构，可能需要更新插件实现
