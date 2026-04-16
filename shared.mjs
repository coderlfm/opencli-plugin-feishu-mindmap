import path from 'node:path';

function sortNodes(nodes) {
  nodes.sort((a, b) => {
    if (a.top !== b.top) return a.top - b.top;
    if (a.left !== b.left) return a.left - b.left;
    return a.text.localeCompare(b.text, 'zh-CN');
  });
  for (const node of nodes) {
    sortNodes(node.children);
  }
}

function renderNode(node, depth) {
  const indent = '  '.repeat(depth);
  const text = (node.markdown || node.text || '(empty)').replace(/^-+\s+/, '');
  const prefix = node.finished ? '[x] ' : '';
  const lines = [`${indent}- ${prefix}${text}`];
  for (const child of node.children) {
    lines.push(...renderNode(child, depth + 1));
  }
  return lines;
}

function sanitizeFileName(name) {
  return String(name || 'feishu-mindmap')
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_')
    .replace(/\s+/g, ' ')
    .trim() || 'feishu-mindmap';
}

function toBool(value, defaultValue = false) {
  if (value == null || value === '') return defaultValue;
  const normalized = String(value).trim().toLowerCase();
  if (['1', 'true', 'yes', 'y', 'on'].includes(normalized)) return true;
  if (['0', 'false', 'no', 'n', 'off'].includes(normalized)) return false;
  return defaultValue;
}

export function buildOutputPath(title, explicitOutput) {
  if (explicitOutput) return String(explicitOutput);
  return path.join('/tmp', `${sanitizeFileName(title)}.md`);
}

export async function extractMindMap(page, url) {
  if (url) {
    await page.goto(String(url));
  }

  const extracted = await page.evaluate(`
    (async () => {
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const normalize = (value) => String(value || '')
        .replace(/\\u200b|\\u200c|\\u200d|\\ufeff/g, '')
        .replace(/\\s+/g, ' ')
        .trim();

      const waitForNodes = async () => {
        const startedAt = Date.now();
        while (Date.now() - startedAt < 20000) {
          const count = document.querySelectorAll('div.node[id]').length;
          if (count > 0) return count;
          await sleep(250);
        }
        return 0;
      };

      const inlineToMarkdown = (root) => {
        const render = (node) => {
          if (!node) return '';
          if (node.nodeType === Node.TEXT_NODE) return node.textContent || '';
          if (node.nodeType !== Node.ELEMENT_NODE) return '';

          const el = node;
          const tag = (el.tagName || '').toLowerCase();
          if (tag === 'br') return '\\n';

          const content = Array.from(el.childNodes).map(render).join('');
          if (tag === 'a') {
            const href = el.getAttribute('href') || '';
            const text = normalize(content) || normalize(href);
            if (!href || /^javascript:/i.test(href)) return text;
            return '[' + text + '](' + href + ')';
          }
          return content;
        };

        return normalize(Array.from(root.childNodes).map(render).join(''));
      };

      const count = await waitForNodes();
      if (!count) {
        return { title: '', pageUrl: location.href, nodes: [] };
      }

      const title = normalize(
        document.querySelector('[placeholder="未命名思维笔记"]')?.textContent ||
        document.title.replace(/\\s*-\\s*飞书云文档$/, '')
      );

      const nodes = Array.from(document.querySelectorAll('div.node[id]'))
        .map((el) => {
          const parent = el.parentElement?.closest('div.node[id]');
          const content = el.querySelector(':scope > .node-wrapper .content');
          const rect = el.getBoundingClientRect();
          const text = normalize(content?.textContent || '');
          const markdown = content ? inlineToMarkdown(content) : text;
          return {
            id: el.id,
            parentId: parent?.id || null,
            text,
            markdown,
            finished: el.classList.contains('finished'),
            top: Math.round(rect.top),
            left: Math.round(rect.left)
          };
        })
        .filter((node) => node.text);

      return {
        title,
        pageUrl: location.href,
        nodes
      };
    })()
  `);

  if (!extracted?.nodes?.length) {
    throw new Error('当前页面没有识别到思维笔记节点。请先打开独立飞书思维笔记页面。');
  }

  const nodeMap = new Map();
  for (const node of extracted.nodes) {
    nodeMap.set(node.id, { ...node, children: [] });
  }

  const roots = [];
  for (const node of nodeMap.values()) {
    if (node.parentId && nodeMap.has(node.parentId)) {
      nodeMap.get(node.parentId).children.push(node);
    } else {
      roots.push(node);
    }
  }

  sortNodes(roots);

  return {
    title: extracted.title || 'Feishu Mind Map',
    pageUrl: extracted.pageUrl,
    roots,
    nodeCount: extracted.nodes.length
  };
}

export function buildMarkdown(result, options = {}) {
  const includeFrontmatter = toBool(options.frontmatter, true);
  const includeSource = toBool(options.source, true);
  const lines = [];

  if (includeFrontmatter) {
    lines.push('---');
    lines.push(`title: ${JSON.stringify(result.title)}`);
    lines.push(`source: ${JSON.stringify(result.pageUrl)}`);
    lines.push(`roots: ${result.roots.length}`);
    lines.push(`nodes: ${result.nodeCount}`);
    lines.push(`exported_at: ${JSON.stringify(new Date().toISOString())}`);
    lines.push('---');
    lines.push('');
  }

  lines.push(`# ${result.title}`);
  lines.push('');

  if (includeSource) {
    lines.push(`Source: ${result.pageUrl}`);
    lines.push('');
  }

  for (const root of result.roots) {
    lines.push(...renderNode(root, 0));
  }

  lines.push('');
  return lines.join('\n');
}
