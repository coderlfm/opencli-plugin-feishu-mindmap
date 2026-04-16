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
    { name: 'url', positional: true, required: true, help: '独立飞书思维笔记页面 URL。' }
  ],
  columns: ['content'],
  func: async (page, kwargs) => {
    const result = await extractMindMap(page, kwargs.url);
    const markdown = buildMarkdown(result);
    return [{ content: markdown }];
  }
});
