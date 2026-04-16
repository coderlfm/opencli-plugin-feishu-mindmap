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
  const parts = String(text).split('\n');
  const firstLine = parts.shift() || '(empty)';
  const lines = [`${indent}- ${prefix}${firstLine}`];
  for (const part of parts) {
    lines.push(part ? `${indent}  ${part}` : `${indent}  `);
  }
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

export function createProgressReporter(commandName) {
  return (message) => {
    process.stderr.write(`[feishu-mindmap/${commandName}] ${message}\n`);
  };
}

export function buildOutputPath(title, explicitOutput) {
  if (explicitOutput) return String(explicitOutput);
  return path.join('/tmp', `${sanitizeFileName(title)}.md`);
}

export async function extractMindMap(page, url, options = {}) {
  const progress = typeof options.progress === 'function' ? options.progress : null;

  progress?.('正在打开思维笔记页面...');
  await page.goto(String(url));

  progress?.('正在等待页面中的思维笔记节点加载...');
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

      const flattenDataNodes = (items, acc = new Map()) => {
        for (const item of items || []) {
          const text = normalize((item.text || []).map((part) => part?.text || '').join(''));
          const images = Array.isArray(item.images)
            ? item.images
                .map((image, index) => {
                  const rawUri = image?.uri || '';
                  if (!rawUri) return null;
                  const tokenMatch = rawUri.match(/\\/download\\/all\\/([^/?]+)/);
                  const token = tokenMatch ? tokenMatch[1] : '';
                  return {
                    alt: text || ('image-' + (index + 1)),
                    rawUri,
                    token,
                    url: token
                      ? 'https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/preview/' + token + '?preview_type=16'
                      : new URL(rawUri, location.origin).href
                  };
                })
                .filter(Boolean)
            : [];

          acc.set(item.id, { text, images });
          flattenDataNodes(item.children, acc);
        }
        return acc;
      };

      const getCollabNodes = () => {
        const directNodes = window.DATA?.clientVars?.data?.collab_client_vars?.nodes;
        if (Array.isArray(directNodes) && directNodes.length > 0) {
          return directNodes;
        }

        for (const script of Array.from(document.scripts)) {
          const code = script.textContent || '';
          if (!code.includes('window.DATA =') || !code.includes('"type":"MINDNOTE"')) {
            continue;
          }

          try {
            const sandboxWindow = {};
            Function('window', code + '; return window.DATA;')(sandboxWindow);
            const parsedNodes = sandboxWindow.DATA?.clientVars?.data?.collab_client_vars?.nodes;
            if (Array.isArray(parsedNodes) && parsedNodes.length > 0) {
              return parsedNodes;
            }
          } catch {}
        }

        return [];
      };

      const count = await waitForNodes();
      if (!count) {
        return { title: '', pageUrl: location.href, nodes: [] };
      }

      const title = normalize(
        document.querySelector('[placeholder="未命名思维笔记"]')?.textContent ||
        document.title.replace(/\\s*-\\s*飞书云文档$/, '')
      );

      const dataNodeMap = flattenDataNodes(getCollabNodes());

      const nodes = Array.from(document.querySelectorAll('div.node[id]'))
        .map((el) => {
          const parent = el.parentElement?.closest('div.node[id]');
          const content = el.querySelector(':scope > .node-wrapper .content');
          const rect = el.getBoundingClientRect();
          const dataNode = dataNodeMap.get(el.id) || { text: '', images: [] };
          const domImageUrls = Array.from(el.querySelectorAll('.attach-image-list img, img.attach-img'))
            .map((img) => img.currentSrc || img.getAttribute('src') || '')
            .filter(Boolean);
          const text = normalize(content?.textContent || dataNode.text || '');
          const markdownText = content ? inlineToMarkdown(content) : dataNode.text;
          const imageMarkdown = dataNode.images.map((image, index) => {
            const domUrl = domImageUrls[index] || '';
            const finalUrl = domUrl || image.url;
            return '![' + image.alt + '](' + finalUrl + ')';
          });
          const markdown = [markdownText, ...imageMarkdown].filter(Boolean).join('\\n\\n');
          return {
            id: el.id,
            parentId: parent?.id || null,
            text,
            markdown,
            finished: el.classList.contains('finished'),
            top: Math.round(rect.top),
            left: Math.round(rect.left),
            imageCount: dataNode.images.length
          };
        })
        .filter((node) => node.text || node.imageCount > 0);

      return {
        title,
        pageUrl: location.href,
        nodes
      };
    })()
  `);

  if (!extracted?.nodes?.length) {
    throw new Error('未识别到思维笔记节点。请确认传入的是独立飞书思维笔记页面 URL。');
  }

  progress?.(`已识别 ${extracted.nodes.length} 个节点，正在整理层级结构...`);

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

export function buildMarkdown(result) {
  const lines = [];

  lines.push(`# ${result.title}`);
  lines.push('');

  lines.push(`Source: ${result.pageUrl}`);
  lines.push('');

  for (const root of result.roots) {
    lines.push(...renderNode(root, 0));
  }

  lines.push('');
  return lines.join('\n');
}
