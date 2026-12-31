(function (NS) {
  'use strict';

  const { escapeAttr, escapeSvgText, WECHAT_RENDER_MARKER } = NS.shared;

const CATEGORY_LABELS = {
  birthday: '生日祝福', festival: '节日/恭喜', achievement: '庆祝成就',
  thanks: '感谢/心意', knowledge: '干货/涨知识',
};
const TEMPLATE_CATEGORIES = [
  { key: 'gift', label: '礼物/惊喜' },
  { key: 'birthday', label: '生日祝福' },
  { key: 'festival', label: '节日/恭喜' },
  { key: 'achievement', label: '庆祝成就' },
  { key: 'thanks', label: '感谢/心意' },
  { key: 'knowledge', label: '干货/涨知识' },
];
const DUR = '2.6s';
const KEY_TIMES = '0;0.35;0.45;0.85;0.95;1';
const ICON_OPACITY = '1;1;0;0;1;1';
const TEXT_OPACITY = '0;0;1;1;0;0';
const TEMPLATES = [
  { key: 'gift_box', category: 'gift', label: '礼盒', textColor: '#ef4444', shape: (w, h) => `
      <rect x="${w*0.2}" y="${h*0.42}" width="${w*0.6}" height="${h*0.42}" rx="${w*0.04}" fill="#ef4444"/>
      <rect x="${w*0.2}" y="${h*0.42}" width="${w*0.6}" height="${h*0.12}" fill="#b91c1c"/>
      <rect x="${w*0.46}" y="${h*0.18}" width="${w*0.08}" height="${h*0.66}" fill="#fbbf24"/>
      <path d="M${w*0.5} ${h*0.18} C${w*0.38} ${h*0.02} ${w*0.26} ${h*0.06} ${w*0.34} ${h*0.2} C${w*0.4} ${h*0.28} ${w*0.5} ${h*0.24} ${w*0.5} ${h*0.18} Z" fill="#fbbf24"/>
      <path d="M${w*0.5} ${h*0.18} C${w*0.62} ${h*0.02} ${w*0.74} ${h*0.06} ${w*0.66} ${h*0.2} C${w*0.6} ${h*0.28} ${w*0.5} ${h*0.24} ${w*0.5} ${h*0.18} Z" fill="#fbbf24"/>
  `},
  { key: 'gift_surprise_burst', category: 'gift', label: '惊喜爆点', textColor: '#d946ef', shape: (w, h) => `
      <path d="M${w*0.5} ${h*0.05} L${w*0.58} ${h*0.42} L${w*0.95} ${h*0.5} L${w*0.58} ${h*0.58} L${w*0.5} ${h*0.95} L${w*0.42} ${h*0.58} L${w*0.05} ${h*0.5} L${w*0.42} ${h*0.42} Z" fill="#d946ef"/>
      <circle cx="${w*0.5}" cy="${h*0.5}" r="${w*0.08}" fill="#fde047"/>
  `},
  { key: 'gift_ribbon', category: 'gift', label: '丝带盒', textColor: '#7c3aed', shape: (w, h) => `
      <rect x="${w*0.18}" y="${h*0.42}" width="${w*0.64}" height="${h*0.42}" rx="${w*0.04}" fill="#8b5cf6"/>
      <rect x="${w*0.18}" y="${h*0.6}" width="${w*0.64}" height="${h*0.1}" fill="#fde047"/>
      <rect x="${w*0.44}" y="${h*0.42}" width="${w*0.12}" height="${h*0.42}" fill="#fde047"/>
      <circle cx="${w*0.4}" cy="${h*0.36}" r="${w*0.1}" fill="#7c3aed"/>
      <circle cx="${w*0.6}" cy="${h*0.36}" r="${w*0.1}" fill="#7c3aed"/>
  `},
  { key: 'birthday_cake', category: 'birthday', label: '蛋糕', textColor: '#db2777', shape: (w, h) => `
      <rect x="${w*0.2}" y="${h*0.46}" width="${w*0.6}" height="${h*0.26}" rx="${w*0.03}" fill="#f472b6"/>
      <rect x="${w*0.2}" y="${h*0.38}" width="${w*0.6}" height="${h*0.1}" rx="${w*0.02}" fill="#fb7185"/>
      <rect x="${w*0.46}" y="${h*0.2}" width="${w*0.08}" height="${h*0.18}" fill="#fde68a"/>
      <path d="M${w*0.5} ${h*0.08} C${w*0.42} ${h*0.14} ${w*0.42} ${h*0.18} ${w*0.5} ${h*0.2} C${w*0.58} ${h*0.18} ${w*0.58} ${h*0.14} ${w*0.5} ${h*0.08} Z" fill="#f59e0b"/>
  `},
  { key: 'birthday_balloon', category: 'birthday', label: '气球', textColor: '#e11d48', shape: (w, h) => `
      <ellipse cx="${w*0.5}" cy="${h*0.38}" rx="${w*0.22}" ry="${h*0.28}" fill="#f43f5e"/>
      <path d="M${w*0.46} ${h*0.64} L${w*0.54} ${h*0.64} L${w*0.5} ${h*0.72} Z" fill="#9f1239"/>
      <line x1="${w*0.5}" y1="${h*0.72}" x2="${w*0.5}" y2="${h*0.92}" stroke="#9f1239" stroke-width="${Math.max(1, w*0.02)}"/>
  `},
  { key: 'birthday_candle', category: 'birthday', label: '蜡烛', textColor: '#ea580c', shape: (w, h) => `
      <path d="M${w*0.3} ${h*0.9} L${w*0.7} ${h*0.9} L${w*0.6} ${h*0.5} L${w*0.4} ${h*0.5} Z" fill="#fde68a"/>
      <circle cx="${w*0.5}" cy="${h*0.42}" r="${w*0.22}" fill="#fff7ed"/>
      <rect x="${w*0.46}" y="${h*0.26}" width="${w*0.08}" height="${h*0.18}" fill="#f59e0b"/>
      <path d="M${w*0.5} ${h*0.08} C${w*0.42} ${h*0.16} ${w*0.42} ${h*0.2} ${w*0.5} ${h*0.24} C${w*0.58} ${h*0.2} ${w*0.58} ${h*0.16} ${w*0.5} ${h*0.08} Z" fill="#f97316"/>
  `},
  { key: 'festival_envelope', category: 'festival', label: '红包', textColor: '#dc2626', shape: (w, h) => `
      <rect x="${w*0.22}" y="${h*0.3}" width="${w*0.56}" height="${h*0.44}" rx="${w*0.03}" fill="#dc2626"/>
      <path d="M${w*0.22} ${h*0.3} L${w*0.5} ${h*0.5} L${w*0.78} ${h*0.3} Z" fill="#b91c1c"/>
      <circle cx="${w*0.5}" cy="${h*0.54}" r="${w*0.08}" fill="#fbbf24"/>
  `},
  { key: 'festival_firework', category: 'festival', label: '烟花', textColor: '#ea580c', shape: (w, h) => `
      <circle cx="${w*0.5}" cy="${h*0.5}" r="${w*0.05}" fill="#f59e0b"/>
      <line x1="${w*0.5}" y1="${h*0.5}" x2="${w*0.92}" y2="${h*0.5}" stroke="#f97316" stroke-width="${Math.max(1, w*0.03)}"/>
      <line x1="${w*0.5}" y1="${h*0.5}" x2="${w*0.08}" y2="${h*0.5}" stroke="#f97316" stroke-width="${Math.max(1, w*0.03)}"/>
      <line x1="${w*0.5}" y1="${h*0.5}" x2="${w*0.5}" y2="${h*0.08}" stroke="#f97316" stroke-width="${Math.max(1, w*0.03)}"/>
      <line x1="${w*0.5}" y1="${h*0.5}" x2="${w*0.5}" y2="${h*0.92}" stroke="#f97316" stroke-width="${Math.max(1, w*0.03)}"/>
      <line x1="${w*0.5}" y1="${h*0.5}" x2="${w*0.8}" y2="${h*0.2}" stroke="#fbbf24" stroke-width="${Math.max(1, w*0.03)}"/>
      <line x1="${w*0.5}" y1="${h*0.5}" x2="${w*0.2}" y2="${h*0.2}" stroke="#fbbf24" stroke-width="${Math.max(1, w*0.03)}"/>
      <line x1="${w*0.5}" y1="${h*0.5}" x2="${w*0.8}" y2="${h*0.8}" stroke="#fbbf24" stroke-width="${Math.max(1, w*0.03)}"/>
      <line x1="${w*0.5}" y1="${h*0.5}" x2="${w*0.2}" y2="${h*0.8}" stroke="#fbbf24" stroke-width="${Math.max(1, w*0.03)}"/>
  `},
  { key: 'festival_lantern', category: 'festival', label: '灯笼', textColor: '#dc2626', shape: (w, h) => `
      <rect x="${w*0.42}" y="${h*0.1}" width="${w*0.16}" height="${h*0.08}" fill="#b91c1c"/>
      <ellipse cx="${w*0.5}" cy="${h*0.48}" rx="${w*0.26}" ry="${h*0.3}" fill="#dc2626"/>
      <rect x="${w*0.42}" y="${h*0.76}" width="${w*0.16}" height="${h*0.08}" fill="#b91c1c"/>
      <line x1="${w*0.5}" y1="${h*0.84}" x2="${w*0.5}" y2="${h*0.96}" stroke="#fbbf24" stroke-width="${Math.max(1, w*0.025)}"/>
  `},
  { key: 'festival_fu', category: 'festival', label: '福字牌', textColor: '#b91c1c', shape: (w, h) => `
      <circle cx="${w*0.5}" cy="${h*0.5}" r="${w*0.38}" fill="#fbbf24"/>
      <rect x="${w*0.38}" y="${h*0.38}" width="${w*0.24}" height="${h*0.24}" fill="#fff7ed"/>
      <circle cx="${w*0.5}" cy="${h*0.12}" r="${w*0.04}" fill="#dc2626"/>
      <circle cx="${w*0.5}" cy="${h*0.88}" r="${w*0.04}" fill="#dc2626"/>
      <circle cx="${w*0.12}" cy="${h*0.5}" r="${w*0.04}" fill="#dc2626"/>
      <circle cx="${w*0.88}" cy="${h*0.5}" r="${w*0.04}" fill="#dc2626"/>
  `},
  { key: 'achievement_trophy', category: 'achievement', label: '奖杯', textColor: '#b45309', shape: (w, h) => `
      <path d="M${w*0.39} ${h*0.2} h${w*0.22} v${h*0.14} c0 ${h*0.1} -${w*0.06} ${h*0.16} -${w*0.11} ${h*0.16} s-${w*0.11} -${h*0.06} -${w*0.11} -${h*0.16} Z" fill="#fbbf24"/>
      <path d="M${w*0.39} ${h*0.24} c-${w*0.09} 0 -${w*0.09} ${h*0.16} 0 ${h*0.16}" stroke="#f59e0b" stroke-width="${Math.max(1, w*0.04)}" fill="none"/>
      <path d="M${w*0.61} ${h*0.24} c${w*0.09} 0 ${w*0.09} ${h*0.16} 0 ${h*0.16}" stroke="#f59e0b" stroke-width="${Math.max(1, w*0.04)}" fill="none"/>
      <rect x="${w*0.44}" y="${h*0.5}" width="${w*0.12}" height="${h*0.08}" fill="#f59e0b"/>
      <rect x="${w*0.36}" y="${h*0.58}" width="${w*0.28}" height="${h*0.08}" rx="${w*0.02}" fill="#d97706"/>
  `},
  { key: 'achievement_medal', category: 'achievement', label: '奖牌', textColor: '#b45309', shape: (w, h) => `
      <path d="M${w*0.36} ${h*0.1} L${w*0.5} ${h*0.46} L${w*0.2} ${h*0.4} Z" fill="#f87171"/>
      <path d="M${w*0.64} ${h*0.1} L${w*0.5} ${h*0.46} L${w*0.8} ${h*0.4} Z" fill="#60a5fa"/>
      <circle cx="${w*0.5}" cy="${h*0.62}" r="${w*0.26}" fill="#fbbf24"/>
      <circle cx="${w*0.5}" cy="${h*0.62}" r="${w*0.14}" fill="#fde68a"/>
  `},
  { key: 'achievement_flag', category: 'achievement', label: '旗帜', textColor: '#15803d', shape: (w, h) => `
      <rect x="${w*0.3}" y="${h*0.1}" width="${w*0.06}" height="${h*0.82}" fill="#78716c"/>
      <path d="M${w*0.36} ${h*0.14} L${w*0.82} ${h*0.28} L${w*0.36} ${h*0.42} Z" fill="#22c55e"/>
  `},
  { key: 'thanks_heart', category: 'thanks', label: '爱心', textColor: '#ef4444', shape: (w, h) => `
      <path d="M${w*0.5} ${h*0.82} C${w*0.2} ${h*0.56} ${w*0.1} ${h*0.34} ${w*0.3} ${h*0.26} C${w*0.42} ${h*0.2} ${w*0.5} ${h*0.32} ${w*0.5} ${h*0.32} C${w*0.5} ${h*0.32} ${w*0.58} ${h*0.2} ${w*0.7} ${h*0.26} C${w*0.9} ${h*0.34} ${w*0.8} ${h*0.56} ${w*0.5} ${h*0.82} Z" fill="#ef4444"/>
  `},
  { key: 'thanks_bouquet', category: 'thanks', label: '花束', textColor: '#be185d', shape: (w, h) => `
      <path d="M${w*0.5} ${h*0.92} L${w*0.3} ${h*0.5} L${w*0.7} ${h*0.5} Z" fill="#dcfce7"/>
      <line x1="${w*0.5}" y1="${h*0.9}" x2="${w*0.4}" y2="${h*0.5}" stroke="#15803d" stroke-width="${Math.max(1, w*0.02)}"/>
      <line x1="${w*0.5}" y1="${h*0.9}" x2="${w*0.5}" y2="${h*0.46}" stroke="#15803d" stroke-width="${Math.max(1, w*0.02)}"/>
      <line x1="${w*0.5}" y1="${h*0.9}" x2="${w*0.6}" y2="${h*0.5}" stroke="#15803d" stroke-width="${Math.max(1, w*0.02)}"/>
      <circle cx="${w*0.4}" cy="${h*0.42}" r="${w*0.1}" fill="#f472b6"/>
      <circle cx="${w*0.5}" cy="${h*0.34}" r="${w*0.1}" fill="#fbbf24"/>
      <circle cx="${w*0.6}" cy="${h*0.42}" r="${w*0.1}" fill="#a78bfa"/>
  `},
  { key: 'thanks_handshake', category: 'thanks', label: '握手', textColor: '#0369a1', shape: (w, h) => `
      <path d="M${w*0.06} ${h*0.42} L${w*0.4} ${h*0.42} L${w*0.46} ${h*0.58} L${w*0.1} ${h*0.58} Z" fill="#fca5a5"/>
      <path d="M${w*0.94} ${h*0.42} L${w*0.6} ${h*0.42} L${w*0.54} ${h*0.58} L${w*0.9} ${h*0.58} Z" fill="#93c5fd"/>
      <circle cx="${w*0.5}" cy="${h*0.5}" r="${w*0.12}" fill="#f1f5f9"/>
  `},
  { key: 'knowledge_bulb', category: 'knowledge', label: '灯泡', textColor: '#ca8a04', shape: (w, h) => `
      <circle cx="${w*0.5}" cy="${h*0.4}" r="${w*0.24}" fill="#fde047"/>
      <rect x="${w*0.4}" y="${h*0.62}" width="${w*0.2}" height="${h*0.12}" rx="${w*0.02}" fill="#a8a29e"/>
      <rect x="${w*0.42}" y="${h*0.74}" width="${w*0.16}" height="${h*0.06}" fill="#78716c"/>
      <line x1="${w*0.5}" y1="${h*0.02}" x2="${w*0.5}" y2="${h*0.1}" stroke="#facc15" stroke-width="${Math.max(1, w*0.035)}"/>
      <line x1="${w*0.22}" y1="${h*0.16}" x2="${w*0.3}" y2="${h*0.22}" stroke="#facc15" stroke-width="${Math.max(1, w*0.035)}"/>
      <line x1="${w*0.78}" y1="${h*0.16}" x2="${w*0.7}" y2="${h*0.22}" stroke="#facc15" stroke-width="${Math.max(1, w*0.035)}"/>
  `},
  { key: 'knowledge_book', category: 'knowledge', label: '书本', textColor: '#1d4ed8', shape: (w, h) => `
      <path d="M${w*0.5} ${h*0.24} C${w*0.38} ${h*0.18} ${w*0.18} ${h*0.18} ${w*0.1} ${h*0.22} V${h*0.74} C${w*0.18} ${h*0.7} ${w*0.38} ${h*0.7} ${w*0.5} ${h*0.76} Z" fill="#60a5fa"/>
      <path d="M${w*0.5} ${h*0.24} C${w*0.62} ${h*0.18} ${w*0.82} ${h*0.18} ${w*0.9} ${h*0.22} V${h*0.74} C${w*0.82} ${h*0.7} ${w*0.62} ${h*0.7} ${w*0.5} ${h*0.76} Z" fill="#3b82f6"/>
      <line x1="${w*0.5}" y1="${h*0.24}" x2="${w*0.5}" y2="${h*0.76}" stroke="#1e3a8a" stroke-width="${Math.max(1, w*0.02)}"/>
  `},
  { key: 'knowledge_rocket', category: 'knowledge', label: '火箭', textColor: '#dc2626', shape: (w, h) => `
      <path d="M${w*0.5} ${h*0.06} C${w*0.64} ${h*0.24} ${w*0.64} ${h*0.5} ${w*0.6} ${h*0.64} H${w*0.4} C${w*0.36} ${h*0.5} ${w*0.36} ${h*0.24} ${w*0.5} ${h*0.06} Z" fill="#e2e8f0"/>
      <circle cx="${w*0.5}" cy="${h*0.32}" r="${w*0.08}" fill="#3b82f6"/>
      <path d="M${w*0.4} ${h*0.56} L${w*0.26} ${h*0.72} L${w*0.4} ${h*0.68} Z" fill="#dc2626"/>
      <path d="M${w*0.6} ${h*0.56} L${w*0.74} ${h*0.72} L${w*0.6} ${h*0.68} Z" fill="#dc2626"/>
      <path d="M${w*0.42} ${h*0.64} L${w*0.58} ${h*0.64} L${w*0.5} ${h*0.92} Z" fill="#f97316"/>
  `},
  { key: 'knowledge_cap', category: 'knowledge', label: '学士帽', textColor: '#1e293b', shape: (w, h) => `
      <path d="M${w*0.5} ${h*0.68} C${w*0.34} ${h*0.68} ${w*0.22} ${h*0.62} ${w*0.22} ${h*0.56} C${w*0.22} ${h*0.5} ${w*0.34} ${h*0.44} ${w*0.5} ${h*0.44} C${w*0.66} ${h*0.44} ${w*0.78} ${h*0.5} ${w*0.78} ${h*0.56} C${w*0.78} ${h*0.62} ${w*0.66} ${h*0.68} ${w*0.5} ${h*0.68} Z" fill="#334155"/>
      <path d="M${w*0.5} ${h*0.24} L${w*0.92} ${h*0.44} L${w*0.5} ${h*0.64} L${w*0.08} ${h*0.44} Z" fill="#1e293b"/>
      <line x1="${w*0.78}" y1="${h*0.46}" x2="${w*0.78}" y2="${h*0.7}" stroke="#facc15" stroke-width="${Math.max(1, w*0.02)}"/>
      <circle cx="${w*0.78}" cy="${h*0.74}" r="${w*0.04}" fill="#facc15"/>
  `},
];
const TEMPLATE_BY_KEY = {};
TEMPLATES.forEach(t => { TEMPLATE_BY_KEY[t.key] = t; });

function fontSizeForBanner(text) {
  const len = text.length;
  if (len <= 4) return 30;
  if (len <= 6) return 24;
  if (len <= 8) return 18;
  return 14;
}

function buildInlineTemplateSnippet(templateKey, selectedText, fontSizePx, textColor) {
  const def = TEMPLATE_BY_KEY[templateKey];
  if (!def) return '';
  const safeText = selectedText.replace(/[<>&]/g, '').slice(0, 12) || def.label;
  const charCount = Math.max(1, safeText.length);
  const resolvedTextColor = textColor || def.textColor;
  const textFontSize = Math.round(fontSizePx * 1.15);
  const estimatedTextWidth = textFontSize * charCount * 1.05 + textFontSize * 0.5;
  const minIconSize = Math.max(18, Math.round(fontSizePx * 1.6));
  const size = Math.max(minIconSize, Math.round(estimatedTextWidth));
  const shapeMarkup = def.shape(size, size);
  return `<span contenteditable="false" data-ar-component="1" data-ar-original="${escapeAttr(selectedText)}" style="display:inline-block;vertical-align:middle;user-select:none;line-height:0;">` +
    `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg" style="display:block">` +
    `<g opacity="1">${shapeMarkup}` +
    `<animate attributeName="opacity" values="${ICON_OPACITY}" keyTimes="${KEY_TIMES}" dur="${DUR}" repeatCount="indefinite" /></g>` +
    `<text x="${size/2}" y="${size*0.62}" text-anchor="middle" font-size="${textFontSize}" font-weight="700" fill="${resolvedTextColor}" opacity="0"><tspan leaf="">${escapeSvgText(safeText)}</tspan>` +
    `<animate attributeName="opacity" values="${TEXT_OPACITY}" keyTimes="${KEY_TIMES}" dur="${DUR}" repeatCount="indefinite" /></text>` +
    `</svg>${WECHAT_RENDER_MARKER}</span>`;
}

function buildGiftSurpriseSnippet(textColor) {
  const def = TEMPLATE_BY_KEY['gift_box'];
  const safeText = '惊喜';
  const fontSize = fontSizeForBanner(safeText);
  const shapeMarkup = def.shape(140, 84);
  const resolvedTextColor = textColor || def.textColor;
  return `<span contenteditable="false" data-ar-component="1" data-ar-original="" style="display:inline-block;vertical-align:middle;user-select:none;line-height:0;">` +
    `<svg width="140" height="84" viewBox="0 0 140 84" xmlns="http://www.w3.org/2000/svg" style="display:block">` +
    `<g opacity="1">${shapeMarkup}` +
    `<animate attributeName="opacity" values="${ICON_OPACITY}" keyTimes="${KEY_TIMES}" dur="${DUR}" repeatCount="indefinite" /></g>` +
    `<text x="70" y="50" text-anchor="middle" font-size="${fontSize}" font-weight="700" fill="${resolvedTextColor}" opacity="0"><tspan leaf="">${escapeSvgText(safeText)}</tspan>` +
    `<animate attributeName="opacity" values="${TEXT_OPACITY}" keyTimes="${KEY_TIMES}" dur="${DUR}" repeatCount="indefinite" /></text>` +
    `</svg>${WECHAT_RENDER_MARKER}</span>&nbsp;`;
}

  NS.templates = {
    CATEGORY_LABELS, TEMPLATE_CATEGORIES, TEMPLATES,
    fontSizeForBanner, buildInlineTemplateSnippet, buildGiftSurpriseSnippet,
  };
})(window.EditorComponents = window.EditorComponents || {});
