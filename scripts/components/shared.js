/**
 * 组件公共工具：转义与片段常量
 */
(function (NS) {
  'use strict';

  const WECHAT_RENDER_MARKER = '<p style="display:none;"><mp-style-type data-value="10000"/></p>';

  function escapeAttr(text) {
    return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function escapeSvgText(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function escapeHtmlText(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function escapeHtml(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function uid() { return Math.random().toString(36).slice(2, 8); }
  function estimateWidth(charCount, fontSize) { return Math.max(24, Math.round(charCount * fontSize * 1.05 + fontSize)); }
  function resolveColor(baseColor) { return baseColor && baseColor.trim() ? baseColor : '#2563eb'; }

  NS.shared = {
    WECHAT_RENDER_MARKER,
    escapeAttr, escapeSvgText, escapeHtmlText, escapeHtml,
    uid, estimateWidth, resolveColor,
  };
})(window.EditorComponents = window.EditorComponents || {});
