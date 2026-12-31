/**
 * SVG 音乐卡片：点击卡片（或卡片上的唱片）即可播放 / 再点一次暂停。
 *
 * 原理：微信文章里不能跑 JS，播放必须交给微信原生音频组件（<mp-common-mpaudio> / <mpvoice>）。
 * 这里把原生组件塞进 SVG 的 <foreignObject>，用 opacity:0 + transform:scale(80) 把它放大成
 * 一整块「看不见的大按钮」，再用一个内层 <svg> 窗口把可点区域裁到卡片（或唱片）范围。
 * 读者点卡片 → 实际点中的是微信原生播放按钮 → 播放；再点一次 → 暂停。播放状态由微信自己管理。
 *
 * 几何参数取自线上已验证可用的写法（同一篇文章里 8 处完全一致）：
 *   foreignObject 固定 390×393；section 用 transform-origin:362px 112px + scale(80)；
 *   触发窗口的 viewBox 中心固定在 foreignObject 坐标系的 (195, 224)。
 *   该中心映射回音频卡片自身坐标约为 (360, 113) —— 正是微信音频卡片播放按钮所在位置。
 *   所以窗口只要以 (195,224) 为中心、且 viewBox 不要太大，整块窗口就都落在播放按钮上。
 *   窗口的 viewBox 长边限制在 640 以内（对应音频卡片自身约 8px），确保不会溢出播放按钮。
 *
 * 点击反馈（按压回弹 + 唱片外圈描边扫过）用 SMIL 实现，begin="pointerdown;click"。
 * 注意：SMIL 的事件触发依赖事件冒泡，所以触发窗口必须放在带动画的分组内部。
 */
(function (NS) {
  'use strict';

  const { escapeSvgText } = NS.shared;

  const CARD_W = 390;
  const CARD_H = 156;
  const DISC_CX = 80;
  const DISC_CY = 78;
  const DISC_R = 50;
  const RING_R = 57;

  // ---- 触发层几何（勿随意改动，改错会导致点击无反应）----
  const FO_W = 390;
  const FO_H = 393;
  const CARD_ORIGIN_X = 362;
  const CARD_ORIGIN_Y = 112;
  const CARD_SCALE = 80;
  const VIEW_CX = 195;
  const VIEW_CY = 224;
  const VIEW_LONG = 640;

  const TEXT_X = 152;
  const TEXT_RIGHT = 366;
  const TEXT_W = TEXT_RIGHT - TEXT_X;

  const MUSIC_CARD_THEMES = [
    { key: 'cream', label: '奶油', bg: '#FAF7EE', ink: '#201F1C', sub: '#605B51', accent: '#B43C2C', disc: '#2E2422', track: '#E4DDCB', wave: '#4B4B40' },
    { key: 'night', label: '夜幕', bg: '#17181C', ink: '#F2EFE6', sub: '#9A968C', accent: '#E8B04B', disc: '#0C0D10', track: '#2C2E36', wave: '#C9C4B6' },
    { key: 'mint', label: '薄荷', bg: '#EDF5F0', ink: '#17241E', sub: '#5B6E66', accent: '#1F8A6B', disc: '#16302A', track: '#D3E6DB', wave: '#3D5A50' },
    { key: 'berry', label: '莓果', bg: '#FBEEF1', ink: '#2A161B', sub: '#7A5560', accent: '#C83E63', disc: '#3A1B24', track: '#F2D8DE', wave: '#6B4350' },
  ];
  const THEME_BY_KEY = {};
  MUSIC_CARD_THEMES.forEach((t) => { THEME_BY_KEY[t.key] = t; });

  /** 估算文本宽度（SVG 文本不会自动换行，需要自己截断） */
  function estimateTextWidth(text, fontSize) {
    let w = 0;
    for (const ch of String(text || '')) {
      w += /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/.test(ch) ? fontSize : fontSize * 0.56;
    }
    return w;
  }

  function fitText(text, maxWidth, fontSize) {
    const raw = String(text || '').trim();
    if (!raw) return '';
    if (estimateTextWidth(raw, fontSize) <= maxWidth) return raw;
    let out = '';
    for (const ch of raw) {
      if (estimateTextWidth(out + ch, fontSize) > maxWidth - fontSize) break;
      out += ch;
    }
    return out + '…';
  }

  /** 波形条：用固定种子生成，保证每次插入的卡片长得一样 */
  function buildWaveformPath(barCount, spacing, maxH, seed) {
    let s = (seed >>> 0) || 1;
    const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    let d = '';
    for (let i = 0; i < barCount; i++) {
      const envelope = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.37 + seed));
      const h = Math.max(2, maxH * envelope * (0.45 + 0.55 * rand()));
      const x = (i * spacing).toFixed(2);
      const y = (maxH / 2 - h / 2).toFixed(2);
      d += `M${x} ${y}v${h.toFixed(2)}`;
    }
    return d;
  }

  function formatDuration(ms) {
    const total = Math.max(0, Math.round((Number(ms) || 0) / 1000));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  /** 从音频组件代码里读出歌名 / 作者 / 时长，用于自动填表 */
  function parseAudioMeta(code) {
    const src = String(code || '');
    const pick = (name) => {
      const re = new RegExp('\\b' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')', 'i');
      const m = src.match(re);
      return m ? (m[1] !== undefined ? m[1] : m[2]) : '';
    };
    const decode = (v) => String(v || '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&amp;/gi, '&')
      .replace(/\s+/g, ' ')
      .trim();
    const durationMs = parseInt(pick('play_length'), 10) || 0;
    return {
      title: decode(pick('name')),
      artist: decode(pick('author')),
      durationMs,
      durationText: durationMs ? formatDuration(durationMs) : '',
    };
  }

  /**
   * 生成音乐卡片 SVG
   * @param {Object} o
   * @param {string} o.audioCode  微信原生音频组件代码（<mp-common-mpaudio ...>…</mp-common-mpaudio>）
   * @param {string} [o.title]    歌名
   * @param {string} [o.artist]   艺人
   * @param {string} [o.durationText] 时长文案，如 0:04
   * @param {string} [o.hint]     提示语
   * @param {string} [o.themeKey] 主题
   * @param {'card'|'disc'} [o.tapScope] 可点范围：整张卡片 / 只有唱片
   * @param {boolean} [o.preview] 是否附带编辑期可见的触发区域参考框（复制/同步时会被自动去掉）
   */
  function buildMusicCardSvg(o) {
    const opts = o || {};
    const theme = THEME_BY_KEY[opts.themeKey] || MUSIC_CARD_THEMES[0];
    const title = fitText(opts.title, TEXT_W, 21);
    const artist = fitText(opts.artist, TEXT_W, 13.5);
    const durationText = String(opts.durationText || '').trim();
    const hint = fitText(opts.hint || '点击卡片播放 · 再点暂停', TEXT_W - 46, 11.5);
    const code = String(opts.audioCode || '').trim();
    const tapScope = opts.tapScope === 'disc' ? 'disc' : 'card';

    // 触发窗口在卡片坐标系里的位置
    const win = tapScope === 'disc'
      ? { x: DISC_CX - RING_R, y: DISC_CY - RING_R, w: RING_R * 2, h: RING_R * 2 }
      : { x: 0, y: 0, w: CARD_W, h: CARD_H };

    // 触发窗口的 viewBox：以 (195,224) 为中心，宽高比与窗口一致，长边不超过 640
    let vw, vh;
    if (win.w >= win.h) { vw = VIEW_LONG; vh = +(VIEW_LONG * win.h / win.w).toFixed(2); }
    else { vh = VIEW_LONG; vw = +(VIEW_LONG * win.w / win.h).toFixed(2); }
    const viewBox = `${+(VIEW_CX - vw / 2).toFixed(2)} ${+(VIEW_CY - vh / 2).toFixed(2)} ${vw} ${vh}`;

    // 窗口放在「唱片按压回弹」分组内部，坐标要减去唱片中心
    const winX = +(win.x - DISC_CX).toFixed(2);
    const winY = +(win.y - DISC_CY).toFixed(2);

    const triggerLayer = code
      ? `<svg x="${winX}" y="${winY}" width="${win.w}" height="${win.h}" viewBox="${viewBox}" overflow="hidden" pointer-events="all">` +
          `<foreignObject x="0" y="0" width="${FO_W}" height="${FO_H}" style="overflow:hidden;pointer-events:visible;">` +
            `<section xmlns="http://www.w3.org/1999/xhtml" style="margin:0;padding:0;opacity:0;transform-origin:${CARD_ORIGIN_X}px ${CARD_ORIGIN_Y}px;transform:scale(${CARD_SCALE});">` +
              `<section><section nodeleaf="">${code}</section></section>` +
            `</section>` +
          `</foreignObject>` +
        `</svg>`
      : '';

    const waveBarCount = Math.floor(TEXT_W / 2.4);
    const wavePath = buildWaveformPath(waveBarCount, 2.4, 22, 7);
    const WAVE_Y = 95;
    const PROGRESS_Y = 124;

    const previewRect = opts.preview
      ? `<rect data-ar-preview-only="1" x="${win.x}" y="${win.y}" width="${win.w}" height="${win.h}" fill="rgba(239,68,68,0.10)" stroke="#ef4444" stroke-width="1.4" stroke-dasharray="5 4" pointer-events="none"></rect>`
      : '';

    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 ${CARD_W} ${CARD_H}" style="display:block;height:auto;overflow:hidden;" role="img" aria-label="${escapeSvgText(title || '音乐卡片')}">` +
        `<rect width="${CARD_W}" height="${CARD_H}" rx="14" fill="${theme.bg}"></rect>` +
        `<g data-tap-feedback="yes" pointer-events="none" stroke-width="0" stroke-dashoffset="100">` +
          `<animate attributeName="stroke-width" begin="pointerdown;click" dur=".6s" values="0;5;2.4;0" keyTimes="0;.19;.51;1" fill="remove"></animate>` +
          `<animate attributeName="stroke-dashoffset" begin="pointerdown;click" dur=".6s" values="100;0;-100" keyTimes="0;.5;1" fill="remove"></animate>` +
          `<circle cx="${DISC_CX}" cy="${DISC_CY}" r="${RING_R}" fill="none" stroke="${theme.accent}" pathLength="100" stroke-dasharray="100 100"></circle>` +
          `<g transform="translate(${DISC_CX} ${DISC_CY})">` +
            `<g transform="scale(1)">` +
              `<animateTransform attributeName="transform" type="scale" begin="pointerdown;click" dur=".6s" values="1;.945;1.065;1" keyTimes="0;.15;.49;1" fill="remove"></animateTransform>` +
              `<circle r="${DISC_R}" fill="${theme.disc}"></circle>` +
              `<circle r="44" fill="none" stroke="#ffffff" stroke-opacity=".07" stroke-width="1"></circle>` +
              `<circle r="38" fill="none" stroke="#ffffff" stroke-opacity=".06" stroke-width="1"></circle>` +
              `<circle r="32" fill="none" stroke="#ffffff" stroke-opacity=".07" stroke-width="1"></circle>` +
              `<path d="M-34.6 -34.6A49 49 0 0 1 -12 -47.5" fill="none" stroke="#ffffff" stroke-opacity=".16" stroke-width="3" stroke-linecap="round"></path>` +
              `<circle r="18" fill="${theme.accent}"></circle>` +
              `<circle r="18" fill="none" stroke="#000000" stroke-opacity=".16" stroke-width="1"></circle>` +
              `<circle r="11" fill="none" stroke="#ffffff" stroke-opacity=".28" stroke-width=".8"></circle>` +
              `<circle r="3.6" fill="${theme.bg}"></circle>` +
              triggerLayer +
            `</g>` +
          `</g>` +
          (title ? `<text x="${TEXT_X}" y="56" font-size="21" fill="${theme.ink}" font-family="Helvetica Neue,Arial,PingFang SC,sans-serif" font-weight="700" stroke="none"><tspan leaf="">${escapeSvgText(title)}</tspan></text>` : '') +
          (artist ? `<text x="${TEXT_X}" y="78" font-size="13.5" fill="${theme.sub}" font-family="Helvetica Neue,Arial,PingFang SC,sans-serif" font-weight="500" stroke="none"><tspan leaf="">${escapeSvgText(artist)}</tspan></text>` : '') +
          `<g transform="translate(${TEXT_X} ${WAVE_Y})">` +
            `<path d="${wavePath}" fill="none" stroke="${theme.wave}" stroke-width="1.3" stroke-linecap="round" stroke-dashoffset="0"></path>` +
          `</g>` +
          `<path d="M${TEXT_X} ${PROGRESS_Y}H${TEXT_RIGHT}" fill="none" stroke="${theme.track}" stroke-width="3" stroke-linecap="round"></path>` +
          `<path d="M${TEXT_X} ${PROGRESS_Y}H${TEXT_RIGHT}" fill="none" stroke="${theme.accent}" stroke-width="3" stroke-linecap="round" pathLength="100" stroke-dasharray="18 220" stroke-dashoffset="0"></path>` +
          (hint
            ? `<g>` +
                `<animate attributeName="opacity" values=".62;1;.62" begin="0s" dur="2.8s" repeatCount="indefinite"></animate>` +
                `<text x="${TEXT_X}" y="142" font-size="11.5" fill="${theme.sub}" font-family="Helvetica Neue,Arial,PingFang SC,sans-serif" font-weight="500" stroke="none"><tspan leaf="">${escapeSvgText(hint)}</tspan></text>` +
              `</g>`
            : '') +
          (durationText
            ? `<text x="${TEXT_RIGHT}" y="142" font-size="11.5" fill="${theme.sub}" font-family="Helvetica Neue,Arial,PingFang SC,sans-serif" font-weight="500" text-anchor="end" stroke="none"><tspan leaf="">${escapeSvgText(durationText)}</tspan></text>`
            : '') +
        `</g>` +
        previewRect +
      `</svg>`
    );
  }

  NS.musicCard = {
    MUSIC_CARD_THEMES,
    buildMusicCardSvg,
    parseAudioMeta,
    formatDuration,
  };
})(window.EditorComponents = window.EditorComponents || {});
