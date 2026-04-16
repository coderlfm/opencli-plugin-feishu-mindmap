import { cli, Strategy } from '@jackwener/opencli/registry';
import { buildMarkdown, extractMindMap } from './shared.mjs';

cli({
  site: 'feishu-mindmap',
  name: 'print',
  description: '将独立飞书思维笔记直接输出为 Markdown',
  domain: 'feishu.cn',
  strategy: Strategy.COOKIE,
  browser: true,
  defaultFormat: 'plain',
  args: [
    { name: 'url', positional: true, required: false, help: '思维笔记 URL。默认使用当前打开的飞书页面。' },
    { name: 'frontmatter', required: false, help: '是否输出 YAML front matter，默认 true' },
    { name: 'source', required: false, help: '是否在正文中保留 Source 行，默认 true' }
  ],
  columns: ['markdown'],
  func: async (page, kwargs) => {
    const result = await extractMindMap(page, kwargs.url);
    const markdown = buildMarkdown(result, kwargs);
    return [{ markdown }];
  }
});
