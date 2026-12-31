/**
 * AI 动效生成模块：
 * 1) 内置语义动效合成引擎（无需 API Key，开箱即用，生成 100% 微信兼容的 SMIL SVG 动效）
 * 2) 可选接入 OpenAI 兼容大模型接口（配置后可由大模型直接生成定制 SVG 动效，失败自动兜底本地引擎）
 */
(function (NS) {
  'use strict';

  const { escapeAttr, escapeSvgText, WECHAT_RENDER_MARKER } = NS.shared;

  function detectColor(prompt, fallback) {
    const p = prompt || '';
    if (/红|赤|朱|火焰/.test(p)) return '#EF4444';
    if (/橙|橘/.test(p)) return '#F97316';
    if (/黄|金|闪电|星/.test(p)) return '#F59E0B';
    if (/绿|翠|草/.test(p)) return '#10B981';
    if (/蓝|海|水|冰|科技/.test(p)) return '#2563EB';
    if (/紫|霓虹|赛博/.test(p)) return '#8B5CF6';
    if (/粉|桃/.test(p)) return '#EC4899';
    return fallback || '#EF4444';
  }

  function detectDuration(prompt) {
    const p = prompt || '';
    if (/极快|飞快|瞬间|闪电|一闪/.test(p)) return 1.8;
    if (/快速|迅速|疾驰|飞驰|猛冲/.test(p)) return 2.2;
    if (/慢|缓慢|悠闲|轻柔|舒缓/.test(p)) return 3.6;
    return 2.6;
  }

  function detectSubject(prompt) {
    const p = prompt || '';
    if (/赛车|跑车|F1|汽车|车子|漂移|卡车|轿车/.test(p)) return 'racecar';
    if (/火箭|飞船|航天|升空/.test(p)) return 'rocket';
    if (/闪电|雷电|雷击|劈/.test(p)) return 'lightning';
    if (/飞机|航班|客机|纸飞机/.test(p)) return 'plane';
    if (/烟花|礼花|爆竹|绽放|爆炸/.test(p)) return 'firework';
    if (/流星|星星|星光|彗星/.test(p)) return 'star';
    if (/火焰|烈火|着火|燃烧/.test(p)) return 'flame';
    if (/爱心|心动|喜欢|表白/.test(p)) return 'heart';
    if (/波浪|海浪|水波|水滴/.test(p)) return 'wave';
    return 'streak';
  }

  function detectMotion(prompt, subject) {
    const p = prompt || '';
    if (/跑过|飞过|闪过|冲过|划过|穿过|经过|掠过|开过|驶过|没影|一闪而过|飘过/.test(p)) return 'pass_through';
    if (/起飞|升空|发射|冲天|向上|升起/.test(p)) return 'launch_up';
    if (/砸|掉落|落下|坠落|从天而降/.test(p)) return 'drop_in';
    if (/炸|爆|绽放|散开|四散/.test(p)) return 'burst';
    if (/逐字|依次|打字|一个个|跳动/.test(p)) return 'char_pop';
    if (subject === 'racecar' || subject === 'plane' || subject === 'streak') return 'pass_through';
    if (subject === 'rocket' || subject === 'flame') return 'launch_up';
    if (subject === 'firework' || subject === 'lightning') return 'burst';
    return 'pass_through';
  }

  // 绘制精细向量图形（坐标系：中心在 (0, 0)，宽约 44，高约 28）
  function renderSubjectShape(subject, accentColor) {
    switch (subject) {
      case 'racecar':
        return (
          // 速度尾迹线
          `<line x1="-38" y1="-3" x2="-22" y2="-3" stroke="${accentColor}" stroke-width="1.8" stroke-linecap="round" opacity="0.85"/>` +
          `<line x1="-44" y1="2" x2="-24" y2="2" stroke="#F59E0B" stroke-width="1.5" stroke-linecap="round" opacity="0.75"/>` +
          `<line x1="-34" y1="7" x2="-20" y2="7" stroke="${accentColor}" stroke-width="1.2" stroke-linecap="round" opacity="0.6"/>` +
          // 车身流线 + 尾翼
          `<path d="M-20 4 L-22 -4 L-16 -4 L-14 0 L-4 -6 L8 -6 L16 -1 L22 1 L22 6 L-20 6 Z" fill="${accentColor}"/>` +
          // 座舱玻璃
          `<path d="M-3 -5 L6 -5 L11 -1 L-4 -1 Z" fill="#E0F2FE"/>` +
          // 车头灯高光
          `<circle cx="20" cy="2.5" r="1.6" fill="#FDE047"/>` +
          // 前后轮
          `<circle cx="-11" cy="7" r="4.2" fill="#111827"/><circle cx="-11" cy="7" r="1.8" fill="#9CA3AF"/>` +
          `<circle cx="12" cy="7" r="4.2" fill="#111827"/><circle cx="12" cy="7" r="1.8" fill="#9CA3AF"/>`
        );
      case 'rocket':
        return (
          `<path d="M0 -14 C6 -6 6 4 4 9 H-4 C-6 4 -6 -6 0 -14 Z" fill="#E2E8F0" stroke="#334155" stroke-width="1"/>` +
          `<circle cx="0" cy="-3" r="2.6" fill="#3B82F6"/>` +
          `<path d="M-4 4 L-10 11 L-4 9 Z" fill="${accentColor}"/>` +
          `<path d="M4 4 L10 11 L4 9 Z" fill="${accentColor}"/>` +
          `<path d="M-3 9 L3 9 L0 18 Z" fill="#F97316"/>`
        );
      case 'plane':
        return (
          `<line x1="-34" y1="0" x2="-18" y2="0" stroke="${accentColor}" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.7"/>` +
          `<path d="M-16 0 L18 -2 L22 0 L18 2 L-16 2 Z" fill="${accentColor}"/>` +
          `<path d="M-2 -1 L-8 -11 L-2 -11 L6 -1 Z" fill="${accentColor}" opacity="0.9"/>` +
          `<path d="M-2 1 L-8 11 L-2 11 L6 1 Z" fill="${accentColor}" opacity="0.9"/>` +
          `<path d="M-15 0 L-19 -6 L-14 -6 L-11 0 Z" fill="#1E293B"/>`
        );
      case 'lightning':
        return `<path d="M4 -14 L-8 1 H1 L-4 14 L10 -2 H1 Z" fill="#FACC15" stroke="#EA580C" stroke-width="1"/>`;
      case 'firework':
        return (
          `<circle cx="0" cy="0" r="3" fill="#FDE047"/>` +
          `<line x1="0" y1="0" x2="14" y2="0" stroke="${accentColor}" stroke-width="2" stroke-linecap="round"/>` +
          `<line x1="0" y1="0" x2="-14" y2="0" stroke="${accentColor}" stroke-width="2" stroke-linecap="round"/>` +
          `<line x1="0" y1="0" x2="0" y2="14" stroke="#F59E0B" stroke-width="2" stroke-linecap="round"/>` +
          `<line x1="0" y1="0" x2="0" y2="-14" stroke="#F59E0B" stroke-width="2" stroke-linecap="round"/>` +
          `<line x1="0" y1="0" x2="10" y2="10" stroke="#EC4899" stroke-width="1.8" stroke-linecap="round"/>` +
          `<line x1="0" y1="0" x2="-10" y2="-10" stroke="#EC4899" stroke-width="1.8" stroke-linecap="round"/>` +
          `<line x1="0" y1="0" x2="10" y2="-10" stroke="#38BDF8" stroke-width="1.8" stroke-linecap="round"/>` +
          `<line x1="0" y1="0" x2="-10" y2="10" stroke="#38BDF8" stroke-width="1.8" stroke-linecap="round"/>`
        );
      case 'star':
        return (
          `<line x1="-32" y1="0" x2="-12" y2="0" stroke="#FDE047" stroke-width="2" stroke-linecap="round" opacity="0.8"/>` +
          `<path d="M0 -11 L3 -3 L11 -3 L5 2 L7 10 L0 5 L-7 10 L-5 2 L-11 -3 L-3 -3 Z" fill="#FACC15"/>`
        );
      case 'flame':
        return `<path d="M0 -13 C7 -6 10 2 6 9 C3 13 -3 13 -6 9 C-10 2 -6 -5 0 -13 Z" fill="#F97316"/><path d="M0 -4 C4 0 5 5 2 9 C0 11 -2 11 -3 8 C-5 4 -3 0 0 -4 Z" fill="#FDE047"/>`;
      case 'heart':
        return `<path d="M0 10 C-10 2 -13 -5 -7 -10 C-3 -13 0 -8 0 -8 C0 -8 3 -13 7 -10 C13 -5 10 2 0 10 Z" fill="${accentColor}"/>`;
      case 'wave':
        return `<path d="M-18 2 Q-9 -8 0 2 T18 2" fill="none" stroke="${accentColor}" stroke-width="3" stroke-linecap="round"/><path d="M-14 8 Q-7 0 0 8 T14 8" fill="none" stroke="#38BDF8" stroke-width="2" stroke-linecap="round"/>`;
      default:
        return (
          `<line x1="-30" y1="-4" x2="10" y2="-4" stroke="${accentColor}" stroke-width="2.5" stroke-linecap="round"/>` +
          `<line x1="-22" y1="2" x2="18" y2="2" stroke="#F59E0B" stroke-width="2.5" stroke-linecap="round"/>` +
          `<circle cx="18" cy="2" r="3.5" fill="${accentColor}"/>`
        );
    }
  }

  function buildLocalAiMotionSvg(selectedText, prompt, fontSizePx, textColor) {
    const safeText = (selectedText || '').replace(/[<>&]/g, '').slice(0, 14) || '动效';
    const charCount = Math.max(1, Array.from(safeText).length);
    const fs = Math.round((fontSizePx || 16) * 1.15);
    const w = Math.max(Math.round(fs * 4.5), Math.round(charCount * fs * 1.18 + fs * 1.6));
    const h = Math.max(36, Math.round(fs * 2.1));
    const cy = Math.round(h * 0.66);
    const midY = Math.round(h * 0.5);
    const dur = detectDuration(prompt);
    const subject = detectSubject(prompt);
    const motion = detectMotion(prompt, subject);
    const accent = detectColor(prompt, '#EF4444');
    const resolvedTextColor = textColor || '#111827';
    const shapeScale = Math.max(0.85, Math.min(1.5, h / 38));
    const shapeMarkup = renderSubjectShape(subject, accent);

    if (motion === 'char_pop') {
      const chars = Array.from(safeText);
      const step = fs * 1.06;
      const startX = w / 2 - (step * (chars.length - 1)) / 2;
      const letters = chars.map((ch, i) => {
        const x = startX + i * step;
        const t0 = (0.04 + (i / chars.length) * 0.28).toFixed(3);
        const t1 = (Number(t0) + 0.08).toFixed(3);
        const kt = `0;${t0};${t1};0.85;0.96;1`;
        return (
          `<text x="${x.toFixed(1)}" y="${cy}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${resolvedTextColor}" opacity="0">` +
            `<tspan leaf="">${escapeSvgText(ch)}</tspan>` +
            `<animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="${kt}" dur="${dur}s" repeatCount="indefinite" />` +
            `<animateTransform attributeName="transform" type="translate" values="0,8;0,8;0,-3;0,0;0,0;0,8" keyTimes="${kt}" dur="${dur}s" repeatCount="indefinite" />` +
          `</text>`
        );
      }).join('');
      return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;overflow:hidden;">${letters}</svg>`;
    }

    if (motion === 'launch_up') {
      const startY = h + 18;
      const endY = -22;
      const kt = '0;0.34;0.42;0.88;0.96;1';
      return (
        `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;overflow:hidden;">` +
          `<g opacity="0">` +
            `<g transform="scale(${shapeScale.toFixed(2)})">${shapeMarkup}</g>` +
            `<animateTransform attributeName="transform" type="translate" values="${w/2},${startY};${w/2},${midY};${w/2},${endY};${w/2},${endY};${w/2},${startY};${w/2},${startY}" keyTimes="${kt}" dur="${dur}s" repeatCount="indefinite" />` +
            `<animate attributeName="opacity" values="0;1;0;0;0;0" keyTimes="${kt}" dur="${dur}s" repeatCount="indefinite" />` +
          `</g>` +
          `<text x="${w/2}" y="${cy}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${resolvedTextColor}" opacity="0">` +
            `<tspan leaf="">${escapeSvgText(safeText)}</tspan>` +
            `<animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="${kt}" dur="${dur}s" repeatCount="indefinite" />` +
          `</text>` +
        `</svg>`
      );
    }

    if (motion === 'drop_in') {
      const kt = '0;0.24;0.36;0.88;0.96;1';
      return (
        `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;overflow:hidden;">` +
          `<g opacity="0">` +
            `<g transform="scale(${shapeScale.toFixed(2)})">${shapeMarkup}</g>` +
            `<animateTransform attributeName="transform" type="translate" values="${w/2},-18;${w/2},${midY};${w/2},${midY};${w/2},${midY};${w/2},-18;${w/2},-18" keyTimes="${kt}" dur="${dur}s" repeatCount="indefinite" />` +
            `<animate attributeName="opacity" values="1;1;0;0;0;1" keyTimes="${kt}" dur="${dur}s" repeatCount="indefinite" />` +
          `</g>` +
          `<text x="${w/2}" y="${cy}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${resolvedTextColor}" opacity="0">` +
            `<tspan leaf="">${escapeSvgText(safeText)}</tspan>` +
            `<animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="${kt}" dur="${dur}s" repeatCount="indefinite" />` +
          `</text>` +
        `</svg>`
      );
    }

    if (motion === 'burst') {
      const kt = '0;0.28;0.38;0.88;0.96;1';
      return (
        `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;overflow:hidden;">` +
          `<g transform="translate(${w/2},${midY})">` +
            `<g opacity="1">` +
              `<g transform="scale(${shapeScale.toFixed(2)})">${shapeMarkup}</g>` +
              `<animateTransform attributeName="transform" type="scale" values="0.3;1.35;1.6;1.6;0.3;0.3" keyTimes="${kt}" dur="${dur}s" repeatCount="indefinite" />` +
              `<animate attributeName="opacity" values="0.2;1;0;0;0;0.2" keyTimes="${kt}" dur="${dur}s" repeatCount="indefinite" />` +
            `</g>` +
          `</g>` +
          `<text x="${w/2}" y="${cy}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${resolvedTextColor}" opacity="0">` +
            `<tspan leaf="">${escapeSvgText(safeText)}</tspan>` +
            `<animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="${kt}" dur="${dur}s" repeatCount="indefinite" />` +
          `</text>` +
        `</svg>`
      );
    }

    // 默认：pass_through（物体从左快速飞驰/跑过没影，随后文字清晰显现并保持）
    const startX = -32;
    const midX = Math.round(w * 0.45);
    const endX = w + 46;
    const kt = '0;0.18;0.36;0.42;0.88;0.96;1';
    return (
      `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;overflow:hidden;">` +
        `<g opacity="0">` +
          `<g transform="scale(${shapeScale.toFixed(2)})">${shapeMarkup}</g>` +
          `<animateTransform attributeName="transform" type="translate" values="${startX},${midY};${midX},${midY};${endX},${midY};${endX},${midY};${endX},${midY};${startX},${midY};${startX},${midY}" keyTimes="${kt}" dur="${dur}s" repeatCount="indefinite" calcMode="spline" keySplines="0.2 0 0.8 1;0.4 0 1 1;0 0 1 1;0 0 1 1;0 0 1 1;0 0 1 1" />` +
          `<animate attributeName="opacity" values="0;1;0.9;0;0;0;0" keyTimes="${kt}" dur="${dur}s" repeatCount="indefinite" />` +
        `</g>` +
        `<text x="${w/2}" y="${cy}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${resolvedTextColor}" opacity="0">` +
          `<tspan leaf="">${escapeSvgText(safeText)}</tspan>` +
          `<animate attributeName="opacity" values="0;0;0;1;1;0;0" keyTimes="${kt}" dur="${dur}s" repeatCount="indefinite" />` +
        `</text>` +
      `</svg>`
    );
  }

  function sanitizeGeneratedSvg(rawSvg) {
    const m = String(rawSvg || '').match(/<svg[\s\S]*?<\/svg>/i);
    if (!m) return '';
    const tpl = document.createElement('template');
    tpl.innerHTML = m[0];
    const svg = tpl.content.querySelector('svg');
    if (!svg) return '';
    svg.querySelectorAll('script,foreignObject,iframe,object').forEach(el => el.remove());
    Array.from(svg.querySelectorAll('*')).forEach(el => {
      Array.from(el.attributes).forEach(attr => {
        if (attr.name.toLowerCase().startsWith('on')) el.removeAttribute(attr.name);
      });
      if (el.tagName.toLowerCase() === 'text' && !el.querySelector('tspan[leaf]')) {
        const txt = el.textContent;
        // 仅当 text 直接包含文本且无 tspan 时补上 tspan[leaf] 以兼容公众号
        if (txt && el.children.length === 0) {
          el.textContent = '';
          const tspan = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
          tspan.setAttribute('leaf', '');
          tspan.textContent = txt;
          el.appendChild(tspan);
        }
      }
    });
    return svg.outerHTML;
  }


  function parseTokenDanceRecovery(resp) {
    if (!resp || !resp.headers || typeof resp.headers.get !== 'function') return '';
    const act = (resp.headers.get('TokenDance-Recovery-Action') || '').trim();
    if (act === 'top_up_balance') return '词元跳动账户余额不足，请先充值（原密钥仍然有效）。';
    if (act === 'reauthorize_api_key') return '词元跳动密钥无效、已禁用或已过期，请在 ⚙️ 设置中重新授权。';
    if (act === 'api_key_quota') return '词元跳动已用完当前周期额度，请等待重置或重新授权。';
    return '';
  }

  async function generateAiMotionSvg(selectedText, prompt, fontSizePx, textColor, apiConfig, imageDataUrl) {
    const cfg = apiConfig || {};
    const baseUrl = (cfg.baseUrl || '').trim().replace(/\/+$/, '');
    const apiKey = (cfg.apiKey || '').trim();
    const model = (cfg.model || 'gpt-4o-mini').trim();

    if (baseUrl && apiKey) {
      try {
        const sysPrompt =
          '你是微信公众号 SVG SMIL 动效设计师。请根据用户选中的文字、动效描述（如附带参考图，请参考图中的配色、质感或构图风格），输出一段纯净的 <svg>...</svg> 代码。' +
          '硬性要求：1) 仅输出 <svg> 标签本身，不要 markdown 代码块或解释；2) 只使用 SMIL (<animate> / <animateTransform>)，禁止 <script>、CSS @keyframes、外链图片；' +
          '3) <text> 内必须用 <tspan leaf="">包住文字；4) 尺寸匹配行内文字高度（约 36-48px 高），overflow:hidden，循环播放 repeatCount="indefinite"。';
        const userText = `选中文字：「${selectedText}」\n字号：${Math.round(fontSizePx || 16)}px，文字颜色：${textColor || '#111827'}\n动效要求：${prompt}`;
        const userMsg = imageDataUrl
          ? [{ type: 'text', text: userText }, { type: 'image_url', image_url: { url: imageDataUrl } }]
          : userText;
        const resp = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: Object.assign(
            {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${apiKey}`,
            },
            cfg.appUrl ? { 'X-App-Url': cfg.appUrl.trim() } : {}
          ),
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: sysPrompt },
              { role: 'user', content: userMsg },
            ],
            temperature: 0.7,
          }),
        });
        const recoveryMsg = parseTokenDanceRecovery(resp);
        if (recoveryMsg) {
          return { svg: buildLocalAiMotionSvg(selectedText, prompt, fontSizePx, textColor), engine: 'local', warning: recoveryMsg };
        }
        const data = await resp.json();
        const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
        const cleanSvg = sanitizeGeneratedSvg(content);
        if (cleanSvg) {
          return { svg: cleanSvg, engine: 'llm' };
        }
      } catch (_) {
        // 大模型调用失败时自动回退本地引擎，确保不卡死
      }
    }

    return {
      svg: buildLocalAiMotionSvg(selectedText, prompt, fontSizePx, textColor),
      engine: 'local',
    };
  }

  function wrapAiMotionSnippet(selectedText, svgMarkup) {
    return (
      `<span contenteditable="false" data-ar-component="1" data-ar-original="${escapeAttr(selectedText)}" style="display:inline-block;vertical-align:middle;user-select:none;line-height:0;">` +
        svgMarkup + WECHAT_RENDER_MARKER +
      `</span>`
    );
  }

  NS.aiMotion = {
    buildLocalAiMotionSvg,
    generateAiMotionSvg,
    wrapAiMotionSnippet,
    parseTokenDanceRecovery,
  };
})(window.EditorComponents = window.EditorComponents || {});
