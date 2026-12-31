(function (NS) {
  'use strict';

  const { escapeHtml, escapeSvgText, WECHAT_RENDER_MARKER } = NS.shared;

function wrapNoOriginal(inner) { return `<div contenteditable="false" data-ar-component="1" data-ar-original="" style="margin:12px 0;">${inner}</div>`; }

function parseVideoSource(rawInput) {
  const raw = (rawInput || '').trim();
  if (!raw) return null;

  // 1) 直接粘贴的微信视频标签（<iframe class="video_iframe"...> / <mp-common-videosnap...> / <mp-video...>）
  if (/^<(iframe|mp-common-videosnap|mp-video)\b/i.test(raw)) {
    return { kind: 'raw', label: '已嵌入微信视频源码', html: raw };
  }

  // 2) 公众号素材库视频 wxv_ 编号
  const wxvMatch = raw.match(/\b(wxv_[A-Za-z0-9_]+)\b/);
  if (wxvMatch) {
    const mpvid = wxvMatch[1];
    const html =
      `<iframe class="video_iframe rich_pages" data-vidtype="2" data-mpvid="${mpvid}" frameborder="0" scrolling="no" allowfullscreen="" ` +
      `style="display:block;width:100%;height:240px;border:0;background-color:#000000;" ` +
      `src="https://mp.weixin.qq.com/mp/readtemplate?t=pages/video_player_tmpl&amp;action=mpvideo&amp;auto=0&amp;vid=${mpvid}"></iframe>`;
    return { kind: 'wxv', label: `公众号视频 · ${mpvid}`, html };
  }

  // 3) 腾讯视频链接或 11 位 VID
  let vid = '';
  const vidParam = raw.match(/[?&]vid=([a-zA-Z0-9]{11})\b/);
  const qqPath = raw.match(/v\.qq\.com\/.*\/([a-zA-Z0-9]{11})\.html/i);
  const bareVid = raw.match(/^([a-zA-Z0-9]{11})$/);
  if (vidParam) vid = vidParam[1];
  else if (qqPath) vid = qqPath[1];
  else if (bareVid) vid = bareVid[1];

  if (vid) {
    const html =
      `<iframe class="video_iframe rich_pages" data-vidtype="2" frameborder="0" scrolling="no" allowfullscreen="" ` +
      `style="display:block;width:100%;height:240px;border:0;background-color:#000000;" ` +
      `src="https://v.qq.com/iframe/preview.html?width=500&amp;height=375&amp;auto=0&amp;vid=${vid}"></iframe>`;
    return { kind: 'qq', label: `腾讯视频 · ${vid}`, html };
  }

  return null;
}

function buildVideoCardSnippet(camLabel, timecode, videoInput) {
  const mono = 'font-family:ui-monospace,Menlo,Consolas,monospace;';
  const cam = escapeHtml((camLabel || '').trim() || 'CAM A');
  const tc = escapeHtml((timecode || '').trim() || '00:00:00');
  const parsed = parseVideoSource(videoInput);

  // 外层采用双层 <section>：最外层吸收公众号粘贴时的根节点清洗，内层稳住 #0F1115 深色底和圆角；
  // 同时给顶栏、视频槽、底栏各自写死 background-color:#0F1115，防止任一层被洗成白底。
  const topBar =
    `<section data-ar-card-head="1" style="display:flex;cursor:grab;justify-content:space-between;align-items:center;margin:0;padding:0 0 8px 0;background-color:#0F1115;${mono}font-size:11px;letter-spacing:0.5px;line-height:1.4;">` +
      `<span style="color:#F3F4F6;background-color:#0F1115;">${cam}</span>` +
      `<span style="color:#9CA3AF;background-color:#0F1115;">BLIND TEST</span>` +
    `</section>`;

  const videoSlot = parsed
    ? `<section style="margin:0;padding:0;background-color:#0F1115;">` +
        `<div data-ar-preview-only="1" style="margin:0 0 6px 0;padding:4px 8px;border-radius:4px;background-color:#1F2937;color:#93C5FD;font-size:11px;${mono}">🎬 ${escapeHtml(parsed.label)}（复制/同步时自动隐藏此提示条）</div>` +
        parsed.html +
      `</section>`
    : `<section style="margin:0;padding:0;background-color:#0F1115;">` +
        `<p style="margin:0;padding:28px 0;text-align:center;color:#6B7280;background-color:#0F1115;font-size:12px;line-height:1.5;">选中本行文字 → 粘贴/插入视频替换</p>` +
      `</section>`;

  const bottomBar =
    `<section style="display:flex;justify-content:space-between;align-items:center;margin:0;padding:8px 0 0 0;background-color:#0F1115;${mono}font-size:11px;letter-spacing:0.5px;line-height:1.4;">` +
      `<span style="color:#F3F4F6;background-color:#0F1115;">TC ${tc}</span>` +
      `<span style="color:#9CA3AF;background-color:#0F1115;">LUT · REC709</span>` +
    `</section>`;

  return (
    `<section data-ar-component="1" data-ar-original="" style="margin:12px 0;padding:0;">` +
      `<section data-no-dark style="margin:0;padding:10px 12px;background-color:#0F1115;border-radius:8px;box-sizing:border-box;">` +
        topBar + videoSlot + bottomBar +
      `</section>` +
      WECHAT_RENDER_MARKER +
    `</section>`
  );
}

const GREEN = '#0DA77D', MUTED = '#9CA3AF';
const DEFAULT_TIMELINE_ROWS = [
  { date: '2025年5月', model: 'GPT-4', desc: '示例说明文字（整体已重写为SVG，之后改内容需撤回重插）' },
  { date: '2026年11月', model: 'MAGI-2', desc: '示例说明文字，最后一行自动显示为绿色当前进度', current: true },
];
const TIMELINE_WIDTH = 600, ROW_HEIGHT = 64, HEADER_HEIGHT = 40, PADDING = 18;

function dotMarkup(cx, cy, current) {
  if (!current) {
    return `<circle cx="${cx}" cy="${cy}" r="6" fill="none" stroke="#6B7280" stroke-width="1.3"/><path d="M${cx-2.8} ${cy+0.2} L${cx-0.8} ${cy+2.2} L${cx+2.8} ${cy-2}" fill="none" stroke="#6B7280" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  return `<circle cx="${cx}" cy="${cy}" r="7" fill="${GREEN}" opacity="1"><animate attributeName="opacity" values="1;0.55;1" dur="1.8s" repeatCount="indefinite" /></circle>`;
}
function timelineRowMarkup(row, index) {
  const rowY = HEADER_HEIGHT + PADDING + index * ROW_HEIGHT;
  const dotCx = PADDING + 6, dotCy = rowY + 6;
  const textX = PADDING + 24;
  const statusColor = row.current ? GREEN : MUTED;
  const statusLabel = row.current ? `DONE→NOW · ${row.date}` : `DONE · ${row.date}`;
  return `${dotMarkup(dotCx, dotCy, Boolean(row.current))}` +
    `<text x="${textX}" y="${rowY-4}" font-size="11" letter-spacing="0.5" fill="${statusColor}"><tspan leaf="">${escapeSvgText(statusLabel)}</tspan></text>` +
    `<text x="${textX}" y="${rowY+14}" font-size="14" font-weight="700" fill="#F9FAFB"><tspan leaf="">${escapeSvgText(row.model)}</tspan></text>` +
    `<text x="${textX}" y="${rowY+30}" font-size="12" fill="${MUTED}"><tspan leaf="">${escapeSvgText(row.desc)}</tspan></text>`;
}
function buildTimelineSnippet() {
  const rows = DEFAULT_TIMELINE_ROWS;
  const height = HEADER_HEIGHT + PADDING * 1.4 + rows.length * ROW_HEIGHT;
  const lineX = PADDING + 6;
  const lineTop = HEADER_HEIGHT + 6;
  const lineBottom = height - PADDING * 0.6;
  const rowsMarkup = rows.map((row, i) => timelineRowMarkup(row, i)).join('');
  const svg = `<svg width="${TIMELINE_WIDTH}" height="${height}" viewBox="0 0 ${TIMELINE_WIDTH} ${height}" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:${TIMELINE_WIDTH}px;height:auto;">` +
    `<rect width="${TIMELINE_WIDTH}" height="${height}" rx="10" fill="#111827"/>` +
    `<text x="${PADDING+24}" y="${HEADER_HEIGHT*0.6}" font-size="13" font-weight="700" fill="#F9FAFB"><tspan leaf="">时间 · 模型 · 押的「非共识」</tspan></text>` +
    `<text x="${TIMELINE_WIDTH-PADDING}" y="${HEADER_HEIGHT*0.6}" text-anchor="end" font-size="10" letter-spacing="1.5" fill="${MUTED}"><tspan leaf="">STATUS</tspan></text>` +
    `<line x1="${lineX}" y1="${lineTop}" x2="${lineX}" y2="${lineBottom}" stroke="#374151" stroke-width="1"/>` +
    rowsMarkup + `</svg>`;
  return wrapNoOriginal(svg + WECHAT_RENDER_MARKER);
}

function sunsetLineSvg(color) {
  return `<svg width="240" height="21" viewBox="0 0 240 21" style="display:inline-block;vertical-align:middle;"><line x1="0" y1="14" x2="92" y2="14" stroke="${color}" stroke-width="1" opacity="0.6"/><path d="M98 14 A22 22 0 0 1 142 14" fill="none" stroke="${color}" stroke-width="1" opacity="0.9"/><line x1="98" y1="14" x2="142" y2="14" stroke="${color}" stroke-width="1" opacity="0.6"/><line x1="148" y1="14" x2="240" y2="14" stroke="${color}" stroke-width="1" opacity="0.6"/></svg>`;
}
function buildEndMarkSnippet() {
  const muted = '#9CA3AF';
  const inner = `<div style="display:flex;flex-direction:column;align-items:center;gap:10px;margin:8px 0;">
    <span style="font-family:Georgia,'Times New Roman',serif;font-size:11px;font-style:italic;color:${muted};letter-spacing:2px;">/// END</span>
    ${sunsetLineSvg('#E5E7EB')}
  </div>`;
  return wrapNoOriginal(inner);
}


function buildQuoteBlockSnippet(text) {
  const safe = escapeHtml((text || '').trim() || '在这里输入引用内容…');
  return (
    `<section data-ar-component="1" data-ar-original="" style="margin:14px 0;padding:0;">` +
      `<section style="margin:0;padding:10px 14px;border-left:3px solid #2563eb;background-color:#f8fafc;border-radius:0 6px 6px 0;color:#374151;font-size:15px;line-height:1.75;">` +
        `<p style="margin:0;">${safe}</p>` +
      `</section>` +
    `</section>`
  );
}

function buildCalloutBoxSnippet(text) {
  const safe = escapeHtml((text || '').trim() || '💡 重点提示：在这里输入卡片正文…');
  return (
    `<section data-ar-component="1" data-ar-original="" style="margin:14px 0;padding:0;">` +
      `<section style="margin:0;padding:12px 14px;border:1px solid #bfdbfe;background-color:#eff6ff;border-radius:8px;color:#1e3a8a;font-size:15px;line-height:1.75;box-sizing:border-box;">` +
        `<p style="margin:0;">${safe}</p>` +
      `</section>` +
    `</section>`
  );
}

function buildDividerSnippet() {
  return (
    `<section data-ar-component="1" data-ar-original="" contenteditable="false" style="margin:18px 0;padding:0;">` +
      `<section style="height:1px;background-color:#e5e7eb;margin:0;padding:0;"></section>` +
    `</section>`
  );
}

function buildHeadingBlockSnippet(level, text) {
  const safe = escapeHtml((text || '').trim() || (level === 1 ? '一级大标题' : level === 2 ? '二级小标题' : '三级小标题'));
  if (level === 1) {
    return `<section data-ar-component="1" data-ar-original="" style="margin:18px 0 10px;padding:0;"><p style="margin:0;font-size:21px;font-weight:700;color:#111827;line-height:1.4;">${safe}</p></section>`;
  }
  if (level === 2) {
    return `<section data-ar-component="1" data-ar-original="" style="margin:16px 0 8px;padding:0;"><p style="margin:0;padding-left:10px;border-left:4px solid #2563eb;font-size:17px;font-weight:700;color:#111827;line-height:1.45;">${safe}</p></section>`;
  }
  return `<section data-ar-component="1" data-ar-original="" style="margin:14px 0 6px;padding:0;"><p style="margin:0;font-size:16px;font-weight:700;color:#1f2937;line-height:1.5;">${safe}</p></section>`;
}


function formatPromptBodyHtml(rawBody) {
  const lines = String(rawBody || '').split(/\r?\n/);
  const blocks = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    // 识别小标题行：以 **...** 包裹，或以 # 开头，或以中文/英文冒号结尾的短标题（如 "影像设定："、"游戏规则："）
    if (/^#{1,3}\s+/.test(line)) {
      const titleText = line.replace(/^#{1,3}\s+/, '');
      blocks.push(`<p style="margin:12px 0 6px 0;padding:0;font-size:14px;font-weight:700;color:#111827;line-height:1.6;">${escapeHtml(titleText)}</p>`);
    } else if (/^\*\*(.+)\*\*$/.test(line)) {
      const titleText = line.replace(/^\*\*(.+)\*\*$/, '$1');
      blocks.push(`<p style="margin:12px 0 6px 0;padding:0;font-size:14px;font-weight:700;color:#111827;line-height:1.6;">${escapeHtml(titleText)}</p>`);
    } else if (line.length <= 28 && /[:：]$/.test(line)) {
      blocks.push(`<p style="margin:12px 0 6px 0;padding:0;font-size:14px;font-weight:700;color:#111827;line-height:1.6;">${escapeHtml(line)}</p>`);
    } else {
      blocks.push(`<p style="margin:0 0 10px 0;padding:0;font-size:14px;color:#374151;line-height:1.75;">${escapeHtml(line)}</p>`);
    }
  }
  if (blocks.length === 0) {
    blocks.push(`<p style="margin:0;padding:0;font-size:14px;color:#374151;line-height:1.75;">在这里输入提示词内容…</p>`);
  }
  return blocks.join('');
}

function buildPromptCardSnippet(title, badge, bodyText, maxHeightPx) {
  const safeBadge = escapeHtml((badge || '').trim() || 'PROMPT');
  const safeTitle = escapeHtml((title || '').trim() || '《山城夜驰》提示词');
  const maxH = Math.max(140, Math.min(600, Number(maxHeightPx) || 280));
  const bodyHtml = formatPromptBodyHtml(bodyText);

  const copyIconSvg =
    `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4B5563" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="display:block;">` +
      `<rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>` +
      `<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>` +
    `</svg>`;

  const header =
    `<section data-ar-card-head="1" style="display:flex;cursor:grab;justify-content:space-between;align-items:center;gap:8px;margin:0;padding:10px 14px;background-color:#CFD4DC;border-bottom:1px solid #B6BDC8;">` +
      `<span style="display:inline-flex;align-items:center;gap:8px;margin:0;padding:0;min-width:0;">` +
        `<span style="display:inline-block;padding:3px 8px;background-color:#1E293B;color:#FFFFFF;border-radius:4px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11px;font-weight:700;letter-spacing:0.8px;line-height:1.2;white-space:nowrap;">${safeBadge}</span>` +
        `<span style="font-size:14px;font-weight:700;color:#111827;line-height:1.4;">${safeTitle}</span>` +
      `</span>` +
      `<span style="display:inline-flex;align-items:center;gap:8px;margin:0;padding:0;white-space:nowrap;">` +
        `<span data-ar-copy-prompt="1" contenteditable="false" title="复制提示词" style="display:inline-flex;align-items:center;justify-content:center;padding:3px;border-radius:4px;cursor:pointer;line-height:0;">${copyIconSvg}</span>` +
        `<span style="display:inline-flex;align-items:center;gap:3px;font-size:12px;color:#4B5563;line-height:1;">` +
          `<span>上下滑动</span>` +
          `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#4B5563" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="display:block;">` +
            `<path d="M12 4v16"></path><path d="M8 8l4-4 4 4"></path><path d="M8 16l4 4 4-4"></path>` +
          `</svg>` +
        `</span>` +
      `</span>` +
    `</section>`;

  const scrollBody =
    `<section data-ar-prompt-scroll="1" style="margin:0;padding:12px 16px 14px 16px;max-height:${maxH}px;overflow-y:auto;-webkit-overflow-scrolling:touch;background-color:#D8DCE2;box-sizing:border-box;">` +
      bodyHtml +
    `</section>`;

  return (
    `<section data-ar-component="1" data-ar-original="" style="margin:14px 0;padding:0;">` +
      `<section data-no-dark style="margin:0;padding:0;background-color:#D8DCE2;border:1px solid #B6BDC8;border-radius:8px;overflow:hidden;box-sizing:border-box;">` +
        header + scrollBody +
      `</section>` +
      WECHAT_RENDER_MARKER +
    `</section>`
  );
}


function buildTableSnippet(rows = 3, cols = 3) {
  const ths = Array.from({ length: cols }, (_, i) =>
    `<th style="border:1px solid #d1d5db;background-color:#f3f4f6;padding:8px 10px;text-align:left;font-weight:600;color:#111827;">列 ${i + 1}</th>`
  ).join('');
  const bodyRows = Array.from({ length: Math.max(1, rows - 1) }, () =>
    `<tr>${Array.from({ length: cols }, () =>
      `<td style="border:1px solid #d1d5db;padding:8px 10px;color:#374151;">内容</td>`
    ).join('')}</tr>`
  ).join('');
  return (
    `<section data-ar-component="1" data-ar-original="" style="margin:14px 0;padding:0;">` +
      `<table style="width:100%;border-collapse:collapse;font-size:14px;line-height:1.6;">` +
        `<thead><tr>${ths}</tr></thead><tbody>${bodyRows}</tbody>` +
      `</table>` +
    `</section>`
  );
}

function buildCodeBlockSnippet(text) {
  const safe = escapeHtml((text || '').trim() || '// 在这里输入代码或命令行');
  return (
    `<section data-ar-component="1" data-ar-original="" data-no-dark style="margin:14px 0;padding:0;">` +
      `<section style="margin:0;padding:12px 14px;background-color:#1e293b;color:#e2e8f0;border-radius:8px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;line-height:1.65;white-space:pre-wrap;word-break:break-word;">${safe}</section>` +
    `</section>`
  );
}

  NS.toolbarComponents = {
    parseVideoSource, buildVideoCardSnippet, buildTimelineSnippet, buildEndMarkSnippet,
    buildQuoteBlockSnippet, buildCalloutBoxSnippet, buildDividerSnippet, buildHeadingBlockSnippet, buildPromptCardSnippet, buildTableSnippet, buildCodeBlockSnippet,
  };
})(window.EditorComponents = window.EditorComponents || {});
