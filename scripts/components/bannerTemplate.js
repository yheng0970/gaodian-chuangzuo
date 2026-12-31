(function (NS) {
  'use strict';

  const { escapeAttr, WECHAT_RENDER_MARKER } = NS.shared;
  const { layoutDotMatrixTextByHeight } = NS.dotMatrixFont;

const BANNER_PIECE_LABELS = { knight: '头图横幅（棋马跳跃）', gift: '头图横幅（礼盒跳跃）' };
const BANNER_W = 1246, BANNER_H = 220;
const LIT_COLOR = '#39FF88', DIM_COLOR = '#17352A', BG_COLOR = '#0B1510';

function knightShapeMarkup(color) {
  return `<path d="M-4,10 L-4,7 C-7,7 -7,3 -7,2 C-7,-1 -4,-3 -4,-3 L-3,-6 C-3,-9 0,-9 0.5,-9 C2.5,-9 2.5,-7 2.5,-7 L2.5,-5 C5,-5 6.3,-2.3 6.3,-1 L6.3,1.5 C6.3,4 3.3,5 3.3,5 L3.3,10 Z" fill="${color}"/><circle cx="-2" cy="-4.2" r="0.8" fill="#0B1510"/>`;
}
function giftShapeMarkupBanner(color) {
  return `<rect x="-7" y="-2" width="14" height="10" rx="1.2" fill="${color}"/><rect x="-8" y="-5.4" width="16" height="4" rx="1.2" fill="${color}"/><rect x="-1.2" y="-5.4" width="2.4" height="12.4" fill="#0B1510" opacity="0.5"/><rect x="-8" y="-4.6" width="16" height="2.4" fill="#0B1510" opacity="0.5"/><path d="M-0.3,-5.4 C-2.6,-7.8 -5.4,-6.6 -4.8,-4.7 Z" fill="${color}"/><path d="M0.3,-5.4 C2.6,-7.8 5.4,-6.6 4.8,-4.7 Z" fill="${color}"/>`;
}
function buildBannerSvg(text, piece) {
  const layout = layoutDotMatrixTextByHeight(text, BANNER_H * 0.3, BANNER_W * 0.74, LIT_COLOR, DIM_COLOR);
  const textX = (BANNER_W - layout.width) / 2;
  const textY = BANNER_H * 0.3 - layout.height / 2;
  const reflectionGap = 8;
  const reflectionY = textY + layout.height * 2 + reflectionGap;
  const pieceShape = piece === 'gift' ? giftShapeMarkupBanner('#E8FFF3') : knightShapeMarkup('#E8FFF3');
  const pieceScale = 4.4;
  const restX = 90, restY = BANNER_H * 0.62;
  const hopKeyTimes = '0;0.16;0.3;0.46;0.64;0.82;1';
  const hopXValues = [0, 170, 320, 520, BANNER_W + 60 - restX, BANNER_W + 60 - restX, 0];
  const hopYValues = [0, -60, 0, -75, -15, -15, 0];
  const hopValues = hopXValues.map((xv, i) => `${xv},${hopYValues[i]}`).join(';');
  const wobbleKeyTimes = '0;0.16;0.3;0.46;0.64;1';
  const wobbleRotate = '0;-18;0;22;8;0';
  const pieceMarkup = `<g transform="translate(${restX},${restY})">
      <g>
        <animateTransform attributeName="transform" type="translate" values="${hopValues}" keyTimes="${hopKeyTimes}" dur="6s" repeatCount="indefinite" calcMode="spline" keySplines="0.3 0 0.7 1;0.3 0 0.7 1;0.3 0 0.7 1;0.3 0 0.7 1;0.3 0 0.7 1;0.3 0 0.7 1" />
        <g>
          <animateTransform attributeName="transform" type="rotate" values="${wobbleRotate}" keyTimes="${wobbleKeyTimes}" dur="6s" repeatCount="indefinite" />
          <g transform="scale(${pieceScale})">${pieceShape}</g>
        </g>
      </g>
    </g>`;
  return `<svg width="${BANNER_W}" height="${BANNER_H}" viewBox="0 0 ${BANNER_W} ${BANNER_H}" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;max-width:${BANNER_W}px;height:auto;">` +
    `<rect width="${BANNER_W}" height="${BANNER_H}" rx="12" fill="${BG_COLOR}"/>` +
    `<g transform="translate(${textX.toFixed(1)},${textY.toFixed(1)})">${layout.svgFragment}</g>` +
    `<g transform="translate(${textX.toFixed(1)},${reflectionY.toFixed(1)}) scale(1,-1)" opacity="0.2">${layout.svgFragment}</g>` +
    pieceMarkup + `</svg>`;
}
function buildBannerSnippet(selectedText, piece) {
  const text = selectedText.replace(/[<>&]/g, '').slice(0, 10);
  const safeText = text || 'MAGI-2';
  return `<div contenteditable="false" data-ar-component="1" data-ar-original="${escapeAttr(selectedText)}" style="margin:12px 0;">${buildBannerSvg(safeText, piece)}${WECHAT_RENDER_MARKER}</div>`;
}

  NS.bannerTemplate = {
    BANNER_PIECE_LABELS, buildBannerSnippet,
  };
})(window.EditorComponents = window.EditorComponents || {});
