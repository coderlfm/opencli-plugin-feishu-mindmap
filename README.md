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

- 必须显式传入独立飞书思维笔记页面 URL
- 支持导出到文件
- 支持直接打印 Markdown 到终端
- `export` 运行时会在终端输出阶段性进度提示
- `print` 成功时只输出 Markdown 正文；仅报错时输出错误信息
- 自动保留层级结构
- 自动保留完成状态为 `[x]`
- 普通链接会转成 Markdown 链接
- 思维笔记中的图片会导出为飞书图片链接形式的 Markdown 图片
- 默认输出路径按标题生成，例如 `/tmp/屏蔽指定供稿人.md`

## 前置条件

使用前需要满足：

- 已安装 `opencli`
- 已安装并连通 OpenCLI Browser Bridge
- Chrome 中已经登录飞书
- 你手里有目标思维笔记的独立页面 URL

建议先自检：

```bash
opencli doctor
```

## 安装方式

### 方式一

```bash
opencli plugin install github:https://github.com/coderlfm/opencli-plugin-feishu-mindmap
```

### 方式二：下载后，本地安装

```bash
opencli plugin install file:///绝对路径/opencli-plugin-feishu-mindmap
```

安装后可检查命令是否存在：

```bash
opencli list | grep feishu-mindmap
```

## 命令说明

### 1. 导出到文件

```bash
opencli feishu-mindmap export 'https://xxx.feishu.cn/wiki/xxxx#mindmap'
```

默认行为：

- 自动导出到 `/tmp/<标题>.md`

指定输出文件：

```bash
opencli feishu-mindmap export 'https://xxx.feishu.cn/wiki/xxxx#mindmap' --output /tmp/mindmap.md
```

### 2. 直接打印 Markdown

```bash
opencli feishu-mindmap print 'https://xxx.feishu.cn/wiki/xxxx#mindmap'
```

运行时会输出类似提示：

```text
[feishu-mindmap/export] 正在打开思维笔记页面...
[feishu-mindmap/export] 正在等待页面中的思维笔记节点加载...
[feishu-mindmap/export] 已识别 128 个节点，正在整理层级结构...
[feishu-mindmap/export] 已提取《网站需求思维笔记》，正在生成 Markdown...
[feishu-mindmap/export] 正在写入文件 /tmp/网站需求思维笔记.md ...
[feishu-mindmap/export] 导出完成。
```

## 输出示例

```md
# 网站需求思维笔记

Source: https://xxx.feishu.cn/wiki/xxxx#mindmap

- 定义
  - 问题
    - 由于xxxx，导致xxxx
- 检查
  - 团队
    - 客服口径
      - xxx话术
```


## 已知限制

- 目前导出的核心内容是思维笔记节点，不包含完整评论线程
- 某些飞书内部 mention/特殊控件会退化为纯文本
- 如果页面尚未完全加载，插件会等待最多 20 秒；超过后会报错
- 如果飞书改了思维笔记 DOM 结构，可能需要更新插件实现
