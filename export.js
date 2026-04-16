import * as fs from 'node:fs';
import { cli, Strategy } from '@jackwener/opencli/registry';
import { buildMarkdown, buildOutputPath, extractMindMap } from './shared.mjs';

cli({
  site: 'feishu-mindmap',
  name: 'export',
  description: '将独立飞书思维笔记导出为 Markdown 文件',
  domain: 'feishu.cn',
  strategy: Strategy.COOKIE,
  browser: true,
  args: [
    { name: 'url', positional: true, required: false, help: '思维笔记 URL。默认使用当前打开的飞书页面。' },
    { name: 'output', required: false, help: '输出文件路径。默认按标题写到 /tmp/<标题>.md' },
    { name: 'frontmatter', required: false, help: '是否写入 YAML front matter，默认 true' },
    { name: 'source', required: false, help: '是否在正文中保留 Source 行，默认 true' }
  ],
  columns: ['Status', 'File', 'Title', 'Roots', 'Nodes'],
  func: async (page, kwargs) => {
    const result = await extractMindMap(page, kwargs.url);
    const markdown = buildMarkdown(result, kwargs);
    const outputPath = buildOutputPath(result.title, kwargs.output);

    fs.writeFileSync(outputPath, markdown, 'utf8');

    return [{
      Status: 'Success',
      File: outputPath,
      Title: result.title,
      Roots: result.roots.length,
      Nodes: result.nodeCount
    }];
  }
});
