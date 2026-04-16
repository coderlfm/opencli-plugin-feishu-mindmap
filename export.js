import * as fs from 'node:fs';
import { cli, Strategy } from '@jackwener/opencli/registry';
import { buildMarkdown, buildOutputPath, createProgressReporter, extractMindMap } from './shared.mjs';

cli({
  site: 'feishu-mindmap',
  name: 'export',
  description: '将独立飞书思维笔记导出为 Markdown 文件',
  domain: 'feishu.cn',
  strategy: Strategy.COOKIE,
  browser: true,
  args: [
    { name: 'url', positional: true, required: true, help: '独立飞书思维笔记页面 URL。' },
    { name: 'output', required: false, help: '输出文件路径。默认按标题写到 /tmp/<标题>.md' }
  ],
  columns: ['Status', 'File', 'Title', 'Roots', 'Nodes'],
  func: async (page, kwargs) => {
    const progress = createProgressReporter('export');
    const result = await extractMindMap(page, kwargs.url, { progress });
    progress(`已提取《${result.title}》，正在生成 Markdown...`);
    const markdown = buildMarkdown(result);
    const outputPath = buildOutputPath(result.title, kwargs.output);

    progress(`正在写入文件 ${outputPath} ...`);
    fs.writeFileSync(outputPath, markdown, 'utf8');
    progress('导出完成。');

    return [{
      Status: 'Success',
      File: outputPath,
      Title: result.title,
      Roots: result.roots.length,
      Nodes: result.nodeCount
    }];
  }
});
