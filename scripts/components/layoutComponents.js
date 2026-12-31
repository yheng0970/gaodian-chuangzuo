(function (NS) {
  'use strict';

  const { escapeHtmlText, escapeAttr } = NS.shared;

const LAYOUT_CATEGORIES = [
  { key: 'basic', label: '基础样式' },
  { key: 'highlight', label: '高亮背景' },
  { key: 'quote', label: '引用样式' },
  { key: 'color', label: '文字颜色' },
];
const LAYOUT_ITEMS = [
  { key: 'bold', category: 'basic', label: '加粗', shortcut: 'Ctrl/Cmd+B', previewStyle: 'font-weight:700;', buildInner: t => `<strong>${t}</strong>` },
  { key: 'italic', category: 'basic', label: '斜体', shortcut: 'Ctrl/Cmd+I', previewStyle: 'font-style:italic;', buildInner: t => `<em>${t}</em>` },
  { key: 'underline', category: 'basic', label: '下划线', shortcut: 'Ctrl/Cmd+U', previewStyle: 'text-decoration:underline;', buildInner: t => `<span style="text-decoration:underline;">${t}</span>` },
  { key: 'strikethrough', category: 'basic', label: '删除线', shortcut: 'Ctrl/Cmd+Shift+X', previewStyle: 'text-decoration:line-through;', buildInner: t => `<span style="text-decoration:line-through;">${t}</span>` },
  { key: 'highlight_yellow', category: 'highlight', label: '黄色高亮', shortcut: 'Ctrl/Cmd+Shift+H', previewStyle: 'background-color:#fef08a;color:#111;padding:0 2px;', buildInner: t => `<mark style="background-color:#fef08a;padding:0 2px;">${t}</mark>` },
  { key: 'highlight_pink', category: 'highlight', label: '粉色高亮', previewStyle: 'background-color:#fbcfe8;color:#111;padding:0 2px;', buildInner: t => `<mark style="background-color:#fbcfe8;padding:0 2px;">${t}</mark>` },
  { key: 'highlight_green', category: 'highlight', label: '绿色高亮', previewStyle: 'background-color:#bbf7d0;color:#111;padding:0 2px;', buildInner: t => `<mark style="background-color:#bbf7d0;padding:0 2px;">${t}</mark>` },
  { key: 'highlight_blue', category: 'highlight', label: '蓝色高亮', previewStyle: 'background-color:#bfdbfe;color:#111;padding:0 2px;', buildInner: t => `<mark style="background-color:#bfdbfe;padding:0 2px;">${t}</mark>` },
  { key: 'quote_bar', category: 'quote', label: '色条引用', shortcut: 'Ctrl/Cmd+Shift+Q', previewStyle: 'display:inline-block;background-color:#f3f4f6;border-left:3px solid #9ca3af;padding:0 4px;color:#374151;', buildInner: t => `<span style="display:inline-block;background-color:#f3f4f6;border-left:3px solid #9ca3af;padding:2px 10px;border-radius:2px;color:#374151;">${t}</span>` },
  { key: 'quote_soft', category: 'quote', label: '浅底引用', previewStyle: 'display:inline-block;background-color:#eff6ff;padding:0 4px;color:#1e3a8a;border-radius:3px;', buildInner: t => `<span style="display:inline-block;background-color:#eff6ff;padding:2px 10px;border-radius:4px;color:#1e3a8a;">${t}</span>` },
  { key: 'color_red', category: 'color', label: '红色', previewStyle: 'color:#ef4444;font-weight:700;', buildInner: t => `<span style="color:#ef4444;">${t}</span>` },
  { key: 'color_blue', category: 'color', label: '蓝色', previewStyle: 'color:#2563eb;font-weight:700;', buildInner: t => `<span style="color:#2563eb;">${t}</span>` },
  { key: 'color_green', category: 'color', label: '绿色', previewStyle: 'color:#16a34a;font-weight:700;', buildInner: t => `<span style="color:#16a34a;">${t}</span>` },
  { key: 'color_orange', category: 'color', label: '橙色', previewStyle: 'color:#ea580c;font-weight:700;', buildInner: t => `<span style="color:#ea580c;">${t}</span>` },
  { key: 'color_purple', category: 'color', label: '紫色', previewStyle: 'color:#9333ea;font-weight:700;', buildInner: t => `<span style="color:#9333ea;">${t}</span>` },
  { key: 'color_black', category: 'color', label: '黑色', previewStyle: 'color:#111827;font-weight:700;', buildInner: t => `<span style="color:#111827;">${t}</span>` },
];
const LAYOUT_ITEM_BY_KEY = {};
LAYOUT_ITEMS.forEach(item => { LAYOUT_ITEM_BY_KEY[item.key] = item; });

function buildLayoutSnippet(key, selectedText) {
  const item = LAYOUT_ITEM_BY_KEY[key];
  if (!item) return '';
  const text = selectedText.slice(0, 200);
  if (!text) return '';
  const inner = item.buildInner(escapeHtmlText(text));
  return `<span data-ar-component="1" data-ar-original="${escapeAttr(selectedText)}">${inner}</span>`;
}

  NS.layoutComponents = {
    LAYOUT_CATEGORIES, LAYOUT_ITEMS, buildLayoutSnippet,
  };
})(window.EditorComponents = window.EditorComponents || {});
