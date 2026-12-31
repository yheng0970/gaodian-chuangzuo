(function (NS) {
  'use strict';

  const { escapeAttr, escapeSvgText, WECHAT_RENDER_MARKER, uid, estimateWidth, resolveColor } = NS.shared;

const TEXT_EFFECT_LABELS = {
  gradient: '渐变色文字', outline: '描边空心文字', glow: '发光霓虹文字（近似效果）',
  letterPop: '逐字跳动', shadow3d: '立体阴影文字',
};
const LOOP_DUR = '3s';
const BREATHE_KEY_TIMES = '0;0.08;0.5;0.92;1';
const BREATHE_VALUES = '0.15;1;1;0.15;0.15';
function wrapSvg(width, height, inner) {
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="display:block">${inner}</svg>`;
}

function buildGradientText(text, fontSize, baseColor) {
  const safe = escapeSvgText(text);
  const width = estimateWidth(text.length, fontSize);
  const height = Math.round(fontSize * 1.4);
  const id = `ar_grad_${uid()}`;
  const inner = `<defs><linearGradient id="${id}" x1="0%" y1="0%" x2="100%" y2="0%">` +
    `<stop offset="0%" stop-color="${baseColor}"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="${baseColor}"/>` +
    `<animate attributeName="x1" values="-100%;100%;-100%" dur="${LOOP_DUR}" repeatCount="indefinite" />` +
    `<animate attributeName="x2" values="0%;200%;0%" dur="${LOOP_DUR}" repeatCount="indefinite" /></linearGradient></defs>` +
    `<text x="${width/2}" y="${height*0.72}" text-anchor="middle" font-size="${fontSize}" font-weight="700" fill="url(#${id})"><tspan leaf="">${safe}</tspan></text>`;
  return wrapSvg(width, height, inner);
}
function buildOutlineText(text, fontSize, baseColor) {
  const safe = escapeSvgText(text);
  const width = estimateWidth(text.length, fontSize);
  const height = Math.round(fontSize * 1.4);
  const strokeWidth = Math.max(1, Math.round(fontSize * 0.04));
  const inner = `<text x="${width/2}" y="${height*0.72}" text-anchor="middle" font-size="${fontSize}" font-weight="700" fill="none" stroke="${baseColor}" stroke-width="${strokeWidth}" opacity="${BREATHE_VALUES.split(';')[0]}">` +
    `<tspan leaf="">${safe}</tspan>` +
    `<animate attributeName="opacity" values="${BREATHE_VALUES}" keyTimes="${BREATHE_KEY_TIMES}" dur="${LOOP_DUR}" repeatCount="indefinite" /></text>`;
  return wrapSvg(width, height, inner);
}
function buildGlowText(text, fontSize, baseColor) {
  const safe = escapeSvgText(text);
  const width = estimateWidth(text.length, fontSize);
  const height = Math.round(fontSize * 1.5);
  const cx = width / 2, cy = height * 0.72;
  const layers = [
    { strokeWidth: Math.round(fontSize * 0.5), base: 0.12, peak: 0.3 },
    { strokeWidth: Math.round(fontSize * 0.3), base: 0.22, peak: 0.45 },
    { strokeWidth: Math.round(fontSize * 0.12), base: 0.35, peak: 0.6 },
  ];
  const glowLayers = layers.map(l =>
    `<text x="${cx}" y="${cy}" text-anchor="middle" font-size="${fontSize}" font-weight="700" fill="none" stroke="${baseColor}" stroke-width="${l.strokeWidth}" opacity="${l.base}">` +
    `<tspan leaf="">${safe}</tspan>` +
    `<animate attributeName="opacity" values="${l.base};${l.peak};${l.base}" dur="1.8s" repeatCount="indefinite" /></text>`
  ).join('');
  const core = `<text x="${cx}" y="${cy}" text-anchor="middle" font-size="${fontSize}" font-weight="700" fill="${baseColor}"><tspan leaf="">${safe}</tspan></text>`;
  return wrapSvg(width, height, glowLayers + core);
}
function buildLetterPopText(text, fontSize, baseColor) {
  const chars = Array.from(text);
  const n = Math.max(1, chars.length);
  const width = estimateWidth(n, fontSize);
  const height = Math.round(fontSize * 1.5);
  const step = fontSize * 1.05;
  const startX = width / 2 - (step * (n - 1)) / 2;
  const cy = height * 0.72;
  const holdEnd = 0.82, fadeEnd = 0.94;
  const letters = chars.map((ch, i) => {
    const x = startX + i * step;
    const appearStart = (0.02 + (i / n) * 0.3).toFixed(3);
    const appearEnd = (Number(appearStart) + 0.05).toFixed(3);
    const opacityKeyTimes = `0;${appearStart};${appearEnd};${holdEnd};${fadeEnd};1`;
    const opacityValues = '0;0;1;1;0;0';
    const scaleKeyTimes = opacityKeyTimes;
    const scaleValues = '0.3;0.3;1.2;1;1;0.3';
    return `<text x="${x}" y="${cy}" text-anchor="middle" font-size="${fontSize}" font-weight="700" fill="${baseColor}" opacity="0">` +
      `<tspan leaf="">${escapeSvgText(ch)}</tspan>` +
      `<animate attributeName="opacity" values="${opacityValues}" keyTimes="${opacityKeyTimes}" dur="${LOOP_DUR}" repeatCount="indefinite" />` +
      `<animateTransform attributeName="transform" type="scale" values="${scaleValues}" keyTimes="${scaleKeyTimes}" dur="${LOOP_DUR}" repeatCount="indefinite" additive="sum" /></text>`;
  }).join('');
  return wrapSvg(width, height, letters);
}
function buildShadow3dText(text, fontSize, baseColor) {
  const safe = escapeSvgText(text);
  const width = estimateWidth(text.length, fontSize);
  const height = Math.round(fontSize * 1.6);
  const cx = width / 2, cy = height * 0.68;
  const offset = Math.max(1, Math.round(fontSize * 0.08));
  const layersN = 4;
  let shadowLayers = '';
  for (let i = layersN; i >= 1; i--) {
    shadowLayers += `<text x="${cx + i*offset*0.4}" y="${cy + i*offset*0.5}" text-anchor="middle" font-size="${fontSize}" font-weight="700" fill="#000000" fill-opacity="0.33"><tspan leaf="">${safe}</tspan></text>`;
  }
  const core = `<text x="${cx}" y="${cy}" text-anchor="middle" font-size="${fontSize}" font-weight="700" fill="${baseColor}"><tspan leaf="">${safe}</tspan></text>`;
  const inner = `<g opacity="${BREATHE_VALUES.split(';')[0]}">${shadowLayers}${core}` +
    `<animate attributeName="opacity" values="${BREATHE_VALUES}" keyTimes="${BREATHE_KEY_TIMES}" dur="${LOOP_DUR}" repeatCount="indefinite" /></g>`;
  return wrapSvg(width, height, inner);
}

function buildTextEffectSnippet(key, selectedText, fontSizePx, baseColor) {
  const text = selectedText.replace(/[<>&]/g, '').slice(0, 14);
  if (!text) return '';
  const color = resolveColor(baseColor);
  const fontSize = Math.round(fontSizePx * 1.1);
  let svg;
  switch (key) {
    case 'gradient': svg = buildGradientText(text, fontSize, color); break;
    case 'outline': svg = buildOutlineText(text, fontSize, color); break;
    case 'glow': svg = buildGlowText(text, fontSize, color); break;
    case 'letterPop': svg = buildLetterPopText(text, fontSize, color); break;
    case 'shadow3d': svg = buildShadow3dText(text, fontSize, color); break;
    default: return '';
  }
  return `<span contenteditable="false" data-ar-component="1" data-ar-original="${escapeAttr(selectedText)}" style="display:inline-block;vertical-align:middle;user-select:none;line-height:0;">${svg}${WECHAT_RENDER_MARKER}</span>`;
}

  NS.textEffects = {
    TEXT_EFFECT_LABELS, buildTextEffectSnippet,
  };
})(window.EditorComponents = window.EditorComponents || {});
