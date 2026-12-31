#!/usr/bin/env node
/**
 * 微信公众号草稿箱 API 本地同步服务（零依赖，需 Node.js 18+）
 *
 * 1) 双击根目录的「启动搞点创作.vbs」(Windows 静默无黑框) 或「启动搞点创作.command」(macOS) 即可运行。
 * 2) 首次打开 http://localhost:3456 后，在「☁️ 同步草稿箱」里填一次 AppID / AppSecret 即可自动保存。配置存在系统用户目录下固定位置（~/.liuguangjian-editor/config.json），不随每次解压新版本 zip 的文件夹变化，升级新版本也不用重填。
 * 3) 如需内嵌进 Electron 主进程：const { startServer } = require('./server/wechat-draft-sync'); startServer();
 */
'use strict';

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
// 配置存在系统用户目录下的固定位置，不随解压出来的项目文件夹变化。
// 这样每次拿到新版本 zip、解压到新文件夹，也能自动读到之前保存过的 AppID / AppSecret，不用重新填。
const CONFIG_DIR = path.join(os.homedir(), '.liuguangjian-editor');
const CONFIG_PATH = path.join(CONFIG_DIR, 'config.json');
// 旧版本把配置存在项目文件夹里（server/config.json），这里做一次性迁移，老配置不会丢。
const LEGACY_CONFIG_PATH = path.join(__dirname, 'config.json');

let cachedToken = { token: '', expiresAt: 0 };

function migrateLegacyConfigIfNeeded() {
  try {
    if (!fs.existsSync(CONFIG_PATH) && fs.existsSync(LEGACY_CONFIG_PATH)) {
      fs.mkdirSync(CONFIG_DIR, { recursive: true });
      fs.copyFileSync(LEGACY_CONFIG_PATH, CONFIG_PATH);
    }
  } catch (_) {}
}

function loadConfig() {
  migrateLegacyConfigIfNeeded();
  let fileCfg = {};
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      fileCfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    }
  } catch (_) {}
  return {
    appid: (process.env.WX_APPID || fileCfg.appid || '').trim(),
    appsecret: (process.env.WX_APPSECRET || fileCfg.appsecret || '').trim(),
  };
}

function saveConfig(appid, appsecret) {
  const clean = { appid: String(appid || '').trim(), appsecret: String(appsecret || '').trim() };
  try { fs.mkdirSync(CONFIG_DIR, { recursive: true }); } catch (_) {}
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(clean, null, 2), 'utf8');
  cachedToken = { token: '', expiresAt: 0 };
  return clean;
}

async function getAccessToken(forceRefresh = false) {
  const { appid, appsecret } = loadConfig();
  if (!appid || !appsecret) {
    throw new Error('尚未配置公众号 AppID / AppSecret，请在弹窗里填写并保存。');
  }
  if (!forceRefresh && cachedToken.token && Date.now() < cachedToken.expiresAt - 60_000) {
    return cachedToken.token;
  }
  const resp = await fetch('https://api.weixin.qq.com/cgi-bin/stable_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'client_credential',
      appid,
      secret: appsecret,
      force_refresh: forceRefresh,
    }),
  });
  const data = await resp.json();
  if (!data.access_token) {
    throw new Error(`获取 access_token 失败：${data.errmsg || JSON.stringify(data)}（errcode: ${data.errcode}，请确认已将本机公网 IP 加入公众号 IP 白名单）`);
  }
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in || 7200) * 1000,
  };
  return cachedToken.token;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 10 * 1024 * 1024) {
        reject(new Error('请求体过大'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); }
      catch (_) { reject(new Error('JSON 解析失败')); }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(obj));
}

/**
 * 校验外部网页 URL（仅允许公开 http/https，阻止本机与内网地址）。
 */
function validatePublicHttpUrl(rawUrl) {
  let u;
  try { u = new URL(rawUrl); } catch (_) { return { ok: false, error: '请输入有效的 http:// 或 https:// 网页链接' }; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    return { ok: false, error: '仅支持 http:// 或 https:// 开头的网页链接' };
  }
  const host = (u.hostname || '').toLowerCase();
  if (!host || host === 'localhost' || host === '::1' || /^127\./.test(host)
    || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)
    || /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) || host.endsWith('.local')) {
    return { ok: false, error: '不支持访问本机或内网地址' };
  }
  return { ok: true, url: u };
}

/**
 * 通用网页正文/排版内容提取：
 * - 公众号文章优先走 #js_content 精准提取；
 * - 其它公开网页按优先级提取 <article> / <main> / 常见正文与排版容器 / <body>，
 *   清理 script/style/header/nav/footer 噪音，并把相对图片地址补全为绝对 URL。
 */
function extractGenericWebContent(html, pageUrl) {
  const pick = (re) => {
    const m = html.match(re);
    return m ? String(m[1] || '').replace(/&amp;/g, '&').trim() : '';
  };
  const title = pick(/<meta\s+property=["']og:title["']\s+content=["']([^"']*)["']/i)
    || pick(/<meta\s+name=["']title["']\s+content=["']([^"']*)["']/i)
    || pick(/<title[^>]*>([\s\S]*?)<\/title>/i).replace(/\s+/g, ' ');
  const author = pick(/<meta\s+name=["']author["']\s+content=["']([^"']*)["']/i)
    || pick(/<meta\s+property=["']og:site_name["']\s+content=["']([^"']*)["']/i)
    || (pageUrl ? new URL(pageUrl).hostname : '');

  // 1) 若页面里本身就有 #js_content（如公众号或其镜像页），优先直接取它
  const wx = extractArticleContent(html);
  if (wx.content && wx.content.trim().length > 20) {
    return { title: wx.title || title, author: wx.author || author, content: wx.content };
  }

  // 2) 剥离整页的脚本/样式/注释，保留带行内 style 的 HTML 排版结构与 SVG 动效
  let cleaned = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');

  // 优先找 <article> 或 <main>，否则取 <body>
  let bodyHtml = '';
  const artMatch = cleaned.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  const mainMatch = cleaned.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const bodyMatch = cleaned.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  if (artMatch && artMatch[1].trim().length > 80) bodyHtml = artMatch[1];
  else if (mainMatch && mainMatch[1].trim().length > 80) bodyHtml = mainMatch[1];
  else if (bodyMatch) bodyHtml = bodyMatch[1];
  else bodyHtml = cleaned;

  // 去掉明显的页头导航与页脚区域
  bodyHtml = bodyHtml
    .replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, '')
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, '')
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, '');

  // 补全相对路径图片 URL，避免前端预览/解析裂图
  if (pageUrl) {
    bodyHtml = bodyHtml.replace(/(<img\b[^>]*?\b(?:src|data-src)\s*=\s*["'])([^"']+)(["'])/gi, (all, p1, srcVal, p3) => {
      if (!srcVal || /^(?:data:|https?:|blob:)/i.test(srcVal)) return all;
      try {
        const abs = new URL(srcVal, pageUrl).href;
        return p1 + abs + p3;
      } catch (_) { return all; }
    });
  }

  return { title, author, content: bodyHtml.trim() };
}

/**
 * 从公众号文章整页 HTML 里取出正文容器 #js_content 的 innerHTML。
 * 不用正则硬匹配 </div>（正文里 div 嵌套很多，会截断），
 * 而是数 <div 与 </div> 的配对深度，找到 #js_content 自己的闭合标签。
 */
function extractArticleContent(html) {
  const pick = (re) => {
    const m = html.match(re);
    return m ? String(m[1] || '').trim() : '';
  };
  const title = pick(/<meta\s+property="og:title"\s+content="([^"]*)"/i)
    || pick(/var\s+msg_title\s*=\s*['"]([^'"]*)['"]/);
  const author = pick(/<meta\s+property="og:article:author"\s+content="([^"]*)"/i)
    || pick(/var\s+nickname\s*=\s*['"]([^'"]*)['"]/);

  const start = html.search(/<div[^>]*\bid="js_content"/i);
  if (start < 0) return { title, author, content: '' };
  const openEnd = html.indexOf('>', start);
  if (openEnd < 0) return { title, author, content: '' };

  // 从开标签之后开始数配对深度
  let depth = 1;
  let i = openEnd + 1;
  const tagRe = /<\/?div\b[^>]*>/gi;
  tagRe.lastIndex = i;
  let m;
  let closeAt = -1;
  while ((m = tagRe.exec(html)) !== null) {
    if (m[0][1] === '/') {
      depth--;
      if (depth === 0) { closeAt = m.index; break; }
    } else if (!/\/>\s*$/.test(m[0])) {
      depth++;
    }
  }
  if (closeAt < 0) return { title, author, content: '' };
  return { title, author, content: html.slice(openEnd + 1, closeAt) };
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function serveStatic(req, res) {
  const urlPath = (req.url || '/').split('?')[0];
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const full = path.resolve(ROOT_DIR, rel);
  // 禁止对外暴露 server/config.json 等服务端文件
  if (!full.startsWith(ROOT_DIR) || full.startsWith(path.join(ROOT_DIR, 'server')) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }
  const ext = path.extname(full).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store, no-cache, must-revalidate' });
  fs.createReadStream(full).pipe(res);
}


// ================= 在线更新（检查 GitHub 仓库，原地覆盖，无需重装）=================
// 原理：对比 GitHub 文件树里每个文件的 blob 哈希与本地文件，找出有差异的文件，
//       只下载这些文件并校验哈希后覆盖本地；server/config.json（公众号密钥）与 server/update.json 永不覆盖。
const crypto = require('crypto');
const UPDATE_CFG_PATH = path.join(__dirname, 'update.json');
const UPDATE_SKIP = new Set(['server/config.json', 'server/update.json']);
const UPDATE_SKIP_PREFIX = ['.git/', '.github/', 'node_modules/', '.update-backup/'];

function loadUpdateCfg() {
  try {
    const c = JSON.parse(fs.readFileSync(UPDATE_CFG_PATH, 'utf8'));
    return { repo: String(c.repo || '').trim(), branch: String(c.branch || 'main').trim() || 'main' };
  } catch (_) { return { repo: '', branch: 'main' }; }
}
function saveUpdateCfg(repo, branch) {
  fs.writeFileSync(UPDATE_CFG_PATH, JSON.stringify({ repo, branch: branch || 'main' }, null, 2), 'utf8');
}
function normalizeRepo(input) {
  let r = String(input || '').trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');
  r = r.split('/').slice(0, 2).join('/');
  return /^[\w.-]+\/[\w.-]+$/.test(r) ? r : '';
}
function gitBlobSha(buf) {
  const h = crypto.createHash('sha1');
  h.update('blob ' + buf.length + '\0');
  h.update(buf);
  return h.digest('hex');
}
function sameAsRemote(buf, remoteSha) {
  if (gitBlobSha(buf) === remoteSha) return true;
  // 兼容 Windows 换行（CRLF）与仓库 LF 的差异
  const txt = buf.toString('latin1');
  if (txt.indexOf('\r\n') !== -1) return gitBlobSha(Buffer.from(txt.replace(/\r\n/g, '\n'), 'latin1')) === remoteSha;
  return false;
}
async function ghJson(url) {
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'self-editor-updater', 'Accept': 'application/vnd.github+json' },
    signal: AbortSignal.timeout(20000),
  });
  if (resp.status === 404) throw new Error('找不到该仓库或分支（私有仓库暂不支持）');
  if (resp.status === 403 || resp.status === 429) throw new Error('GitHub 接口访问过于频繁，请稍后再试');
  if (!resp.ok) throw new Error('GitHub 请求失败（HTTP ' + resp.status + '）');
  return resp.json();
}
function safeLocalPath(rel) {
  const full = path.resolve(ROOT_DIR, rel);
  if (full !== ROOT_DIR && !full.startsWith(ROOT_DIR + path.sep)) return null;
  return full;
}

async function checkForUpdate() {
  const cfg = loadUpdateCfg();
  if (!cfg.repo) return { ok: true, configured: false };
  const [commit, tree] = await Promise.all([
    ghJson(`https://api.github.com/repos/${cfg.repo}/commits/${encodeURIComponent(cfg.branch)}`),
    ghJson(`https://api.github.com/repos/${cfg.repo}/git/trees/${encodeURIComponent(cfg.branch)}?recursive=1`),
  ]);
  const changed = [];
  (tree.tree || []).forEach((it) => {
    if (it.type !== 'blob' || !it.path) return;
    if (UPDATE_SKIP.has(it.path) || UPDATE_SKIP_PREFIX.some((pre) => it.path.startsWith(pre))) return;
    if (it.size > 20 * 1024 * 1024) return;
    const full = safeLocalPath(it.path);
    if (!full) return;
    if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) { changed.push({ path: it.path, sha: it.sha, status: 'new' }); return; }
    if (!sameAsRemote(fs.readFileSync(full), it.sha)) changed.push({ path: it.path, sha: it.sha, status: 'modified' });
  });
  return {
    ok: true,
    configured: true,
    repo: cfg.repo,
    branch: cfg.branch,
    hasUpdate: changed.length > 0,
    count: changed.length,
    files: changed.slice(0, 40).map((c) => ({ path: c.path, status: c.status })),
    truncated: Boolean(tree.truncated),
    latest: {
      sha: (commit.sha || '').slice(0, 7),
      fullSha: commit.sha || '',
      message: String((commit.commit && commit.commit.message) || '').split('\n')[0],
      date: (commit.commit && commit.commit.committer && commit.commit.committer.date) || '',
    },
    _changed: changed,
  };
}

async function applyUpdate() {
  const info = await checkForUpdate();
  if (!info.configured) throw new Error('尚未设置更新仓库');
  if (!info.hasUpdate) return { ok: true, updated: 0, restart: false };
  const cfg = loadUpdateCfg();
  const ref = info.latest.fullSha || cfg.branch;
  // 1) 先全部下载并校验，任何一个失败就整体放弃（不会写出半个版本）
  const downloads = [];
  let total = 0;
  for (const c of info._changed) {
    const url = `https://raw.githubusercontent.com/${cfg.repo}/${ref}/${c.path.split('/').map(encodeURIComponent).join('/')}`;
    const resp = await fetch(url, { headers: { 'User-Agent': 'self-editor-updater' }, signal: AbortSignal.timeout(30000) });
    if (!resp.ok) throw new Error(`下载 ${c.path} 失败（HTTP ${resp.status}）`);
    const buf = Buffer.from(await resp.arrayBuffer());
    total += buf.length;
    if (total > 60 * 1024 * 1024) throw new Error('更新内容过大，已中止');
    if (gitBlobSha(buf) !== c.sha) throw new Error(`${c.path} 校验失败，已中止更新`);
    downloads.push({ rel: c.path, buf });
  }
  // 2) 备份被覆盖的旧文件，再原子写入
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupRoot = path.join(ROOT_DIR, '.update-backup', stamp);
  let restart = false;
  for (const d of downloads) {
    const full = safeLocalPath(d.rel);
    if (!full) continue;
    if (fs.existsSync(full) && fs.statSync(full).isFile()) {
      const bk = path.join(backupRoot, d.rel);
      fs.mkdirSync(path.dirname(bk), { recursive: true });
      fs.copyFileSync(full, bk);
    }
    fs.mkdirSync(path.dirname(full), { recursive: true });
    const tmp = full + '.updating';
    fs.writeFileSync(tmp, d.buf);
    fs.renameSync(tmp, full);
    if (d.rel.startsWith('server/')) restart = true;
  }
  return { ok: true, updated: downloads.length, restart, version: info.latest.sha, message: info.latest.message };
}

function relaunchSelf() {
  try {
    const { spawn } = require('child_process');
    const child = spawn(process.execPath, [path.join(__dirname, 'wechat-draft-sync.js')], {
      cwd: ROOT_DIR, detached: true, stdio: 'ignore', windowsHide: true,
    });
    child.unref();
  } catch (_) {}
  setTimeout(() => process.exit(0), 400);
}

function isLocalReq(req) {
  const ra = req.socket.remoteAddress || '';
  return ra === '127.0.0.1' || ra === '::1' || ra === '::ffff:127.0.0.1';
}

// 从一段 HTML 里提取公众号音频组件：新版 <mp-common-mpaudio>，旧版 <mpvoice>
function extractAudioTagsFromHtml(text) {
  const found = [];
  // qqmusic = 公众号后台「音频 → 音乐」插入的 QQ 音乐卡片，同样可以放进 SVG 的 foreignObject 做隐形触发层
  ['mp-common-mpaudio', 'mpvoice', 'qqmusic', 'mp-common-qqmusic'].forEach((nm) => {
    const reClosed = new RegExp('<' + nm + '\\b[^>]*>[\\s\\S]*?<\\/' + nm + '>', 'gi');
    const reSelfClose = new RegExp('<' + nm + '\\b[^>]*\\/>', 'gi');
    let mm;
    while ((mm = reClosed.exec(text)) !== null) found.push(mm[0]);
    while ((mm = reSelfClose.exec(text)) !== null) found.push(mm[0]);
  });
  return found;
}

// 微信草稿接口（draft/add）只接受微信自己服务器上的图片地址，正文里的 base64 内嵌图片 / 外链图片会被直接过滤掉。
// 提交前先把 data:image 的图片逐张传到官方「图文消息内图片」接口（/cgi-bin/media/uploadimg），换成微信返回的 URL。
// 接口限制：仅 jpg / png，单张 1MB 以内；不占素材库的图片数量。
async function uploadInlineImagesToWechat(html, token) {
  const re = /(<(?:img|image)\b[^>]*?\b(?:src|href|xlink:href)\s*=\s*)(["'])(data:image\/([a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+))\2/gi;
  const jobs = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    jobs.push({ full: m[0], prefix: m[1], quote: m[2], dataUri: m[3], mime: m[4].toLowerCase(), b64: m[5].replace(/\s+/g, '') });
  }
  if (jobs.length === 0) return { html, uploaded: 0, skipped: [] };

  const cache = new Map();
  const skipped = [];
  let out = html;
  let uploaded = 0;
  for (let idx = 0; idx < jobs.length; idx++) {
    const job = jobs[idx];
    if (cache.has(job.dataUri)) {
      out = out.split(job.dataUri).join(cache.get(job.dataUri));
      continue;
    }
    const ext = job.mime === 'png' ? 'png' : (job.mime === 'jpeg' || job.mime === 'jpg') ? 'jpg' : '';
    if (!ext) { skipped.push(`第 ${idx + 1} 张图片格式是 ${job.mime}，微信只接受 jpg / png`); continue; }
    const buf = Buffer.from(job.b64, 'base64');
    if (buf.length > 1024 * 1024) {
      skipped.push(`第 ${idx + 1} 张图片 ${(buf.length / 1024 / 1024).toFixed(2)}MB，超过微信限制的 1MB，请压缩后重新插入`);
      continue;
    }
    const form = new FormData();
    form.append('media', new Blob([buf], { type: ext === 'png' ? 'image/png' : 'image/jpeg' }), `inline_${Date.now()}_${idx}.${ext}`);
    const resp = await fetch(`https://api.weixin.qq.com/cgi-bin/media/uploadimg?access_token=${encodeURIComponent(token)}`, { method: 'POST', body: form });
    const data = await resp.json();
    if (data.errcode) throw new Error(`上传正文图片失败：${data.errmsg} (errcode: ${data.errcode})`);
    if (!data.url) throw new Error('上传正文图片失败：微信没有返回图片地址');
    cache.set(job.dataUri, data.url);
    out = out.split(job.dataUri).join(data.url);
    uploaded++;
  }
  return { html: out, uploaded, skipped };
}

function createSyncServer({ draftTokenProvider } = {}) {
  return http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });
      res.end();
      return;
    }

    try {
      // -1) 新实例启动时通知旧实例退出（仅允许本机回环 + 自定义头，浏览器跨站请求带不上该头）
      if (req.method === 'POST' && req.url === '/__shutdown') {
        const ra = req.socket.remoteAddress || '';
        const local = ra === '127.0.0.1' || ra === '::1' || ra === '::ffff:127.0.0.1';
        if (!local || req.headers['x-editor-shutdown'] !== '1') {
          return sendJson(res, 403, { ok: false, error: 'forbidden' });
        }
        sendJson(res, 200, { ok: true, pid: process.pid });
        console.log('收到新实例的接管请求，旧服务退出。');
        setTimeout(() => process.exit(0), 100);
        return;
      }

      // 0) 读取 / 保存公众号配置（保存到本地 server/config.json）
      if (req.method === 'GET' && req.url === '/api/config') {
        const cfg = loadConfig();
        return sendJson(res, 200, {
          ok: true,
          configured: Boolean(cfg.appid && cfg.appsecret),
          appid: cfg.appid,
          hasSecret: Boolean(cfg.appsecret),
        });
      }

      if (req.method === 'POST' && req.url === '/api/config') {
        const body = await readJsonBody(req);
        const cur = loadConfig();
        const nextAppId = (body.appid || cur.appid || '').trim();
        const nextSecret = (body.appsecret || cur.appsecret || '').trim();
        if (!nextAppId || !nextSecret) {
          return sendJson(res, 400, { ok: false, error: '请同时填写 AppID 和 AppSecret' });
        }
        saveConfig(nextAppId, nextSecret);
        // 立即测试获取 access_token，验证密钥和 IP 白名单
        await getAccessToken(true);
        return sendJson(res, 200, { ok: true, appid: nextAppId, message: '配置已保存到本地，微信接口连通成功！' });
      }

      // 0.5) 获取本机当前公网 IP（供用户直接复制到公众号 API IP 白名单）
      if (req.method === 'GET' && req.url === '/api/public-ip') {
        const ip = await detectPublicIp();
        if (!ip) {
          return sendJson(res, 502, { ok: false, error: '暂时无法获取公网 IP，请检查网络连接后重试' });
        }
        return sendJson(res, 200, { ok: true, ip });
      }

      // 1) 拉取公众号永久图片素材列表（用于选择封面图 thumb_media_id）
      if (req.method === 'GET' && req.url === '/api/materials/images') {
        const token = await getAccessToken();
        const resp = await fetch(`https://api.weixin.qq.com/cgi-bin/material/batchget_material?access_token=${encodeURIComponent(token)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'image', offset: 0, count: 12 }),
        });
        const data = await resp.json();
        if (data.errcode) throw new Error(`${data.errmsg} (errcode: ${data.errcode})`);
        const items = (data.item || []).map(it => ({ media_id: it.media_id, name: it.name, url: it.url }));
        return sendJson(res, 200, { ok: true, items });
      }

      // 1.2) 上传本地音频到永久语音素材库（/cgi-bin/material/add_material?type=voice）
      // 注意：素材库上传成功只代表文件进了素材库，文章里播放用的 voice_encode_fileid
      // 仍需该音频在公众号后台被插入过一次图文才会生成（开放接口拿不到这个字段）。
      if (req.method === 'POST' && req.url === '/api/material/upload-voice') {
        const body = await readJsonBody(req);
        const rawName = String(body.name || 'audio.mp3').trim() || 'audio.mp3';
        const ext = (path.extname(rawName) || '.mp3').toLowerCase();
        const ALLOWED = { '.mp3': 'audio/mpeg', '.amr': 'audio/amr', '.wma': 'audio/x-ms-wma', '.wav': 'audio/wav' };
        if (!ALLOWED[ext]) {
          return sendJson(res, 400, { ok: false, error: `不支持的音频格式 ${ext}，微信只接受 mp3 / amr / wma / wav` });
        }
        const buf = Buffer.from(String(body.base64 || ''), 'base64');
        if (!buf.length) return sendJson(res, 400, { ok: false, error: '文件内容是空的' });
        if (buf.length > 2 * 1024 * 1024) {
          return sendJson(res, 400, { ok: false, error: `文件 ${(buf.length / 1024 / 1024).toFixed(2)}MB，超过微信语音素材 2MB 的上限，请先压缩` });
        }
        // 文件名里只保留安全字符（中文保留），避免 multipart 头部出问题
        const safeName = rawName.replace(/[^\w.\-\u4e00-\u9fa5]/g, '_');
        const token = await getAccessToken();
        const form = new FormData();
        form.append('media', new Blob([buf], { type: ALLOWED[ext] }), safeName);
        const resp = await fetch(`https://api.weixin.qq.com/cgi-bin/material/add_material?access_token=${encodeURIComponent(token)}&type=voice`, { method: 'POST', body: form });
        const data = await resp.json();
        if (data.errcode) throw new Error(`上传音频失败：${data.errmsg} (errcode: ${data.errcode})`);
        if (!data.media_id) throw new Error('上传音频失败：微信没有返回 media_id');
        return sendJson(res, 200, { ok: true, media_id: data.media_id, name: safeName, bytes: buf.length });
      }

      // 1.3) 语音素材库列表（确认本地音频是否已进素材库）
      if (req.method === 'GET' && req.url === '/api/materials/voices') {
        const token = await getAccessToken();
        const resp = await fetch(`https://api.weixin.qq.com/cgi-bin/material/batchget_material?access_token=${encodeURIComponent(token)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'voice', offset: 0, count: 20 }),
        });
        const data = await resp.json();
        if (data.errcode) throw new Error(`${data.errmsg} (errcode: ${data.errcode})`);
        const items = (data.item || []).map(it => ({ media_id: it.media_id, name: it.name, update_time: it.update_time || 0 }));
        return sendJson(res, 200, { ok: true, items });
      }

      // 1.5) 草稿箱列表（官方 /cgi-bin/draft/batchget）：供前端挑选"哪一篇草稿里放了音频"
      if (req.method === 'GET' && req.url === '/api/drafts/list') {
        const token = await getAccessToken();
        const resp = await fetch(`https://api.weixin.qq.com/cgi-bin/draft/batchget?access_token=${encodeURIComponent(token)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ offset: 0, count: 20, no_content: 1 }),
        });
        const data = await resp.json();
        if (data.errcode) throw new Error(`${data.errmsg} (errcode: ${data.errcode})`);
        const items = (data.item || []).map((it) => {
          const first = (it.content && it.content.news_item && it.content.news_item[0]) || {};
          return { media_id: it.media_id, title: first.title || '(无标题)', update_time: it.update_time || 0 };
        });
        return sendJson(res, 200, { ok: true, items });
      }

      // 1.6) 读取某篇草稿的正文，并从中提取音频组件代码（官方 /cgi-bin/draft/get，不受预览页"环境验证"限制）
      if (req.method === 'POST' && req.url === '/api/drafts/audio') {
        const body = await readJsonBody(req);
        const mediaId = String((body && body.media_id) || '').trim();
        if (!mediaId) return sendJson(res, 400, { ok: false, error: '缺少 media_id' });
        const token = await getAccessToken();
        const resp = await fetch(`https://api.weixin.qq.com/cgi-bin/draft/get?access_token=${encodeURIComponent(token)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ media_id: mediaId }),
        });
        const data = await resp.json();
        if (data.errcode) throw new Error(`${data.errmsg} (errcode: ${data.errcode})`);
        const articles = (data.news_item || []);
        const audios = [];
        let contentLength = 0;
        articles.forEach((art) => {
          const html = String(art.content || '');
          contentLength += html.length;
          let tags = extractAudioTagsFromHtml(html);
          if (tags.length === 0 && /&lt;(mpvoice|mp-common-mpaudio|qqmusic|mp-common-qqmusic)\b/i.test(html)) {
            const decoded = html.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
            tags = extractAudioTagsFromHtml(decoded);
          }
          tags.forEach((tag) => {
            const isMusic = /^<\s*(qqmusic|mp-common-qqmusic)\b/i.test(tag);
            const nameMatch = isMusic
              ? (tag.match(/\bmusic_name="([^"]*)"/i) || tag.match(/\bname="([^"]*)"/i))
              : tag.match(/\bname="([^"]*)"/i);
            const singerMatch = tag.match(/\bsinger="([^"]*)"/i);
            audios.push({
              name: nameMatch ? nameMatch[1] : '',
              singer: singerMatch ? singerMatch[1] : '',
              kind: isMusic ? 'music' : 'audio',
              html: tag,
            });
          });
        });
        return sendJson(res, 200, {
          ok: true,
          audios,
          diag: { articles: articles.length, contentLength, mentionsAudio: articles.some((a) => /mpaudio|mpvoice|voice_encode_fileid|qqmusic|music_name/i.test(String(a.content || ''))) },
        });
      }

      // 2) 新增公众号草稿（对应微信官方 /cgi-bin/draft/add）
      if (req.method === 'POST' && req.url === '/api/draft/add') {
        const body = await readJsonBody(req);
        if (!body || !Array.isArray(body.articles) || body.articles.length === 0) {
          return sendJson(res, 400, { ok: false, error: '缺少 articles 参数' });
        }
        const token = draftTokenProvider ? await draftTokenProvider() : await getAccessToken();
        if (!token) throw Error('草稿会话授权不可用');
        // 先把正文里的内嵌图片传到微信，否则草稿里这些图片会被过滤掉（只剩音频等组件）
        const imgReport = { uploaded: 0, skipped: [] };
        for (const art of body.articles) {
          if (art && typeof art.content === 'string') {
            const r = await uploadInlineImagesToWechat(art.content, token);
            art.content = r.html;
            imgReport.uploaded += r.uploaded;
            imgReport.skipped.push(...r.skipped);
          }
        }
        if (imgReport.skipped.length) {
          return sendJson(res, 400, { ok: false, error: '有图片无法同步到草稿：' + imgReport.skipped.join('；') });
        }
        const resp = await fetch(`https://api.weixin.qq.com/cgi-bin/draft/add?access_token=${encodeURIComponent(token)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await resp.json();
        if (data.errcode) {
          // 45166 等内容校验失败：把实际推送的正文落盘，便于定位是哪个元素触发
          try {
            const dir = path.join(CONFIG_DIR, 'debug');
            fs.mkdirSync(dir, { recursive: true });
            const stamp = new Date().toISOString().replace(/[:.]/g, '-');
            const content = (body.articles[0] && body.articles[0].content) || '';
            fs.writeFileSync(path.join(dir, `draft-fail-${stamp}.html`), content, 'utf8');
            fs.writeFileSync(path.join(dir, `draft-fail-${stamp}.json`), JSON.stringify({
              errcode: data.errcode,
              errmsg: data.errmsg,
              contentLength: content.length,
              title: (body.articles[0] && body.articles[0].title) || '',
              thumb_media_id: (body.articles[0] && body.articles[0].thumb_media_id) || '',
            }, null, 2), 'utf8');
          } catch (_) { /* 诊断失败不影响主流程 */ }
          throw new Error(`${data.errmsg} (errcode: ${data.errcode})`);
        }
        return sendJson(res, 200, { ok: true, media_id: data.media_id, uploadedImages: imgReport.uploaded });
      }

      // 3.5) 抓取文章/网页正文（用于「从链接读取动效 / 组件」）
      // 浏览器直接 fetch 外部网页会被 CORS 拦，所以由本机服务代抓；
      // 支持公众号文章链接及其他公开网页链接。
      if (req.method === 'POST' && req.url === '/api/wx/article') {
        const body = await readJsonBody(req);
        const targetUrl = String(body.url || '').trim();
        const v = validatePublicHttpUrl(targetUrl);
        if (!v.ok) {
          return sendJson(res, 400, { ok: false, error: v.error });
        }
        const isWechat = /^mp\.weixin\.qq\.com$/i.test(v.url.hostname);
        const resp = await fetch(targetUrl, {
          redirect: 'follow',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'zh-CN,zh;q=0.9',
            'Referer': v.url.origin + '/',
          },
        });
        if (!resp.ok) {
          return sendJson(res, 502, { ok: false, error: `抓取失败：HTTP ${resp.status}` });
        }
        const html = await resp.text();
        const parsed = isWechat ? extractArticleContent(html) : extractGenericWebContent(html, resp.url || targetUrl);
        if (!parsed.content) {
          const blocked = /环境异常|访问过于频繁|验证/.test(html);
          return sendJson(res, 200, {
            ok: false,
            error: isWechat
              ? (blocked
                ? '微信返回了风控/验证页，暂时抓不到这篇文章。稍后重试，或换一篇试试。'
                : '没找到文章正文（#js_content）。链接可能已失效，或这篇文章需要登录才能看。')
              : '没有从该页面读取到可解析的内容（页面可能是动态加载或需要登录，可在下方直接粘贴 HTML / 样式内容导入）。',
          });
        }
        return sendJson(res, 200, { ok: true, ...parsed });
      }

      // 3) 从公众号临时预览链接提取视频标签与 wxv_ 编号（135 同款提取原理）
      if (req.method === 'POST' && req.url === '/api/extract-video') {
        const body = await readJsonBody(req);
        const targetUrl = String(body.url || '').trim();
        if (!/^https?:\/\/mp\.weixin\.qq\.com\//i.test(targetUrl)) {
          return sendJson(res, 400, { ok: false, error: '仅支持 mp.weixin.qq.com 开头的公众号文章或预览链接' });
        }
        const resp = await fetch(targetUrl, {
          headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36' },
        });
        const html = await resp.text();
        const videos = [];
        const iframeRe = /<iframe\b[^>]*class="[^"]*video_iframe[^"]*"[^>]*>[\s\S]*?<\/iframe>/gi;
        let m;
        while ((m = iframeRe.exec(html)) !== null) {
          const tag = m[0];
          const mpvidMatch = tag.match(/data-mpvid="(wxv_[^"]+)"/i) || tag.match(/vid=(wxv_[A-Za-z0-9_]+)/i);
          videos.push({ type: 'video_iframe', mpvid: mpvidMatch ? mpvidMatch[1] : '', html: tag });
        }
        const snapRe = /<mp-common-videosnap\b[\s\S]*?<\/mp-common-videosnap>/gi;
        while ((m = snapRe.exec(html)) !== null) {
          videos.push({ type: 'mp-common-videosnap', mpvid: '', html: m[0] });
        }
        // 兜底：从脚本变量里提取 wxv_
        if (videos.length === 0) {
          const wxvMatches = Array.from(new Set(html.match(/wxv_[A-Za-z0-9_]+/g) || []));
          wxvMatches.forEach(mpvid => videos.push({ type: 'wxv_id', mpvid, html: '' }));
        }

        // 音频：提取公众号语音组件 <mpvoice ...>。做法分三层，兼容更多实际写法：
        // 1) 带闭合标签 <mpvoice ...>...</mpvoice>；2) 自闭合 <mpvoice ... />；
        // 3) 真正的"空标签"写法，只有 <mpvoice ...> 没有任何闭合。
        // 另外：公众号文章正文有时以 HTML 实体转义后整段塞进 <script> 里的 JS 字符串/JSON，
        // 这种情况下原始响应里搜不到字面的 "<mpvoice"，需要先把整页做一次实体解码再搜一次。
        function decodeHtmlEntities(str) {
          return str
            .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'").replace(/&amp;/g, '&');
        }
        function extractMpvoiceTags(text) {
          const found = [];
          const names = ['mp-common-mpaudio', 'mpvoice', 'qqmusic', 'mp-common-qqmusic'];
          names.forEach((nm) => {
            const reClosed = new RegExp('<' + nm + '\\b[^>]*>[\\s\\S]*?<\\/' + nm + '>', 'gi');
            const reSelfClose = new RegExp('<' + nm + '\\b[^>]*\\/>', 'gi');
            let mm;
            while ((mm = reClosed.exec(text)) !== null) found.push(mm[0]);
            while ((mm = reSelfClose.exec(text)) !== null) found.push(mm[0]);
          });
          return found;
        }
        const audios = [];
        let mpvoiceTags = extractMpvoiceTags(html);
        let usedDecoded = false;
        if (mpvoiceTags.length === 0 && /&lt;(mpvoice|mp-common-mpaudio|qqmusic|mp-common-qqmusic)\b/i.test(html)) {
          mpvoiceTags = extractMpvoiceTags(decodeHtmlEntities(html));
          usedDecoded = true;
        }
        mpvoiceTags.forEach((tag) => {
          const isMusic = /^<\s*(qqmusic|mp-common-qqmusic)\b/i.test(tag);
          const nameMatch = isMusic
            ? (tag.match(/\bmusic_name="([^"]*)"/i) || tag.match(/\bname="([^"]*)"/i))
            : tag.match(/\bname="([^"]*)"/i);
          const singerMatch = tag.match(/\bsinger="([^"]*)"/i);
          audios.push({ type: isMusic ? 'qqmusic' : 'mpvoice', kind: isMusic ? 'music' : 'audio', name: nameMatch ? nameMatch[1] : '', singer: singerMatch ? singerMatch[1] : '', html: tag });
        });

        // 诊断信息：没找到时，告诉前端这个链接到底抓到了什么内容，便于判断是链接失效/需要登录，还是这篇图文真的没插音频
        const diag = {
          httpStatus: resp.status,
          htmlLength: html.length,
          hasJsContent: html.includes('js_content'),
          hasMpvoiceLiteral: html.includes('<mpvoice') || html.includes('&lt;mpvoice') || html.includes('mp-common-mpaudio') || html.includes('qqmusic'),
          looksLikeVerifyPage: /环境异常|请在微信客户端打开|参数错误|该内容已被发布者删除|此内容发送失败/.test(html),
          decodedEntities: usedDecoded,
        };
        return sendJson(res, 200, { ok: true, videos, audios, diag });
      }


      // 4) 观猹 OAuth 换取 Token 代理（解决浏览器跨域）
      if (req.method === 'POST' && req.url === '/api/watcha/token') {
        const body = await readJsonBody(req);
        // 标准 OAuth2 要求 application/x-www-form-urlencoded（用 JSON 会报 grant_type 不能为空）
        const form = new URLSearchParams();
        Object.keys(body || {}).forEach((k) => { if (body[k] !== undefined && body[k] !== null && body[k] !== '') form.set(k, String(body[k])); });
        const resp = await fetch('https://watcha.cn/oauth/api/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
          body: form.toString(),
        });
        const text = await resp.text();
        let data;
        try { data = JSON.parse(text); } catch (_) { data = { raw: text }; }
        return sendJson(res, resp.status, data);
      }

      // 5.5) 词元跳动用户资料探测代理（浏览器直连常被 CORS 拦住，这里由服务端转发绕开）
      if (req.method === 'GET' && req.url.startsWith('/api/td/profile')) {
        const u = new URL(req.url, 'http://x');
        const probePath = u.searchParams.get('path') || '';
        const auth = req.headers.authorization || '';
        if (!/^\/[a-zA-Z0-9/_-]{1,60}$/.test(probePath)) return sendJson(res, 400, { ok: false, error: 'bad path' });
        try {
          const resp = await fetch(`https://tokendance.space/portal/api/v1${probePath}`, {
            headers: { 'Authorization': auth, 'Accept': 'application/json' },
            signal: AbortSignal.timeout(5000),
          });
          const text = await resp.text();
          let data; try { data = JSON.parse(text); } catch (_) { data = { raw: text.slice(0, 500) }; }
          return sendJson(res, 200, { ok: true, status: resp.status, data });
        } catch (e) {
          return sendJson(res, 200, { ok: false, error: String(e && e.message || e) });
        }
      }

      // 5) 观猹 OAuth 获取用户信息代理（昵称、头像等）
      if (req.method === 'GET' && req.url === '/api/watcha/userinfo') {
        const auth = req.headers.authorization || '';
        const resp = await fetch('https://watcha.cn/oauth/api/userinfo', {
          headers: { 'Authorization': auth, 'Accept': 'application/json' },
        });
        const text = await resp.text();
        let data;
        try { data = JSON.parse(text); } catch (_) { data = { raw: text }; }
        return sendJson(res, resp.status, data);
      }

      // 6) 在线更新：检查 / 应用 / 设置仓库（写操作需本机 + 自定义头，防网页跨站调用）
      const _pathOnly = (req.url || '').split('?')[0];
      if (_pathOnly.startsWith('/api/update/')) {
        if (!isLocalReq(req)) return sendJson(res, 403, { ok: false, error: 'forbidden' });
        if (_pathOnly === '/api/update/check' && req.method === 'GET') {
          try {
            const info = await checkForUpdate();
            delete info._changed;
            return sendJson(res, 200, info);
          } catch (e) { return sendJson(res, 200, { ok: false, error: String(e && e.message || e) }); }
        }
        if (_pathOnly === '/api/update/config' && req.method === 'GET') {
          const c = loadUpdateCfg();
          return sendJson(res, 200, { ok: true, repo: c.repo, branch: c.branch });
        }
        if (req.headers['x-editor-update'] !== '1') return sendJson(res, 403, { ok: false, error: 'forbidden' });
        if (_pathOnly === '/api/update/config' && req.method === 'POST') {
          const body = await readJsonBody(req);
          const repo = normalizeRepo(body.repo);
          if (!repo) return sendJson(res, 400, { ok: false, error: '仓库格式不对，请填写 owner/repo 或 GitHub 仓库链接' });
          saveUpdateCfg(repo, String(body.branch || 'main').trim() || 'main');
          return sendJson(res, 200, { ok: true, repo });
        }
        if (_pathOnly === '/api/update/apply' && req.method === 'POST') {
          try {
            const r = await applyUpdate();
            sendJson(res, 200, r);
            if (r.restart) { console.log('服务端文件已更新，重启自身…'); relaunchSelf(); }
          } catch (e) { sendJson(res, 200, { ok: false, error: String(e && e.message || e) }); }
          return;
        }
        return sendJson(res, 404, { ok: false, error: 'not found' });
      }

      serveStatic(req, res);
    } catch (err) {
      sendJson(res, 500, { ok: false, error: String(err && err.message || err) });
    }
  });
}

function requestOldShutdown(port) {
  return new Promise((resolve) => {
    const r = http.request({ host: '127.0.0.1', port, path: '/__shutdown', method: 'POST',
      headers: { 'X-Editor-Shutdown': '1' }, timeout: 1500 }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode === 200)); });
    r.on('error', () => resolve(false));
    r.on('timeout', () => { r.destroy(); resolve(false); });
    r.end();
  });
}

// 兜底：旧版本服务没有 /__shutdown 接口时，按端口强杀占用进程
function killByPort(port) {
  const { execSync } = require('child_process');
  try {
    if (process.platform === 'win32') {
      const out = execSync(`netstat -ano -p tcp | findstr :${port}`, { encoding: 'utf8' });
      const pids = new Set();
      out.split(/\r?\n/).forEach((l) => {
        const c = l.trim().split(/\s+/);
        if (c.length >= 5 && /LISTENING/i.test(l) && c[1].endsWith(':' + port)) pids.add(c[c.length - 1]);
      });
      pids.forEach((pid) => { if (Number(pid) !== process.pid) { try { execSync(`taskkill /F /PID ${pid}`); } catch (e) {} } });
    } else {
      const out = execSync(`lsof -ti tcp:${port} -sTCP:LISTEN`, { encoding: 'utf8' });
      out.split(/\s+/).filter(Boolean).forEach((pid) => { if (Number(pid) !== process.pid) { try { process.kill(Number(pid), 'SIGKILL'); } catch (e) {} } });
    }
  } catch (e) { /* 没有占用者或命令不可用 */ }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function detectPublicIp() {
  const ipv4Re = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
  const sources = [
    { url: 'https://api.ip.sb/ip', parse: (t) => t.trim() },
    { url: 'https://api.ipify.org?format=json', parse: (t) => (JSON.parse(t).ip || '').trim() },
    { url: 'https://ipinfo.io/ip', parse: (t) => t.trim() },
    { url: 'https://ifconfig.me/ip', parse: (t) => t.trim() },
  ];
  for (const s of sources) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    try {
      const resp = await fetch(s.url, {
        signal: ctrl.signal,
        headers: { 'User-Agent': 'curl/8.0' },
      });
      if (!resp.ok) continue;
      const text = await resp.text();
      const ip = s.parse(text);
      if (ipv4Re.test(ip)) return ip;
    } catch (_) {
      // 尝试下一个来源
    } finally {
      clearTimeout(timer);
    }
  }
  return '';
}

function listenOnce(port) {
  return new Promise((resolve, reject) => {
    const server = createSyncServer();
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => { server.removeListener('error', reject); resolve(server); });
  });
}

// 启动时若端口被旧实例占用：先礼后兵——先请求旧实例自行退出，不行再按端口强杀，然后接管
async function startServer(port = Number(process.env.PORT || 3456)) {
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const server = await listenOnce(port);
      console.log(`搞点创作 + 公众号草稿箱同步服务已启动：http://localhost:${port}（PID ${process.pid}）`);
      return server;
    } catch (err) {
      if (err.code !== 'EADDRINUSE') throw err;
      console.log(`端口 ${port} 被旧进程占用，正在接管（第 ${attempt + 1} 次）…`);
      if (attempt < 2) await requestOldShutdown(port); else killByPort(port);
      await sleep(500);
    }
  }
  console.error(`无法释放端口 ${port}，请手动结束占用进程后重试。`);
  process.exit(1);
}

if (require.main === module) {
  startServer();
}

module.exports = { createSyncServer, startServer };
