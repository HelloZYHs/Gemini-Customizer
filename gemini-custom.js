#!/usr/bin/env node
'use strict';
/*
 * gemini-customizer — Gemini 桌面客户端 (Electron) 自定义 UI / 主题工具
 * 单文件、零 npm 依赖、跨电脑复用 (仅需 Node.js >= 18)。
 * 自动定位 %LOCALAPPDATA%\Google\Gemini\app-<版本>。
 *
 * 命令: install | restore | status | theme <name> | list
 *       font ... | bg ... | cmd "<js>"
 * 无参数进入交互菜单。
 * 客户端内: 右下角 🎨 按钮 -> 弹框切换主题 / 字体 / 背景图, 含"一键恢复原版"。
 *
 * Copyright (C) 2027 Gemini Customizer contributors
 * SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
 *
 * Licensed under the PolyForm Noncommercial License 1.0.0:
 * noncommercial use permitted (personal study, research, hobby),
 * commercial use prohibited. See the LICENSE file for full terms:
 * <https://polyformproject.org/licenses/noncommercial/1.0.0>
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const BS = String.fromCharCode(92); // backslash, 避免转义陷阱

// ============================ 主题注册表 (由 custom-ui/themes.cjs buildThemeRegistry() 生成, 勿手改) ============================
const THEMES = {"deepspace":{"label":"深空暗夜","swatch":"linear-gradient(135deg,#0b0d12 0%,#1b1030 100%)","dark":true,"css":"html,body{background:#0b0d12!important;background-image:radial-gradient(1100px 600px at 75% -10%,rgba(124,58,237,.16),transparent 60%),radial-gradient(900px 500px at 5% 115%,rgba(56,189,248,.10),transparent 60%)!important;background-attachment:fixed!important;}input-area-v2,.mini-input-area{background:rgba(255,255,255,.07)!important;}mat-button,.mdc-button{background:rgba(255,255,255,.10)!important;}.mat-ripple{background:rgba(255,255,255,.08)!important;}.gem-segmented-button-row-slider{background:rgba(255,255,255,.12)!important;}chat-spark-toggle{background:transparent!important;}","cssInv":"html{filter:invert(1) hue-rotate(180deg)!important;}html,body{background:#f0f2f7!important;background-image:radial-gradient(1100px 600px at 75% -10%,rgba(209,143,255,.16),transparent 60%),radial-gradient(900px 500px at 5% 115%,rgba(0,114,173,.10),transparent 60%)!important;background-attachment:fixed!important;}input-area-v2,.mini-input-area{background:rgba(0,0,0,.07)!important;}mat-button,.mdc-button{background:rgba(0,0,0,.10)!important;}.mat-ripple{background:rgba(0,0,0,.08)!important;}.gem-segmented-button-row-slider{background:rgba(0,0,0,.12)!important;}chat-spark-toggle{background:transparent!important;}html img,html video,html canvas,html #gemini-theme-btn,html #gemini-theme-panel{filter:invert(1) hue-rotate(180deg)!important;}html::after{content:\"\";position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:2147483640;pointer-events:none;background:radial-gradient(1100px 600px at 75% -10%,rgba(209,143,255,.20),transparent 60%),radial-gradient(900px 500px at 5% 115%,rgba(0,114,173,.14),transparent 60%)!important;}","tokDark":{"base":"#0b0d12","image":"radial-gradient(1100px 600px at 75% -10%,rgba(124,58,237,.16),transparent 60%),radial-gradient(900px 500px at 5% 115%,rgba(56,189,248,.10),transparent 60%)","surfaceInput":"rgba(255,255,255,.07)","surfaceButton":"rgba(255,255,255,.10)"},"tokInv":{"base":"#f0f2f7","image":"radial-gradient(1100px 600px at 75% -10%,rgba(209,143,255,.16),transparent 60%),radial-gradient(900px 500px at 5% 115%,rgba(0,114,173,.10),transparent 60%)","surfaceInput":"rgba(0,0,0,.07)","surfaceButton":"rgba(0,0,0,.10)"}},"amoled":{"label":"AMOLED 纯黑","swatch":"linear-gradient(135deg,#000000,#0a0a0a)","dark":true,"css":"html,body{background:#000!important;}input-area-v2,.mini-input-area{background:rgba(255,255,255,.07)!important;}mat-button,.mdc-button{background:rgba(255,255,255,.10)!important;}.mat-ripple{background:rgba(255,255,255,.08)!important;}.gem-segmented-button-row-slider{background:rgba(255,255,255,.12)!important;}chat-spark-toggle{background:transparent!important;}","cssInv":"html{filter:invert(1) hue-rotate(180deg)!important;}html,body{background:#ffffff!important;}input-area-v2,.mini-input-area{background:rgba(0,0,0,.07)!important;}mat-button,.mdc-button{background:rgba(0,0,0,.10)!important;}.mat-ripple{background:rgba(0,0,0,.08)!important;}.gem-segmented-button-row-slider{background:rgba(0,0,0,.12)!important;}chat-spark-toggle{background:transparent!important;}html img,html video,html canvas,html #gemini-theme-btn,html #gemini-theme-panel{filter:invert(1) hue-rotate(180deg)!important;}","tokDark":{"base":"#000","image":"none","surfaceInput":"rgba(255,255,255,.07)","surfaceButton":"rgba(255,255,255,.10)"},"tokInv":{"base":"#ffffff","image":"none","surfaceInput":"rgba(0,0,0,.07)","surfaceButton":"rgba(0,0,0,.10)"}},"ocean":{"label":"深海之蓝","swatch":"linear-gradient(135deg,#04263a,#0a4a6b)","dark":true,"css":"html,body{background:linear-gradient(160deg,#04263a 0%,#073350 50%,#0a4a6b 100%)!important;background-attachment:fixed!important;}input-area-v2,.mini-input-area{background:rgba(255,255,255,.07)!important;}mat-button,.mdc-button{background:rgba(255,255,255,.10)!important;}.mat-ripple{background:rgba(255,255,255,.08)!important;}.gem-segmented-button-row-slider{background:rgba(255,255,255,.12)!important;}chat-spark-toggle{background:transparent!important;}","cssInv":"html{filter:invert(1) hue-rotate(180deg)!important;}html,body{background:linear-gradient(160deg,#c3e5f9 0%,#afdbf8 50%,#8ccced 100%)!important;background-attachment:fixed!important;}input-area-v2,.mini-input-area{background:rgba(0,0,0,.07)!important;}mat-button,.mdc-button{background:rgba(0,0,0,.10)!important;}.mat-ripple{background:rgba(0,0,0,.08)!important;}.gem-segmented-button-row-slider{background:rgba(0,0,0,.12)!important;}chat-spark-toggle{background:transparent!important;}html img,html video,html canvas,html #gemini-theme-btn,html #gemini-theme-panel{filter:invert(1) hue-rotate(180deg)!important;}html::after{content:\"\";position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:2147483640;pointer-events:none;background:linear-gradient(160deg,rgba(195,229,249,.55) 0%,rgba(175,219,248,.55) 50%,rgba(140,204,237,.55) 100%)!important;}","tokDark":{"base":"linear-gradient(160deg,#04263a 0%,#073350 50%,#0a4a6b 100%)","image":"none","surfaceInput":"rgba(255,255,255,.07)","surfaceButton":"rgba(255,255,255,.10)"},"tokInv":{"base":"linear-gradient(160deg,#c3e5f9 0%,#afdbf8 50%,#8ccced 100%)","image":"none","surfaceInput":"rgba(0,0,0,.07)","surfaceButton":"rgba(0,0,0,.10)"}},"forest":{"label":"森林苔绿","swatch":"linear-gradient(160deg,#0c1f16,#1d3a2a)","dark":true,"css":"html,body{background:linear-gradient(160deg,#0c1f16 0%,#12291d 50%,#1d3a2a 100%)!important;background-attachment:fixed!important;}input-area-v2,.mini-input-area{background:rgba(255,255,255,.07)!important;}mat-button,.mdc-button{background:rgba(255,255,255,.10)!important;}.mat-ripple{background:rgba(255,255,255,.08)!important;}.gem-segmented-button-row-slider{background:rgba(255,255,255,.12)!important;}chat-spark-toggle{background:transparent!important;}","cssInv":"html{filter:invert(1) hue-rotate(180deg)!important;}html,body{background:linear-gradient(160deg,#d6e9e0 0%,#cbe2d6 50%,#b7d4c4 100%)!important;background-attachment:fixed!important;}input-area-v2,.mini-input-area{background:rgba(0,0,0,.07)!important;}mat-button,.mdc-button{background:rgba(0,0,0,.10)!important;}.mat-ripple{background:rgba(0,0,0,.08)!important;}.gem-segmented-button-row-slider{background:rgba(0,0,0,.12)!important;}chat-spark-toggle{background:transparent!important;}html img,html video,html canvas,html #gemini-theme-btn,html #gemini-theme-panel{filter:invert(1) hue-rotate(180deg)!important;}html::after{content:\"\";position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:2147483640;pointer-events:none;background:linear-gradient(160deg,rgba(214,233,224,.55) 0%,rgba(203,226,214,.55) 50%,rgba(183,212,196,.55) 100%)!important;}","tokDark":{"base":"linear-gradient(160deg,#0c1f16 0%,#12291d 50%,#1d3a2a 100%)","image":"none","surfaceInput":"rgba(255,255,255,.07)","surfaceButton":"rgba(255,255,255,.10)"},"tokInv":{"base":"linear-gradient(160deg,#d6e9e0 0%,#cbe2d6 50%,#b7d4c4 100%)","image":"none","surfaceInput":"rgba(0,0,0,.07)","surfaceButton":"rgba(0,0,0,.10)"}},"aurora":{"label":"极光紫霞","swatch":"linear-gradient(135deg,#150f2e,#3b1d5e)","dark":true,"css":"html,body{background:#150f2e!important;background-image:radial-gradient(1000px 500px at 20% -10%,rgba(168,85,247,.20),transparent 60%),radial-gradient(800px 450px at 90% 110%,rgba(45,212,191,.14),transparent 60%)!important;background-attachment:fixed!important;}input-area-v2,.mini-input-area{background:rgba(255,255,255,.07)!important;}mat-button,.mdc-button{background:rgba(255,255,255,.10)!important;}.mat-ripple{background:rgba(255,255,255,.08)!important;}.gem-segmented-button-row-slider{background:rgba(255,255,255,.12)!important;}chat-spark-toggle{background:transparent!important;}","cssInv":"html{filter:invert(1) hue-rotate(180deg)!important;}html,body{background:#efe9ff!important;background-image:radial-gradient(1000px 500px at 20% -10%,rgba(194,111,255,.20),transparent 60%),radial-gradient(800px 450px at 90% 110%,rgba(0,117,96,.14),transparent 60%)!important;background-attachment:fixed!important;}input-area-v2,.mini-input-area{background:rgba(0,0,0,.07)!important;}mat-button,.mdc-button{background:rgba(0,0,0,.10)!important;}.mat-ripple{background:rgba(0,0,0,.08)!important;}.gem-segmented-button-row-slider{background:rgba(0,0,0,.12)!important;}chat-spark-toggle{background:transparent!important;}html img,html video,html canvas,html #gemini-theme-btn,html #gemini-theme-panel{filter:invert(1) hue-rotate(180deg)!important;}html::after{content:\"\";position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:2147483640;pointer-events:none;background:radial-gradient(1000px 500px at 20% -10%,rgba(194,111,255,.24),transparent 60%),radial-gradient(800px 450px at 90% 110%,rgba(0,117,96,.17),transparent 60%)!important;}","tokDark":{"base":"#150f2e","image":"radial-gradient(1000px 500px at 20% -10%,rgba(168,85,247,.20),transparent 60%),radial-gradient(800px 450px at 90% 110%,rgba(45,212,191,.14),transparent 60%)","surfaceInput":"rgba(255,255,255,.07)","surfaceButton":"rgba(255,255,255,.10)"},"tokInv":{"base":"#efe9ff","image":"radial-gradient(1000px 500px at 20% -10%,rgba(194,111,255,.20),transparent 60%),radial-gradient(800px 450px at 90% 110%,rgba(0,117,96,.14),transparent 60%)","surfaceInput":"rgba(0,0,0,.07)","surfaceButton":"rgba(0,0,0,.10)"}},"paper":{"label":"暖白纸张","swatch":"linear-gradient(135deg,#f6f1e7,#efe6d8)","dark":false,"css":"html{filter:sepia(.42) brightness(1.03)!important;}html,body{background:#f6f1e7!important;background-image:linear-gradient(160deg,#faf6ee 0%,#f2ead9 100%)!important;background-attachment:fixed!important;}","cssInv":"html{filter:invert(1) hue-rotate(180deg)!important;}html,body{background:#120d03!important;background-image:linear-gradient(160deg,#0c0800 0%,#1c1403 100%)!important;background-attachment:fixed!important;}html img,html video,html canvas,html #gemini-theme-btn,html #gemini-theme-panel{filter:invert(1) hue-rotate(180deg)!important;}","tokDark":{"base":"#f6f1e7","image":"linear-gradient(160deg,#faf6ee 0%,#f2ead9 100%)","surfaceInput":"rgba(0,0,0,.07)","surfaceButton":"rgba(0,0,0,.10)"},"tokInv":{"base":"#120d03","image":"linear-gradient(160deg,#0c0800 0%,#1c1403 100%)","surfaceInput":"rgba(255,255,255,.07)","surfaceButton":"rgba(255,255,255,.10)"}}};

const DEFAULT_THEME = 'deepspace';
const HOOK_START = '// === custom-ui hook (injected) ===';
const HOOK_END_ANCHOR = 'var oz=Object.create';
const FUSE_SENTINEL = 'dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX';
const FUSE_INDEX = 4; // EnableEmbeddedAsarIntegrityValidation (字节 diff 实证)

function geminiBase() {
  const la = process.env.LOCALAPPDATA;
  if (!la) throw new Error('LOCALAPPDATA 不存在 (仅支持 Windows)');
  return la.split(BS).join('/') + '/Google/Gemini';
}

function verKey(name) {
  const m = name.match(/^app-(\d+)\.(\d+)\.(\d+)$/);
  return m ? [ +m[1], +m[2], +m[3] ] : [0, 0, 0];
}

function findAppDir() {
  const base = geminiBase();
  let dirs = [];
  try { dirs = fs.readdirSync(base); } catch (e) { throw new Error('找不到 ' + base + ': ' + e.message); }
  const apps = dirs.filter(d => /^app-\d+\.\d+\.\d+$/.test(d));
  if (!apps.length) throw new Error('找不到 app-<版本> 目录于 ' + base);
  apps.sort((a, b) => {
    const ka = verKey(a), kb = verKey(b);
    for (let i = 0; i < 3; i++) if (ka[i] !== kb[i]) return kb[i] - ka[i];
    return 0;
  });
  return { base, appDir: base + '/' + apps[0], appName: apps[0], version: apps[0].slice(4) };
}

function killGemini() {
  try { execFileSync('taskkill', ['/F', '/IM', 'Gemini.exe'], { stdio: 'ignore' }); } catch (_) {}
  try { execFileSync('taskkill', ['/F', '/IM', 'GeminiAppLauncher.exe'], { stdio: 'ignore' }); } catch (_) {}
}

function paths(info) {
  const res = info.appDir + '/resources';
  return {
    exe: info.appDir + '/Gemini.exe',
    exeOrig: info.appDir + '/Gemini.exe.orig',
    asar: res + '/app.asar',
    asarOrig: res + '/app.asar.orig',
    css: info.base + '/custom-ui.css',
    log: info.base + '/custom-ui.log',
    settings: info.base + '/custom-ui-settings.json',
    bg: info.base + '/custom-ui-bg.img',
    cmd: info.base + '/custom-ui-cmd.json',
  };
}

function currentTheme(cssPath) {
  try {
    const m = fs.readFileSync(cssPath, 'utf8').match(/THEME:\s*([\w-]+)/);
    if (m && THEMES[m[1]]) return m[1];
  } catch (_) {}
  return null;
}

function writeCss(cssPath, name) {
  const t = THEMES[name];
  if (!t) throw new Error('未知主题: ' + name);
  const body = '/* THEME: ' + name + ' */\n' + t.css + '\n';
  fs.writeFileSync(cssPath, body, 'utf8');
  return body;
}
// ============================ 设置 SSOT (内联自 custom-ui/config.cjs, 勿手改) ============================
// 配置 SSOT：schema/范围/默认值只定义一次。
// 主进程 normalizeSettings 与渲染端 mergeSettings（buildMergeSource 生成源码）共用同一份 schema。
const FONT = {
  family:     { max: 80 },
  size:       { min: 80, max: 130, def: 100 },
  lineHeight: { min: 1, max: 2.2, def: 1.5 },
};
const BG = {
  enabled: { def: false },
  mime:    { def: '' },
  name:    { max: 120 },
  opacity: { min: 0, max: 100, def: 100 },
  blur:    { min: 0, max: 20, def: 0 },
  fit:     { def: 'cover' },
};
// 通道注册表（prism 式）：关闭的通道 = 渲染端不构建对应区块、主进程跳过对应负载。
const CHANNELS = { theme: true, font: true, background: true, panel: true, clamp: true, restore: true };
const DEFAULT_CONFIG = {
  font: { family: '', size: FONT.size.def, lineHeight: FONT.lineHeight.def },
  background: { enabled: false, mime: '', name: '', opacity: BG.opacity.def, blur: BG.blur.def, fit: BG.fit.def },
  channels: Object.assign({}, CHANNELS),
};
const MIME_RE = /^image\/(png|jpeg|webp|gif|bmp)$/;

function cleanText(v, maxLen) {
  return typeof v === 'string' ? v.replace(/[\r\n\t]/g, ' ').trim().slice(0, maxLen) : '';
}
function num(v, min, max, def) {
  var n = +v;
  if (!isFinite(n)) return def;
  if (n < min) return min;
  if (n > max) return max;
  return n;
}

// 主进程侧归一化（磁盘读入 / 页面回捞 / 落盘写出共用）
function normalizeSettings(s) {
  s = s && typeof s === 'object' ? s : {};
  var f = s.font && typeof s.font === 'object' ? s.font : {};
  var b = s.background && typeof s.background === 'object' ? s.background : {};
  var c = s.channels && typeof s.channels === 'object' ? s.channels : {};
  var channels = {};
  for (var k in CHANNELS) channels[k] = c[k] === undefined ? CHANNELS[k] : !!c[k];
  return {
    font: {
      family: cleanText(f.family, FONT.family.max),
      size: Math.round(num(f.size, FONT.size.min, FONT.size.max, FONT.size.def)),
      lineHeight: Math.round(num(f.lineHeight, FONT.lineHeight.min, FONT.lineHeight.max, FONT.lineHeight.def) * 100) / 100,
    },
    background: {
      enabled: !!b.enabled,
      mime: MIME_RE.test(b.mime || '') ? b.mime : '',
      name: cleanText(b.name, BG.name.max),
      opacity: Math.round(num(b.opacity, BG.opacity.min, BG.opacity.max, BG.opacity.def)),
      blur: Math.round(num(b.blur, BG.blur.min, BG.blur.max, BG.blur.def) * 10) / 10,
      fit: b.fit === 'contain' ? 'contain' : 'cover',
    },
    channels: channels,
  };
}

// 渲染端 mergeSettings 源码：与主进程同一份 schema，由 SSOT 生成，杜绝双份手抄。
function buildMergeSource() {
  var chSrc = JSON.stringify(CHANNELS);
  return 'function mergeSettings(s){' +
    "s=s&&typeof s==='object'?s:{};" +
    "var f=s.font&&typeof s.font==='object'?s.font:{};" +
    "var b=s.background&&typeof s.background==='object'?s.background:{};" +
    "var c=s.channels&&typeof s.channels==='object'?s.channels:{};" +
    'var ch={};' +
    'for(var k in ' + chSrc + '){ch[k]=c[k]===undefined?' + chSrc + '[k]:!!c[k];}' +
    'return {font:{family:fam(f.family,' + FONT.family.max + '),' +
    'size:Math.round(num(f.size,' + FONT.size.min + ',' + FONT.size.max + ',' + FONT.size.def + ')),' +
    'lineHeight:Math.round(num(f.lineHeight,' + FONT.lineHeight.min + ',' + FONT.lineHeight.max + ',' + FONT.lineHeight.def + ')*100)/100},' +
    'background:{enabled:!!b.enabled,mime:' + MIME_RE.toString() + ".test(b.mime||'')?b.mime:''," +
    'name:nm(b.name,' + BG.name.max + '),' +
    'opacity:Math.round(num(b.opacity,' + BG.opacity.min + ',' + BG.opacity.max + ',' + BG.opacity.def + ')),' +
    'blur:Math.round(num(b.blur,' + BG.blur.min + ',' + BG.blur.max + ',' + BG.blur.def + ')*10)/10,' +
    "fit:b.fit==='contain'?'contain':'cover'}," +
    'channels:ch};}';
}
const DEFAULT_SETTINGS = DEFAULT_CONFIG; // 兼容旧引用 (只读)
function readSettings(info) {
  try {
    return normalizeSettings(JSON.parse(fs.readFileSync(paths(info).settings, 'utf8')));
  } catch (_) {
    return normalizeSettings({});
  }
}
function writeSettings(info, s) {
  const ns = normalizeSettings(s);
  fs.writeFileSync(paths(info).settings, JSON.stringify(ns, null, 2) + '\n', 'utf8');
  return ns;
}
function sniffImageMime(buf) {
  if (!buf || buf.length < 4) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.slice(0, 3).toString('ascii') === 'GIF') return 'image/gif';
  if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  if (buf[0] === 0x42 && buf[1] === 0x4d) return 'image/bmp';
  return null;
}
// ============================ asar 解析 / 重建 ============================
function parseAsar(buf) {
  const outer = buf.readUInt32LE(0);
  const headerSize = buf.readUInt32LE(4);
  if (outer !== 4) throw new Error('asar 头异常 (outer=' + outer + ')');
  const strLen = buf.readUInt32LE(12);
  const hdr = JSON.parse(buf.slice(16, 16 + strLen).toString('utf8'));
  return { hdr, dataStart: 8 + headerSize };
}

function rebuildAsar(buf, hdr, dataStart, mainPath, newMain) {
  const packed = [];
  (function walk(n, p) {
    for (const [k, v] of Object.entries(n.files || {})) {
      const q = p + '/' + k;
      if (v.files) walk(v, q);
      else if (!v.unpacked) packed.push({ path: q, entry: v });
    }
  })(hdr, '');
  const dataLen = buf.length - dataStart;
  const sum = packed.reduce((s, f) => s + Number(f.entry.size), 0);
  if (sum !== dataLen) throw new Error('packed size sum ' + sum + ' != dataLen ' + dataLen);
  const target = packed.find(f => f.path === mainPath);
  if (!target) throw new Error('main.js 不在 packed 列表: ' + mainPath);
  packed.sort((a, b) => parseInt(a.entry.offset, 10) - parseInt(b.entry.offset, 10));
  const chunks = [];
  let cursor = 0;
  for (const f of packed) {
    const oldOff = parseInt(f.entry.offset, 10);
    const oldSize = Number(f.entry.size);
    const content = (f === target) ? newMain : buf.slice(dataStart + oldOff, dataStart + oldOff + oldSize);
    if (f !== target && content.length !== oldSize) throw new Error('content length mismatch: ' + f.path);
    f.entry.offset = String(cursor);
    cursor += (f === target) ? newMain.length : oldSize;
    chunks.push(content);
  }
  const delta = newMain.length - Number(target.entry.size);
  if (cursor !== dataLen + delta) throw new Error('cursor mismatch');
  const sha = crypto.createHash('sha256').update(newMain).digest('hex');
  target.entry.size = newMain.length;
  target.entry.integrity = { algorithm: 'SHA256', hash: sha, blockSize: 4194304, blocks: [sha] };
  const jsonBuf = Buffer.from(JSON.stringify(hdr), 'utf8');
  const padLen = (4 - (jsonBuf.length % 4)) % 4;
  const lenBuf = Buffer.alloc(4); lenBuf.writeUInt32LE(jsonBuf.length, 0);
  const innerLenBuf = Buffer.alloc(4); innerLenBuf.writeUInt32LE(4 + jsonBuf.length + padLen, 0);
  const outerBuf = Buffer.alloc(8);
  outerBuf.writeUInt32LE(4, 0);
  outerBuf.writeUInt32LE(innerLenBuf.readUInt32LE(0) + 4, 4);
  return Buffer.concat([outerBuf, innerLenBuf, lenBuf, jsonBuf, Buffer.alloc(padLen), Buffer.concat(chunks)]);
}

// ============================ fuse 翻转 ============================
// 线格式: 哨兵(32B) + 2 字节 + 9 个 ASCII '0'/'1'。索引 4 = EnableEmbeddedAsarIntegrityValidation。
function fuseState(exePath) {
  const buf = fs.readFileSync(exePath);
  const s = buf.indexOf(Buffer.from(FUSE_SENTINEL));
  if (s < 0) return null;
  for (let i = 1; i < 128; i++) {
    let ok = true;
    for (let j = 0; j < 9; j++) {
      const c = buf[s + i + j];
      if (c !== 0x30 && c !== 0x31) { ok = false; break; }
    }
    if (ok) return String.fromCharCode(buf[s + i + FUSE_INDEX]);
  }
  return null;
}

function flipFuse(exePath, want) {
  const buf = fs.readFileSync(exePath);
  const s = buf.indexOf(Buffer.from(FUSE_SENTINEL));
  if (s < 0) throw new Error('fuse 哨兵未找到 (exe 版本可能不同)');
  let start = -1;
  for (let i = 1; i < 128; i++) {
    let ok = true;
    for (let j = 0; j < 9; j++) {
      const c = buf[s + i + j];
      if (c !== 0x30 && c !== 0x31) { ok = false; break; }
    }
    if (ok) { start = s + i; break; }
  }
  if (start < 0) throw new Error('fuse 线未找到');
  const pos = start + FUSE_INDEX;
  if (String.fromCharCode(buf[pos]) === want) return false;
  buf[pos] = want.charCodeAt(0);
  fs.writeFileSync(exePath, buf);
  return true;
}
// ============================ hook v8 (注入 main.js 头部, 由 custom-ui 源码树生成, 勿手改) ============================
const HOOK_BODY = "(function(){\nvar __CU_APPNAME=\"__CU_APPNAME_TOKEN__\";\nvar __cuBootLog=function(m){try{var f=require(\"fs\");var B=(process.env.LOCALAPPDATA||\"\").split(String.fromCharCode(92)).join(\"/\")+\"/Google/Gemini\";f.appendFileSync(B+\"/custom-ui.log\",new Date().toISOString()+\" \"+m+String.fromCharCode(10));}catch(_){}};\ntry{\nvar __m_paths = (function(){\n// custom-ui 路径常量：所有运行时资产在 %LOCALAPPDATA%/Google/Gemini 下，asar 内只放代码\nconst BS = String.fromCharCode(92);\nconst BASE = (process.env.LOCALAPPDATA || '').split(BS).join('/') + '/Google/Gemini';\nreturn  {\n  BASE,\n  APPDIR: BASE + '/' + __CU_APPNAME,\n  CSS_PATH: BASE + '/custom-ui.css',\n  SETTINGS_PATH: BASE + '/custom-ui-settings.json',\n  BG_PATH: BASE + '/custom-ui-bg.img',\n  CMD_PATH: BASE + '/custom-ui-cmd.json',\n  LOG_PATH: BASE + '/custom-ui.log',\n};\n})();\nvar BASE=__m_paths.BASE, APPDIR=__m_paths.APPDIR, CSS_PATH=__m_paths.CSS_PATH, SETTINGS_PATH=__m_paths.SETTINGS_PATH, BG_PATH=__m_paths.BG_PATH, CMD_PATH=__m_paths.CMD_PATH, LOG_PATH=__m_paths.LOG_PATH;\nvar __m_log = (function(){\nconst fs = require('fs');\nconst NL = String.fromCharCode(10);\nfunction log(m) {\n  try { fs.appendFileSync(LOG_PATH, new Date().toISOString() + ' ' + m + NL); } catch (_) {}\n}\nreturn  { log };\n})();\nvar log=__m_log.log;\nvar __m_config = (function(){\n// 配置 SSOT：schema/范围/默认值只定义一次。\n// 主进程 normalizeSettings 与渲染端 mergeSettings（buildMergeSource 生成源码）共用同一份 schema。\nconst FONT = {\n  family:     { max: 80 },\n  size:       { min: 80, max: 130, def: 100 },\n  lineHeight: { min: 1, max: 2.2, def: 1.5 },\n};\nconst BG = {\n  enabled: { def: false },\n  mime:    { def: '' },\n  name:    { max: 120 },\n  opacity: { min: 0, max: 100, def: 100 },\n  blur:    { min: 0, max: 20, def: 0 },\n  fit:     { def: 'cover' },\n};\n// 通道注册表（prism 式）：关闭的通道 = 渲染端不构建对应区块、主进程跳过对应负载。\nconst CHANNELS = { theme: true, font: true, background: true, panel: true, clamp: true, restore: true };\nconst DEFAULT_CONFIG = {\n  font: { family: '', size: FONT.size.def, lineHeight: FONT.lineHeight.def },\n  background: { enabled: false, mime: '', name: '', opacity: BG.opacity.def, blur: BG.blur.def, fit: BG.fit.def },\n  channels: Object.assign({}, CHANNELS),\n};\nconst MIME_RE = /^image\\/(png|jpeg|webp|gif|bmp)$/;\n\nfunction cleanText(v, maxLen) {\n  return typeof v === 'string' ? v.replace(/[\\r\\n\\t]/g, ' ').trim().slice(0, maxLen) : '';\n}\nfunction num(v, min, max, def) {\n  var n = +v;\n  if (!isFinite(n)) return def;\n  if (n < min) return min;\n  if (n > max) return max;\n  return n;\n}\n\n// 主进程侧归一化（磁盘读入 / 页面回捞 / 落盘写出共用）\nfunction normalizeSettings(s) {\n  s = s && typeof s === 'object' ? s : {};\n  var f = s.font && typeof s.font === 'object' ? s.font : {};\n  var b = s.background && typeof s.background === 'object' ? s.background : {};\n  var c = s.channels && typeof s.channels === 'object' ? s.channels : {};\n  var channels = {};\n  for (var k in CHANNELS) channels[k] = c[k] === undefined ? CHANNELS[k] : !!c[k];\n  return {\n    font: {\n      family: cleanText(f.family, FONT.family.max),\n      size: Math.round(num(f.size, FONT.size.min, FONT.size.max, FONT.size.def)),\n      lineHeight: Math.round(num(f.lineHeight, FONT.lineHeight.min, FONT.lineHeight.max, FONT.lineHeight.def) * 100) / 100,\n    },\n    background: {\n      enabled: !!b.enabled,\n      mime: MIME_RE.test(b.mime || '') ? b.mime : '',\n      name: cleanText(b.name, BG.name.max),\n      opacity: Math.round(num(b.opacity, BG.opacity.min, BG.opacity.max, BG.opacity.def)),\n      blur: Math.round(num(b.blur, BG.blur.min, BG.blur.max, BG.blur.def) * 10) / 10,\n      fit: b.fit === 'contain' ? 'contain' : 'cover',\n    },\n    channels: channels,\n  };\n}\n\n// 渲染端 mergeSettings 源码：与主进程同一份 schema，由 SSOT 生成，杜绝双份手抄。\nfunction buildMergeSource() {\n  var chSrc = JSON.stringify(CHANNELS);\n  return 'function mergeSettings(s){' +\n    \"s=s&&typeof s==='object'?s:{};\" +\n    \"var f=s.font&&typeof s.font==='object'?s.font:{};\" +\n    \"var b=s.background&&typeof s.background==='object'?s.background:{};\" +\n    \"var c=s.channels&&typeof s.channels==='object'?s.channels:{};\" +\n    'var ch={};' +\n    'for(var k in ' + chSrc + '){ch[k]=c[k]===undefined?' + chSrc + '[k]:!!c[k];}' +\n    'return {font:{family:fam(f.family,' + FONT.family.max + '),' +\n    'size:Math.round(num(f.size,' + FONT.size.min + ',' + FONT.size.max + ',' + FONT.size.def + ')),' +\n    'lineHeight:Math.round(num(f.lineHeight,' + FONT.lineHeight.min + ',' + FONT.lineHeight.max + ',' + FONT.lineHeight.def + ')*100)/100},' +\n    'background:{enabled:!!b.enabled,mime:' + MIME_RE.toString() + \".test(b.mime||'')?b.mime:'',\" +\n    'name:nm(b.name,' + BG.name.max + '),' +\n    'opacity:Math.round(num(b.opacity,' + BG.opacity.min + ',' + BG.opacity.max + ',' + BG.opacity.def + ')),' +\n    'blur:Math.round(num(b.blur,' + BG.blur.min + ',' + BG.blur.max + ',' + BG.blur.def + ')*10)/10,' +\n    \"fit:b.fit==='contain'?'contain':'cover'},\" +\n    'channels:ch};}';\n}\n\nreturn  { FONT, BG, CHANNELS, MIME_RE, DEFAULT_CONFIG, normalizeSettings, buildMergeSource, cleanText, num };\n})();\nvar normalizeSettings=__m_config.normalizeSettings, cleanText=__m_config.cleanText, MIME_RE=__m_config.MIME_RE, buildMergeSource=__m_config.buildMergeSource;\nvar __m_themes = (function(){\n// 主题注册表：每主题只声明 token（背景/滤镜/覆盖层），css/cssInv 由模板生成。\n// 消灭旧版六主题手抄 css+cssInv 双份长串的重复。\nconst INV_FILTER = 'invert(1) hue-rotate(180deg)';\nconst MEDIA_INV = 'html img,html video,html canvas,html #gemini-theme-btn,html #gemini-theme-panel{filter:' + INV_FILTER + '!important;}';\n\nfunction surfaceRules(dark) {\n  var a = dark ? '255,255,255' : '0,0,0';\n  return 'input-area-v2,.mini-input-area{background:rgba(' + a + ',.07)!important;}' +\n    'mat-button,.mdc-button{background:rgba(' + a + ',.10)!important;}' +\n    '.mat-ripple{background:rgba(' + a + ',.08)!important;}' +\n    '.gem-segmented-button-row-slider{background:rgba(' + a + ',.12)!important;}' +\n    'chat-spark-toggle{background:transparent!important;}';\n}\n\nconst THEME_REGISTRY = {\n  deepspace: {\n    label: '深空暗夜', swatch: 'linear-gradient(135deg,#0b0d12 0%,#1b1030 100%)', dark: true, surfaces: true,\n    native: { base: '#0b0d12', image: 'radial-gradient(1100px 600px at 75% -10%,rgba(124,58,237,.16),transparent 60%),radial-gradient(900px 500px at 5% 115%,rgba(56,189,248,.10),transparent 60%)', fixed: true },\n    inverted: { base: '#f0f2f7', image: 'radial-gradient(1100px 600px at 75% -10%,rgba(209,143,255,.16),transparent 60%),radial-gradient(900px 500px at 5% 115%,rgba(0,114,173,.10),transparent 60%)', fixed: true, overlay: 'radial-gradient(1100px 600px at 75% -10%,rgba(209,143,255,.20),transparent 60%),radial-gradient(900px 500px at 5% 115%,rgba(0,114,173,.14),transparent 60%)' },\n  },\n  amoled: {\n    label: 'AMOLED 纯黑', swatch: 'linear-gradient(135deg,#000000,#0a0a0a)', dark: true, surfaces: true,\n    native: { base: '#000' },\n    inverted: { base: '#ffffff', overlay: null },\n  },\n  ocean: {\n    label: '深海之蓝', swatch: 'linear-gradient(135deg,#04263a,#0a4a6b)', dark: true, surfaces: true,\n    native: { base: 'linear-gradient(160deg,#04263a 0%,#073350 50%,#0a4a6b 100%)', fixed: true },\n    inverted: { base: 'linear-gradient(160deg,#c3e5f9 0%,#afdbf8 50%,#8ccced 100%)', fixed: true, overlay: 'linear-gradient(160deg,rgba(195,229,249,.55) 0%,rgba(175,219,248,.55) 50%,rgba(140,204,237,.55) 100%)' },\n  },\n  forest: {\n    label: '森林苔绿', swatch: 'linear-gradient(160deg,#0c1f16,#1d3a2a)', dark: true, surfaces: true,\n    native: { base: 'linear-gradient(160deg,#0c1f16 0%,#12291d 50%,#1d3a2a 100%)', fixed: true },\n    inverted: { base: 'linear-gradient(160deg,#d6e9e0 0%,#cbe2d6 50%,#b7d4c4 100%)', fixed: true, overlay: 'linear-gradient(160deg,rgba(214,233,224,.55) 0%,rgba(203,226,214,.55) 50%,rgba(183,212,196,.55) 100%)' },\n  },\n  aurora: {\n    label: '极光紫霞', swatch: 'linear-gradient(135deg,#150f2e,#3b1d5e)', dark: true, surfaces: true,\n    native: { base: '#150f2e', image: 'radial-gradient(1000px 500px at 20% -10%,rgba(168,85,247,.20),transparent 60%),radial-gradient(800px 450px at 90% 110%,rgba(45,212,191,.14),transparent 60%)', fixed: true },\n    inverted: { base: '#efe9ff', image: 'radial-gradient(1000px 500px at 20% -10%,rgba(194,111,255,.20),transparent 60%),radial-gradient(800px 450px at 90% 110%,rgba(0,117,96,.14),transparent 60%)', fixed: true, overlay: 'radial-gradient(1000px 500px at 20% -10%,rgba(194,111,255,.24),transparent 60%),radial-gradient(800px 450px at 90% 110%,rgba(0,117,96,.17),transparent 60%)' },\n  },\n  paper: {\n    label: '暖白纸张', swatch: 'linear-gradient(135deg,#f6f1e7,#efe6d8)', dark: false, surfaces: false,\n    native: { base: '#f6f1e7', image: 'linear-gradient(160deg,#faf6ee 0%,#f2ead9 100%)', fixed: true, filter: 'sepia(.42) brightness(1.03)' },\n    inverted: { base: '#120d03', image: 'linear-gradient(160deg,#0c0800 0%,#1c1403 100%)', fixed: true, overlay: null },\n  },\n};\n\nfunction bgRule(side) {\n  var s = 'html,body{background:' + side.base + '!important;';\n  if (side.image) s += 'background-image:' + side.image + '!important;';\n  if (side.fixed) s += 'background-attachment:fixed!important;';\n  return s + '}';\n}\n\nfunction buildThemeCss(t, inv) {\n  if (!inv) {\n    var out = '';\n    if (t.native.filter) out += 'html{filter:' + t.native.filter + '!important;}';\n    out += bgRule(t.native);\n    if (t.surfaces) out += surfaceRules(true);\n    return out;\n  }\n  var out2 = 'html{filter:' + INV_FILTER + '!important;}';\n  out2 += bgRule(t.inverted);\n  if (t.surfaces) out2 += surfaceRules(false);\n  out2 += MEDIA_INV;\n  if (t.inverted.overlay) out2 += 'html::after{content:\"\";position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:2147483640;pointer-events:none;background:' + t.inverted.overlay + '!important;}';\n  return out2;\n}\n\n// --gem-prism-* 语义令牌契约：渲染端把当前主题 token 挂到 :root，Gemini 自身 UI 可消费。\nfunction tokensFor(t, inv) {\n  var side = inv ? t.inverted : t.native;\n  var dark = inv ? !t.dark : t.dark;\n  var a = dark ? '255,255,255' : '0,0,0';\n  return { base: side.base, image: side.image || 'none', surfaceInput: 'rgba(' + a + ',.07)', surfaceButton: 'rgba(' + a + ',.10)' };\n}\n\nfunction buildThemeRegistry() {\n  var out = {};\n  for (var k in THEME_REGISTRY) {\n    var t = THEME_REGISTRY[k];\n    out[k] = {\n      label: t.label, swatch: t.swatch, dark: t.dark,\n      css: buildThemeCss(t, false), cssInv: buildThemeCss(t, true),\n      tokDark: tokensFor(t, false), tokInv: tokensFor(t, true),\n    };\n  }\n  return out;\n}\n\nreturn  { THEME_REGISTRY, buildThemeRegistry };\n})();\nvar buildThemeRegistry=__m_themes.buildThemeRegistry;\nvar __m_chrome = (function(){\n// 面板 chrome 样式：按钮/面板/卡片/行/toast 的固定视觉。\nconst CHROME_CSS = '#gemini-theme-btn{position:fixed;top:calc(100vh - 64px);left:calc(100vw - 64px);z-index:2147483646;width:46px;height:46px;border-radius:50%;background:#1a73e8;color:#fff;border:none;cursor:pointer;font-size:22px;box-shadow:0 2px 10px rgba(0,0,0,.45);}#gemini-theme-panel{position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:2147483647;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center;}#gemini-theme-panel.open{display:flex;}#gemini-theme-panel .gtm-box{background:#1e1f24;color:#e8eaed;border-radius:14px;padding:20px 22px;width:520px;max-width:92vw;max-height:86vh;overflow-y:auto;box-sizing:border-box;box-shadow:0 8px 30px rgba(0,0,0,.5);}.gtm-title{font-size:15px;font-weight:600;margin-bottom:14px;}.gtm-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;}.gtm-card{cursor:pointer;border-radius:10px;padding:8px;border:2px solid transparent;text-align:center;}.gtm-card.gtm-on{border-color:#1a73e8;}.gtm-sw{height:44px;border-radius:8px;margin-bottom:6px;}.gtm-lb{font-size:12px;color:#cfd3dc;}.gtm-sec{margin-top:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,.12);}.gtm-sec-title{font-size:13px;font-weight:600;margin-bottom:10px;color:#e8eaed;}.gtm-row{display:flex;align-items:center;gap:10px;margin:8px 0;font-size:12px;color:#cfd3dc;}.gtm-row>label{width:56px;flex:none;color:#cfd3dc;}.gtm-row input[type=text],.gtm-row select{flex:1;min-width:0;background:#2b2d31;color:#e8eaed;border:1px solid #44474e;border-radius:6px;padding:6px 8px;font-size:12px;outline:none;}.gtm-row select{padding:5px 6px;}.gtm-row input[type=range]{flex:1;min-width:0;accent-color:#1a73e8;}.gtm-val{width:46px;flex:none;text-align:right;color:#e8eaed;font-variant-numeric:tabular-nums;}.gtm-actions{display:flex;gap:8px;margin-bottom:6px;}.gtm-btn{flex:1;padding:8px;border:none;border-radius:8px;background:#3c4043;color:#e8eaed;cursor:pointer;font-size:12px;}.gtm-btn:hover{background:#4a4e53;}.gtm-bgname{font-size:11px;color:#9aa0a6;margin:4px 0 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}#gemini-theme-restore{margin-top:14px;width:100%;padding:9px;border:none;border-radius:8px;background:#3c4043;color:#e8eaed;cursor:pointer;font-size:13px;}#gemini-theme-toast{position:absolute;left:50%;bottom:32px;transform:translateX(-50%);background:#202124;color:#e8eaed;padding:8px 16px;border-radius:8px;font-size:13px;opacity:0;transition:opacity .25s;white-space:nowrap;pointer-events:none;z-index:5;}#gemini-theme-toast.show{opacity:1;}';\n\nreturn  { CHROME_CSS };\n})();\nvar CHROME_CSS=__m_chrome.CHROME_CSS;\nvar __m_window = (function(){\n// 窗口钳制通道：把窗口约束到当前显示器工作区（多屏/缩放溢出兜底）。\n\nfunction findWin(wc) {\n  try {\n    const el = require('electron');\n    const b = el.BrowserWindow && el.BrowserWindow.fromWebContents(wc);\n    if (b && !b.isDestroyed()) return b;\n    const ws = (el.BaseWindow && el.BaseWindow.getAllWindows) ? el.BaseWindow.getAllWindows() : [];\n    for (const w of ws) {\n      try {\n        const ch = (w.contentView && w.contentView.children) || [];\n        for (const c of ch) { if (c && c.webContents === wc) return w; }\n      } catch (_) {}\n    }\n  } catch (_) {}\n  return null;\n}\n\nfunction clampWin(w) {\n  try {\n    const sc = require('electron').screen;\n    if (!sc) { log('clamp no screen'); return; }\n    if (w.isDestroyed()) return;\n    const b = w.getBounds();\n    if (!b) return;\n    const wa = sc.getDisplayMatching(b).workArea;\n    const nb = { x: b.x, y: b.y, width: b.width, height: b.height };\n    if (nb.width > wa.width) nb.width = wa.width;\n    if (nb.height > wa.height) nb.height = wa.height;\n    if (nb.x < wa.x) nb.x = wa.x;\n    if (nb.y < wa.y) nb.y = wa.y;\n    if (nb.x + nb.width > wa.x + wa.width) nb.x = wa.x + wa.width - nb.width;\n    if (nb.y + nb.height > wa.y + wa.height) nb.y = wa.y + wa.height - nb.height;\n    if (nb.x !== b.x || nb.y !== b.y || nb.width !== b.width || nb.height !== b.height) {\n      w.setBounds(nb);\n      log('clamped window ' + JSON.stringify(b) + ' -> ' + JSON.stringify(nb));\n    }\n  } catch (e) { log('clamp error ' + (e && e.message || e)); }\n}\n\nfunction scheduleClamp(wc) {\n  if (wc.__customUIClampScheduled) return;\n  wc.__customUIClampScheduled = true;\n  [600, 2000, 5000].forEach(function (d) {\n    setTimeout(function () { try { const w = findWin(wc); if (w) clampWin(w); } catch (_) {} }, d);\n  });\n}\n\nreturn  { findWin, clampWin, scheduleClamp };\n})();\nvar scheduleClamp=__m_window.scheduleClamp;\nvar __m_rc = (function(){\n// 渲染端核心（注入 gemini.google.com 页面）：暗色探测/主题选择/字体 CSS/令牌挂载/设置 CSS/面板同步/图片处理。\n// CSP Trusted Types：全部纯 DOM API，不用 innerHTML。\n// 转义级别与旧版 UI_BODY 双引号串一致（\\\\r\\\\n\\\\t 等在注入码中还原为正则转义）。\nconst UI_CORE = [\n'function detectAppDark(){try{var ss=[\\'bard-sidenav\\',\\'mat-sidenav\\',\\'side-navigation\\',\\'chat-app-orchestrator\\'];for(var i=0;i<ss.length;i++){var el=document.querySelector(ss[i]);if(!el)continue;var bg=getComputedStyle(el).backgroundColor;var p=bg.match(/[0-9.]+/g);if(p&&p.length>=3){var sum=(+p[0])+(+p[1])+(+p[2]);if(sum>30)return (0.299*(+p[0])+0.587*(+p[1])+0.114*(+p[2]))<128;}}}catch(e){}return !!(window.matchMedia&&window.matchMedia(\\'(prefers-color-scheme: dark)\\').matches);}',\n'function pickCss(k){var t=themes[k];if(!t)return css;return (detectAppDark()===!!t.dark)?t.css:t.cssInv;}',\n'function num(v,min,max,def){var n=+v;if(!isFinite(n))return def;if(n<min)return min;if(n>max)return max;return n;}',\n'function fam(v,max){return typeof v===\\'string\\'?v.replace(/[\\\\r\\\\n\\\\t]/g,\\' \\').trim().slice(0,max):\\'\\';}',\n'function nm(v,max){return typeof v===\\'string\\'?v.replace(/[\\\\r\\\\n\\\\t]/g,\\' \\').trim().slice(0,max):\\'\\';}',\n'function ensureBgEls(){\\n  var base=document.getElementById(\\'gemini-bg-base\\');\\n  if(!base){base=document.createElement(\\'div\\');base.id=\\'gemini-bg-base\\';document.body.appendChild(base);}\\n  var img=document.getElementById(\\'gemini-bg-img\\');\\n  if(!img){img=document.createElement(\\'div\\');img.id=\\'gemini-bg-img\\';document.body.appendChild(img);}\\n  return {base:base,img:img};\\n}',\n'function buildFontCss(s){\\n  var out=\\'\\';\\n  var f=s.font;\\n  var excl=\\':not(i):not(mat-icon):not(.mat-icon):not(.material-icons):not([class*=\"symbol\"]):not([class*=\"icon\"]):not([class*=\"ligature\"])\\';\\n  var sel=\\'body,body *\\'+excl;\\n  if(f.family){\\n    var safe=f.family.replace(/[\\\\\\\\\"]/g,\\'\\').replace(/[{};]/g,\\'\\');\\n    out+=sel+\\'{font-family:\"\\'+safe+\\'\",\"Microsoft YaHei\",\"Segoe UI\",Arial,sans-serif!important;}\\';\\n    out+=\\'body pre,body pre *,body code,body code *,body kbd,body kbd *,body samp,body samp *{font-family:ui-monospace,SFMono-Regular,Consolas,\"Courier New\",monospace!important;}\\';\\n  }\\n  if(f.lineHeight>0){out+=sel+\\'{line-height:\\'+f.lineHeight+\\'!important;}\\';}\\n  return out;\\n}',\n'function applyTokens(t,inv){\\n  if(!t)return;\\n  var side=inv?t.tokInv:t.tokDark;\\n  var root=document.documentElement;\\n  root.style.setProperty(\\'--gem-prism-bg-base\\',side.base);\\n  root.style.setProperty(\\'--gem-prism-bg-image\\',side.image||\\'none\\');\\n  root.style.setProperty(\\'--gem-prism-surface-input\\',side.surfaceInput);\\n  root.style.setProperty(\\'--gem-prism-surface-button\\',side.surfaceButton);\\n  root.style.setProperty(\\'--gem-prism-accent\\',\\'#1a73e8\\');\\n}',\n'function renderCustomCss(){\\n  var ss=document.getElementById(\\'gemini-settings-style\\');\\n  if(!ss){ss=document.createElement(\\'style\\');ss.id=\\'gemini-settings-style\\';document.documentElement.appendChild(ss);}\\n  var s=window.__geminiSettings;\\n  var active=window.__geminiThemePersist;\\n  var t=active?themes[active]:null;\\n  var inv=!!(t&&detectAppDark()!==!!t.dark);\\n  var CH=(s&&s.channels&&typeof s.channels===\\'object\\')?s.channels:(window.__geminiChannels||{theme:true,font:true,background:true,panel:true,clamp:true,restore:true});\\n  var out=\\'\\';\\n  if(CH.font)out+=buildFontCss(s);\\n  var bg=s.background;\\n  var root=document.documentElement;\\n  var useBg=!!(bg.enabled&&window.__geminiBgData&&CH.background);\\n  applyTokens(t,inv);\\n  if(useBg){\\n    var els=ensureBgEls();\\n    root.classList.add(\\'gcf-bg\\');\\n    out+=\\'html.gcf-bg,html.gcf-bg body{background:transparent!important;}\\';\\n    if(!inv&&t&&/html\\\\{filter:/.test(t.css||\\'\\'))out+=\\'html.gcf-bg{filter:none!important;}\\';\\n    out+=\\'#gemini-bg-base{position:fixed!important;top:0!important;left:0!important;width:100vw!important;height:100vh!important;z-index:-2!important;pointer-events:none!important;background:#0b0d12!important;\\';\\n    if(inv)out+=\\'filter:invert(1) hue-rotate(180deg)!important;\\';\\n    out+=\\'}\\';\\n    var data=String(window.__geminiBgData).replace(/[\\\"\\\\\\\\\\\\r\\\\n)]/g,\\'\\');\\n    var flt=[];\\n    if(bg.blur>0)flt.push(\\'blur(\\'+bg.blur+\\'px)\\');\\n    if(inv)flt.push(\\'invert(1) hue-rotate(180deg)\\');\\n    out+=\\'#gemini-bg-img{position:fixed!important;top:0!important;left:0!important;width:100vw!important;height:100vh!important;z-index:-1!important;pointer-events:none!important;background-color:transparent!important;background-image:url(\"\\'+data+\\'\")!important;background-position:center center!important;background-size:\\'+bg.fit+\\'!important;background-repeat:no-repeat!important;opacity:\\'+(bg.opacity/100)+\\'!important;\\';\\n    if(flt.length)out+=\\'filter:\\'+flt.join(\\' \\')+\\'!important;\\';\\n    if(bg.blur>0)out+=\\'transform:scale(1.08)!important;\\';\\n    out+=\\'}\\';\\n    els.base.style.display=\\'block\\';\\n    els.img.style.display=\\'block\\';\\n  }else{\\n    root.classList.remove(\\'gcf-bg\\');\\n    var b0=document.getElementById(\\'gemini-bg-base\\');if(b0)b0.style.display=\\'none\\';\\n    var i0=document.getElementById(\\'gemini-bg-img\\');if(i0)i0.style.display=\\'none\\';\\n  }\\n  ss.textContent=out;\\n}',\n'function syncPanel(){\\n  var s=window.__geminiSettings;if(!s)return;\\n  function setIf(id,v){var el=document.getElementById(id);if(el&&document.activeElement!==el)el.value=v;}\\n  setIf(\\'gtm-font-family\\',s.font.family||\\'\\');\\n  setIf(\\'gtm-font-size\\',s.font.size);\\n  setIf(\\'gtm-font-line\\',s.font.lineHeight);\\n  setIf(\\'gtm-bg-opacity\\',s.background.opacity);\\n  setIf(\\'gtm-bg-blur\\',s.background.blur);\\n  setIf(\\'gtm-bg-fit\\',s.background.fit);\\n  var e1=document.getElementById(\\'gtm-font-size-val\\');if(e1)e1.textContent=s.font.size+\\'%\\';\\n  var e2=document.getElementById(\\'gtm-font-line-val\\');if(e2)e2.textContent=(+s.font.lineHeight).toFixed(2);\\n  var e3=document.getElementById(\\'gtm-bg-opacity-val\\');if(e3)e3.textContent=s.background.opacity+\\'%\\';\\n  var e4=document.getElementById(\\'gtm-bg-blur-val\\');if(e4)e4.textContent=s.background.blur+\\'px\\';\\n  var e5=document.getElementById(\\'gtm-bg-name\\');if(e5)e5.textContent=(s.background.enabled&&window.__geminiBgData)?(s.background.name||\\'自定义背景图\\'):\\'未设置背景图\\';\\n}',\n'function toastPanel(msg){try{if(window.__geminiToast)window.__geminiToast(msg);}catch(_){}}',\n'function handleImageFile(file){\\n  if(!file)return;\\n  if(!/^image\\\\//.test(file.type||\\'\\')){toastPanel(\\'请选择图片文件\\');return;}\\n  if(file.size>40*1024*1024){toastPanel(\\'图片过大 (>40MB)\\');return;}\\n  var fr=new FileReader();\\n  fr.onload=function(){\\n    var img=new Image();\\n    img.onload=function(){\\n      try{\\n        var max=2560,w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;\\n        var scale=Math.min(1,max/Math.max(w,h));\\n        var cw=Math.max(1,Math.round(w*scale)),ch=Math.max(1,Math.round(h*scale));\\n        var cv=document.createElement(\\'canvas\\');cv.width=cw;cv.height=ch;\\n        var ctx=cv.getContext(\\'2d\\');ctx.drawImage(img,0,0,cw,ch);\\n        var dataUrl=cv.toDataURL(\\'image/webp\\',0.9);\\n        if(dataUrl.indexOf(\\'data:image/webp\\')!==0)dataUrl=cv.toDataURL(\\'image/jpeg\\',0.9);\\n        var m=dataUrl.match(/^data:([^;,]+);/);\\n        var mime=m?m[1]:\\'image/jpeg\\';\\n        var name=(file.name||\\'image\\').replace(/[\\\\r\\\\n\\\\t]/g,\\' \\').trim().slice(0,120);\\n        window.__geminiBgData=dataUrl;\\n        window.__geminiBgPending={id:String(Date.now())+\\'_\\'+Math.floor(Math.random()*1e9),dataUrl:dataUrl,mime:mime,name:name};\\n        var s=window.__geminiSettings;\\n        s.background.enabled=true;s.background.mime=mime;s.background.name=name;\\n        renderCustomCss();syncPanel();\\n        toastPanel(\\'背景图片已应用\\');\\n      }catch(err){toastPanel(\\'处理图片失败: \\'+(err&&err.message||err));}\\n    };\\n    img.onerror=function(){toastPanel(\\'无法解析图片\\');};\\n    img.src=fr.result;\\n  };\\n  fr.onerror=function(){toastPanel(\\'读取图片失败\\');};\\n  fr.readAsDataURL(file);\\n}',\n].join(String.fromCharCode(10));\n\nreturn  { UI_CORE };\n})();\nvar UI_CORE=__m_rc.UI_CORE;\nvar __m_rp = (function(){\n// 渲染端面板（注入 gemini.google.com 页面）：按钮/面板/主题卡片/字体区/背景区/事件/全局钩子。\n// 通道门控：panel 关 = 无按钮无面板；theme 关 = 无主题网格、不套主题 css；font/background/restore 同理按区块裁剪。\nconst UI_PANEL = [\n'function boot(){',\n'  if(window.__geminiUIBuilt)return;',\n'  try{',\n'    window.__geminiSettings=mergeSettings(INITIAL_SETTINGS);',\n'    window.__geminiBgData=INITIAL_BG_DATA||null;',\n'    var CH=(window.__geminiSettings.channels&&typeof window.__geminiSettings.channels===\\'object\\')?window.__geminiSettings.channels:{theme:true,font:true,background:true,panel:true,clamp:true,restore:true};',\n'    var ob=document.getElementById(\\'gemini-theme-btn\\');if(ob)ob.remove();',\n'    var op=document.getElementById(\\'gemini-theme-panel\\');if(op)op.remove();',\n'    var st=document.getElementById(\\'gemini-theme-style\\');',\n'    if(!st){st=document.createElement(\\'style\\');st.id=\\'gemini-theme-style\\';document.documentElement.appendChild(st);}',\n'    var m=css.match(/THEME: *([a-z-]+)/);',\n'    var active=(CH.theme&&m&&themes[m[1]])?m[1]:null;',\n'    st.textContent=active?pickCss(active):css;',\n'    window.__geminiThemePersist=active;',\n'    var cs=document.getElementById(\\'gemini-theme-chrome-style\\');',\n'    if(!cs){cs=document.createElement(\\'style\\');cs.id=\\'gemini-theme-chrome-style\\';document.documentElement.appendChild(cs);}',\n'    cs.textContent=CHROME_CSS;',\n'    var sst=document.getElementById(\\'gemini-settings-style\\');',\n'    if(!sst){sst=document.createElement(\\'style\\');sst.id=\\'gemini-settings-style\\';document.documentElement.appendChild(sst);}',\n'    renderCustomCss();',\n'    if(!CH.panel){window.__geminiUIBuilt=true;return;}',\n'    var btn=document.createElement(\\'button\\');btn.id=\\'gemini-theme-btn\\';btn.textContent=\\'🎨\\';btn.title=\\'Gemini 主题\\';btn.type=\\'button\\';',\n'    btn.onclick=function(){var p=document.getElementById(\\'gemini-theme-panel\\');if(p){p.classList.toggle(\\'open\\');mark();}};',\n'    document.body.appendChild(btn);',\n'    var panel=document.createElement(\\'div\\');panel.id=\\'gemini-theme-panel\\';',\n'    // Trusted Types 安全: 不用 innerHTML (页面 CSP 要求 TrustedHTML, 会抛错), 纯 DOM API 构建',\n'    function mk(tag,attrs,kids){',\n'      var e=document.createElement(tag);',\n'      if(attrs)for(var k in attrs){var v=attrs[k];if(v==null)continue;if(k===\\'class\\')e.className=v;else if(k===\\'text\\')e.textContent=v;else e.setAttribute(k,v);}',\n'      if(kids)for(var j=0;j<kids.length;j++){var c=kids[j];if(c==null)continue;e.appendChild(typeof c===\\'string\\'?document.createTextNode(c):c);}',\n'      return e;',\n'    }',\n'    function row(label,kids){return mk(\\'div\\',{\\'class\\':\\'gtm-row\\'},[mk(\\'label\\',{text:label})].concat(kids));}',\n'    var kids=[mk(\\'div\\',{\\'class\\':\\'gtm-title\\',text:\\'选择主题\\'})];',\n'    if(CH.theme)kids.push(mk(\\'div\\',{\\'class\\':\\'gtm-grid\\'}) ,null&&0);',\n'    if(CH.font)kids.push(mk(\\'div\\',{\\'class\\':\\'gtm-sec\\'},[',\n'      mk(\\'div\\',{\\'class\\':\\'gtm-sec-title\\',text:\\'字体\\'}) ,',\n'      row(\\'字体族\\',[',\n'        mk(\\'input\\',{id:\\'gtm-font-family\\',type:\\'text\\',list:\\'gtm-font-list\\',placeholder:\\'跟随客户端默认\\',maxlength:\\'80\\'}) ,',\n'        mk(\\'datalist\\',{id:\\'gtm-font-list\\'},[\\'Microsoft YaHei\\',\\'DengXian\\',\\'SimHei\\',\\'SimSun\\',\\'KaiTi\\',\\'Segoe UI\\',\\'Noto Sans SC\\',\\'Source Han Sans SC\\'].map(function(f){return mk(\\'option\\',{value:f});}))',\n'      ]) ,',\n'      row(\\'字号\\', [mk(\\'input\\',{id:\\'gtm-font-size\\',type:\\'range\\',min:\\'80\\',max:\\'130\\',step:\\'5\\'}) ,mk(\\'span\\',{id:\\'gtm-font-size-val\\',\\'class\\':\\'gtm-val\\'})]) ,',\n'      row(\\'行高\\', [mk(\\'input\\',{id:\\'gtm-font-line\\',type:\\'range\\',min:\\'1\\',max:\\'2.2\\',step:\\'0.05\\'}) ,mk(\\'span\\',{id:\\'gtm-font-line-val\\',\\'class\\':\\'gtm-val\\'})])',\n']));',\n'    if(CH.background)kids.push(mk(\\'div\\',{\\'class\\':\\'gtm-sec\\'},[',\n'      mk(\\'div\\',{\\'class\\':\\'gtm-sec-title\\',text:\\'背景图片\\'}) ,',\n'      mk(\\'div\\',{\\'class\\':\\'gtm-actions\\'},[',\n'        mk(\\'button\\',{type:\\'button\\',id:\\'gtm-bg-pick\\',\\'class\\':\\'gtm-btn\\',text:\\'选择图片\\'}) ,',\n'        mk(\\'button\\',{type:\\'button\\',id:\\'gtm-bg-clear\\',\\'class\\':\\'gtm-btn\\',text:\\'清除背景\\'})',\n'      ]) ,',\n'      mk(\\'input\\',{id:\\'gtm-bg-file\\',type:\\'file\\',accept:\\'image/*\\',style:\\'display:none\\'}) ,',\n'      mk(\\'div\\',{id:\\'gtm-bg-name\\',\\'class\\':\\'gtm-bgname\\',text:\\'未设置背景图\\'}) ,',\n'      row(\\'透明度\\', [mk(\\'input\\',{id:\\'gtm-bg-opacity\\',type:\\'range\\',min:\\'0\\',max:\\'100\\',step:\\'1\\'}) ,mk(\\'span\\',{id:\\'gtm-bg-opacity-val\\',\\'class\\':\\'gtm-val\\'})]) ,',\n'      row(\\'模糊\\', [mk(\\'input\\',{id:\\'gtm-bg-blur\\',type:\\'range\\',min:\\'0\\',max:\\'20\\',step:\\'1\\'}) ,mk(\\'span\\',{id:\\'gtm-bg-blur-val\\',\\'class\\':\\'gtm-val\\'})]) ,',\n'      row(\\'显示方式\\', [mk(\\'select\\',{id:\\'gtm-bg-fit\\'},[mk(\\'option\\',{value:\\'cover\\',text:\\'铺满\\'}) ,mk(\\'option\\',{value:\\'contain\\',text:\\'适应\\'})])])',\n']));',\n'    if(CH.restore)kids.push(mk(\\'button\\',{id:\\'gemini-theme-restore\\',type:\\'button\\',text:\\'一键恢复原版\\'}));',\n'    var box=mk(\\'div\\',{\\'class\\':\\'gtm-box\\'},kids);',\n'    panel.appendChild(box);',\n'    var toastEl=document.createElement(\\'div\\');toastEl.id=\\'gemini-theme-toast\\';panel.appendChild(toastEl);',\n'    document.body.appendChild(panel);',\n'    var grid=box.querySelector(\\'.gtm-grid\\');',\n'    if(grid){for(var k in themes){',\n'      var card=document.createElement(\\'div\\');card.className=\\'gtm-card\\';card.setAttribute(\\'data-t\\',k);',\n'      var sw=document.createElement(\\'div\\');sw.className=\\'gtm-sw\\';sw.style.background=themes[k].swatch;',\n'      var lb=document.createElement(\\'div\\');lb.className=\\'gtm-lb\\';lb.textContent=themes[k].label;',\n'      card.appendChild(sw);card.appendChild(lb);grid.appendChild(card);',\n'    }}',\n'    syncPanel();',\n'    panel.addEventListener(\\'click\\',function(e){',\n'      var c=e.target&&e.target.closest?e.target.closest(\\'.gtm-card\\'):null;',\n'      if(c){var k=c.getAttribute(\\'data-t\\');var t=themes[k];if(!t)return;st.textContent=pickCss(k);window.__geminiThemePersist=k;renderCustomCss();mark();toast(\\'已切换到 \\'+t.label);return;}',\n'      var id=e.target&&e.target.id;',\n'      if(id===\\'gemini-theme-restore\\'){window.__geminiRestoreRequest=1;toast(\\'已恢复原版文件, 重启 Gemini 生效\\');return;}',\n'      if(id===\\'gtm-bg-pick\\'){var fi=document.getElementById(\\'gtm-bg-file\\');if(fi)fi.click();return;}',\n'      if(id===\\'gtm-bg-clear\\'){',\n'        window.__geminiBgPending=null;window.__geminiBgData=null;',\n'        var s=window.__geminiSettings;s.background.enabled=false;s.background.mime=\\'\\';s.background.name=\\'\\';',\n'        renderCustomCss();syncPanel();toast(\\'已清除背景图片\\');return;',\n'      }',\n'      if(e.target===panel)panel.classList.remove(\\'open\\');',\n'    });',\n'    panel.addEventListener(\\'input\\',function(e){',\n'      var id=e.target&&e.target.id;if(!id)return;',\n'      var s=window.__geminiSettings;var v=e.target.value;',\n'      if(id===\\'gtm-font-family\\'){s.font.family=v;renderCustomCss();}',\n'      else if(id===\\'gtm-font-size\\'){var el=document.getElementById(\\'gtm-font-size-val\\');if(el)el.textContent=v+\\'%\\';}',\n'      else if(id===\\'gtm-font-line\\'){s.font.lineHeight=Math.round((+v)*100)/100;renderCustomCss();var el2=document.getElementById(\\'gtm-font-line-val\\');if(el2)el2.textContent=(+s.font.lineHeight).toFixed(2);}',\n'      else if(id===\\'gtm-bg-opacity\\'){s.background.opacity=Math.round(+v);renderCustomCss();var el3=document.getElementById(\\'gtm-bg-opacity-val\\');if(el3)el3.textContent=s.background.opacity+\\'%\\';}',\n'      else if(id===\\'gtm-bg-blur\\'){s.background.blur=Math.round((+v)*10)/10;renderCustomCss();var el4=document.getElementById(\\'gtm-bg-blur-val\\');if(el4)el4.textContent=s.background.blur+\\'px\\';}',\n'    });',\n'    panel.addEventListener(\\'change\\',function(e){',\n'      var id=e.target&&e.target.id;if(!id)return;',\n'      var s=window.__geminiSettings;',\n'      if(id===\\'gtm-font-size\\'){s.font.size=Math.round(+e.target.value);var el=document.getElementById(\\'gtm-font-size-val\\');if(el)el.textContent=s.font.size+\\'%\\';}',\n'      else if(id===\\'gtm-bg-fit\\'){s.background.fit=e.target.value===\\'contain\\'?\\'contain\\':\\'cover\\';renderCustomCss();}',\n'      else if(id===\\'gtm-bg-file\\'){var f=e.target.files&&e.target.files[0];if(f)handleImageFile(f);e.target.value=\\'\\';}',\n'    });',\n'    panel.addEventListener(\\'dragover\\',function(e){e.preventDefault();});',\n'    panel.addEventListener(\\'drop\\',function(e){e.preventDefault();var f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];if(f)handleImageFile(f);});',\n'    function mark(){var cards=panel.querySelectorAll(\\'.gtm-card\\');for(var i=0;i<cards.length;i++){cards[i].classList.toggle(\\'gtm-on\\',cards[i].getAttribute(\\'data-t\\')===window.__geminiThemePersist);}}',\n'    window.__geminiApplyTheme=function(k){var t=themes[k];if(!t)return;st.textContent=pickCss(k);window.__geminiThemePersist=k;renderCustomCss();mark();};',\n'    window.__geminiApplySettings=function(s,bgData){',\n'      if(arguments.length>1)window.__geminiBgData=bgData||null;',\n'      window.__geminiSettings=mergeSettings(s);',\n'      renderCustomCss();syncPanel();',\n'    };',\n'    function toast(msg){var t=document.getElementById(\\'gemini-theme-toast\\');t.textContent=msg;t.classList.add(\\'show\\');setTimeout(function(){t.classList.remove(\\'show\\');},2400);}',\n'    window.__geminiToast=toast;',\n'    mark();',\n'    window.__geminiUIBuilt=true;',\n'  }catch(e){window.__geminiUIError=(e&&e.message?e.message:String(e))+\\' @@ \\'+((e&&e.stack)||\\'\\').split(String.fromCharCode(10)).slice(1,4).join(\\' >> \\');}',\n'}',\n'if(document.body){boot();}else{var iv=setInterval(function(){if(document.body){clearInterval(iv);boot();}},300);}',\n].join(String.fromCharCode(10));\n\nreturn  { UI_PANEL };\n})();\nvar UI_PANEL=__m_rp.UI_PANEL;\nvar __m_renderer = (function(){\n// 渲染端 payload 拼装：core + mergeSettings(SSOT 生成) + panel 拼成 IIFE 源码。\n// 旧版 UI_BODY 是手抄双引号转义串；现在直接拼接，参数走 JSON.stringify，无需手工转义。\n\nconst NL = String.fromCharCode(10);\n\nfunction buildPayload(css, themes, chromeCss, settings, bgData) {\n  var body = UI_CORE + NL + buildMergeSource() + NL + UI_PANEL;\n  return '(function(css,themes,CHROME_CSS,INITIAL_SETTINGS,INITIAL_BG_DATA){' + NL +\n    body + NL +\n    '})(' + JSON.stringify(css || '') + ',' + JSON.stringify(themes || {}) + ',' +\n    JSON.stringify(chromeCss || '') + ',' + JSON.stringify(settings || null) + ',' +\n    JSON.stringify(bgData || null) + ')';\n}\n\nreturn  { buildPayload };\n})();\nvar buildPayload=__m_renderer.buildPayload;\nvar __m_bridge = (function(){\n// 主进程桥：设置读写(SSOT)、背景图持久化、zoom、nativeTheme 同步、CSS 读取、\n// chrome 注入、DOM 探针、一键恢复、poll 双向同步、wc 生命周期挂钩。\nconst fs = require('fs');\n\nconst NL = String.fromCharCode(10);\nconst THEMES = buildThemeRegistry();\nlet nativeTheme = null;\ntry { nativeTheme = require('electron').nativeTheme; } catch (_) {}\n\nfunction readSettingsRaw() { try { return fs.readFileSync(SETTINGS_PATH, 'utf8'); } catch (_) { return ''; } }\nfunction readSettings() { try { return normalizeSettings(JSON.parse(readSettingsRaw() || '{}')); } catch (_) { return normalizeSettings({}); } }\nfunction writeSettings(s) {\n  var ns = normalizeSettings(s);\n  var raw = JSON.stringify(ns, null, 2) + NL;\n  try { fs.writeFileSync(SETTINGS_PATH, raw, 'utf8'); } catch (e) { log('write settings error ' + e.message); }\n  return raw;\n}\n\nfunction bgStamp() { try { var st = fs.statSync(BG_PATH); return st.size + ':' + Math.round(st.mtimeMs); } catch (_) { return ''; } }\nfunction readBgData() {\n  try {\n    var s = readSettings();\n    if (!s.background.enabled || !s.background.mime) return null;\n    var buf = fs.readFileSync(BG_PATH);\n    return 'data:' + s.background.mime + ';base64,' + buf.toString('base64');\n  } catch (_) { return null; }\n}\nfunction saveBgPending(p) {\n  try {\n    if (!p || typeof p.dataUrl !== 'string') return '';\n    var m = p.dataUrl.match(/^data:(image\\/[a-z+.-]+);base64,([\\s\\S]+)$/);\n    if (!m) return '';\n    if (!MIME_RE.test(m[1])) return '';\n    var buf = Buffer.from(m[2], 'base64');\n    if (buf.length < 32 || buf.length > 30 * 1024 * 1024) return '';\n    fs.writeFileSync(BG_PATH, buf);\n    return m[1];\n  } catch (e) { log('save bg error ' + e.message); return ''; }\n}\n\n// 按主题同步标题栏/系统外观: 深色主题 dark, paper light（网页明暗由渲染端自适应反色）\nfunction syncNativeTheme(name) {\n  try {\n    var t = THEMES[name];\n    if (!t || !nativeTheme) return;\n    var want = t.dark ? 'dark' : 'light';\n    if (nativeTheme.themeSource !== want) nativeTheme.themeSource = want;\n  } catch (_) {}\n}\n\nfunction readCss() { try { return fs.readFileSync(CSS_PATH, 'utf8'); } catch (_) { return ''; } }\n\nfunction applyZoom(wc, settings) {\n  try {\n    if (!wc || !wc.setZoomFactor) return;\n    var f = Math.max(0.8, Math.min(1.3, (settings && settings.font ? settings.font.size : 100) / 100));\n    if (wc.__customUIZoom !== f) { wc.__customUIZoom = f; wc.setZoomFactor(f); }\n  } catch (e) { log('zoom error ' + e.message); }\n}\n\nfunction buildChrome(wc) {\n  var payload = buildPayload(readCss(), THEMES, CHROME_CSS, readSettings(), readBgData());\n  wc.__customUISettingsRaw = readSettingsRaw();\n  wc.__customUIBgStamp = bgStamp();\n  wc.__customUIBgData = readBgData();\n  wc.executeJavaScript(payload).catch(function (e) { log('chrome error ' + e.message); });\n}\n\n// 一次性 DOM 探针（诊断用）：body 结构 / 背景 / 按钮命中 / 大块不透明元素清单\nfunction probeDom(wc) {\n  wc.executeJavaScript(\"(function(){try{\" +\n    \"var out=[];var b=document.body;if(!b)return 'no body';\" +\n    \"var kids=b.children;out.push('body children: '+kids.length);\" +\n    \"for(var i=0;i<Math.min(kids.length,30);i++){var e=kids[i];out.push(' - '+e.tagName+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className.trim()?'.'+e.className.trim().split(' ').slice(0,4).join('.'):''));}\" +\n    \"var cs=getComputedStyle(b);out.push('body bg: '+cs.backgroundColor+' | img: '+cs.backgroundImage.slice(0,90));\" +\n    \"var hs=getComputedStyle(document.documentElement);out.push('html bg: '+hs.backgroundColor+' filter: '+hs.filter);\" +\n    \"var sn=document.querySelector('bard-sidenav');if(sn){out.push('sidenav bg: '+getComputedStyle(sn).backgroundColor);}\" +\n    \"out.push('html rect h: '+Math.round(document.documentElement.getBoundingClientRect().height)+' body scrollH: '+b.scrollHeight+' innerH: '+window.innerHeight+' innerW: '+window.innerWidth);\" +\n    \"var gb=document.getElementById('gemini-theme-btn');if(gb){var gr=gb.getBoundingClientRect();var gc=getComputedStyle(gb);out.push('btn rect: '+Math.round(gr.left)+','+Math.round(gr.top)+' '+Math.round(gr.width)+'x'+Math.round(gr.height)+' pos:'+gc.position+' disp:'+gc.display+' z:'+gc.zIndex+' bg:'+gc.backgroundColor);var ef=document.elementFromPoint(window.innerWidth-40,window.innerHeight-40);out.push('elementFromPoint(bottom-right): '+(ef?ef.tagName+(ef.id?'#'+ef.id:''):'null'));}else{out.push('btn: MISSING');}\" +\n    \"var all=document.querySelectorAll('*');var opaque=[];\" +\n    \"for(var i=0;i<all.length&&i<5000;i++){var e2=all[i];var r=e2.getBoundingClientRect();if(r.width>300&&r.height>200){var c=getComputedStyle(e2);var bg=c.backgroundColor;if(bg&&bg!=='rgba(0, 0, 0, 0)'&&bg!=='transparent'){opaque.push(e2.tagName+(e2.id?'#'+e2.id:'')+'='+bg);}}}\" +\n    \"out.push('large opaque ('+opaque.length+'): '+opaque.slice(0,25).join(' | '));\" +\n    \"return out.join(' || ');}catch(e){return 'probe error '+e.message;}})()\")\n    .then(function (r) { log('DOM PROBE: ' + r); })\n    .catch(function (e) { log('probe error ' + e.message); });\n}\n\nfunction doRestore(wc) {\n  try {\n    try { wc.setZoomFactor(1); } catch (_) {}\n    var asar = APPDIR + '/resources/app.asar';\n    var asarOrig = APPDIR + '/resources/app.asar.orig';\n    var exe = APPDIR + '/Gemini.exe';\n    var exeOrig = APPDIR + '/Gemini.exe.orig';\n    var msg = '';\n    if (fs.existsSync(asarOrig)) { fs.copyFileSync(asarOrig, asar); msg = 'asar 已还原'; }\n    if (fs.existsSync(exeOrig)) {\n      try { fs.renameSync(exe, exe + '.restored-' + Date.now()); } catch (_) {}\n      fs.copyFileSync(exeOrig, exe); msg += ' exe 已还原(fuse 恢复开启)';\n    }\n    log('in-app restore: ' + msg);\n    wc.executeJavaScript(\"(function(){if(window.__geminiToast)window.__geminiToast('已恢复原版, 重启 Gemini 生效');})()\").catch(function () {});\n  } catch (e) { log('restore error ' + e.message); }\n}\n\n// poll 1500ms 双向同步：磁盘→页面（css/设置/背景变更实时套用），页面→磁盘（设置/主题/背景图/恢复请求收割落盘）\nfunction poll(wc) {\n  setInterval(function () {\n    try {\n      if (wc.isDestroyed && wc.isDestroyed()) return;\n      // CLI 切主题 (custom-ui.css 变化) 实时套用到已打开窗口\n      try {\n        var fc = readCss();\n        if (wc.__customUIFileCss === undefined) { wc.__customUIFileCss = fc; }\n        else if (fc !== wc.__customUIFileCss) {\n          wc.__customUIFileCss = fc;\n          var mm = fc.match(/THEME: *([a-z-]+)/);\n          if (mm && THEMES[mm[1]]) {\n            wc.__customUILastTheme = mm[1];\n            syncNativeTheme(mm[1]);\n            wc.executeJavaScript('window.__geminiApplyTheme&&window.__geminiApplyTheme(' + JSON.stringify(mm[1]) + ')').catch(function () {});\n          }\n        }\n      } catch (_) {}\n      // CLI 修改字体/背景设置 实时套用到已打开窗口\n      var externalSettingsApplied = false;\n      try {\n        var raw = readSettingsRaw();\n        var stamp = bgStamp();\n        var cfgChanged = (raw !== wc.__customUISettingsRaw);\n        var bgChanged = (stamp !== wc.__customUIBgStamp);\n        if (cfgChanged || bgChanged) {\n          var ns = readSettings();\n          if (bgChanged || wc.__customUIBgData === undefined) wc.__customUIBgData = readBgData();\n          wc.__customUISettingsRaw = raw;\n          wc.__customUIBgStamp = stamp;\n          externalSettingsApplied = true;\n          applyZoom(wc, ns);\n          wc.executeJavaScript('window.__geminiApplySettings&&window.__geminiApplySettings(' + JSON.stringify(ns) + ',' + JSON.stringify(wc.__customUIBgData || null) + ')').catch(function () {});\n        }\n      } catch (_) {}\n      // cmd 后门：custom-ui-cmd.json 内容作为 JS 表达式直打渲染进程（驱动真实事件 handler，一次性执行后删除）\n      try {\n        if (fs.existsSync(CMD_PATH)) {\n          var cmdSrc = fs.readFileSync(CMD_PATH, 'utf8');\n          if (cmdSrc && cmdSrc !== wc.__customUICmdRaw) {\n            wc.__customUICmdRaw = cmdSrc;\n            try { fs.unlinkSync(CMD_PATH); } catch (_) {}\n            var cmdJs = '(function(){try{var r=(' + cmdSrc + ');return \"OK \" + (typeof r===\"string\"?r:JSON.stringify(r));}catch(e){return \"ERR \" + e.message;}})()';\n            wc.executeJavaScript(cmdJs)\n              .then(function (res) { log('cmd exec wc=' + wc.id + ' ' + res); })\n              .catch(function (e) { log('cmd exec error wc=' + wc.id + ' ' + e.message); });\n          }\n        }\n      } catch (_) {}\n      // 状态回捞：页面侧 __gemini* 全局 → 落盘\n      wc.executeJavaScript(\"(function(){var err=window.__geminiUIError||null;window.__geminiUIError=null;var fe=document.getElementById('gtm-font-family');var af=false;try{af=!!(fe&&fe.matches&&fe.matches(':-webkit-autofill'));}catch(_){}return JSON.stringify({theme:window.__geminiThemePersist||null,restore:window.__geminiRestoreRequest||0,err:err,w:window.innerWidth,h:window.innerHeight,href:location.href,btn:!!document.getElementById('gemini-theme-btn'),ps:!!(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches),fontVal:fe?fe.value:null,af:af,active:(document.activeElement&&document.activeElement.id)||'',settings:window.__geminiSettings||null,bgPending:window.__geminiBgPending||null});})()\")\n        .then(function (res) {\n          if (!res) return;\n          var st; try { st = JSON.parse(res); } catch (_) { return; }\n          var v = st.w + 'x' + st.h + ' btn=' + st.btn + ' dark=' + st.ps;\n          if (wc.__v !== v) { wc.__v = v; log('viewport wc=' + wc.id + ' ' + v + ' ' + st.href); }\n          if (st.err) log('UI boot error: ' + st.err);\n          if (st.bgPending) {\n            var p = st.bgPending;\n            var pm = saveBgPending(p);\n            if (pm) {\n              var cur = readSettings();\n              cur.background.enabled = true; cur.background.mime = pm; cur.background.name = cleanText(p.name || '', 120);\n              var praw = writeSettings(cur);\n              wc.__customUISettingsRaw = praw;\n              wc.__customUIBgStamp = bgStamp();\n              wc.__customUIBgData = readBgData();\n              log('bg image saved ' + (p.name || '') + ' ' + pm);\n              if (externalSettingsApplied) wc.executeJavaScript('window.__geminiApplySettings&&window.__geminiApplySettings(' + JSON.stringify(cur) + ',' + JSON.stringify(wc.__customUIBgData || null) + ')').catch(function () {});\n              wc.executeJavaScript(\"(function(){if(window.__geminiBgPending&&window.__geminiBgPending.id===\" + JSON.stringify(p.id || '') + \")window.__geminiBgPending=null;})()\").catch(function () {});\n            } else {\n              log('bg image save failed');\n              wc.executeJavaScript(\"(function(){if(window.__geminiBgPending)window.__geminiBgPending=null;if(window.__geminiToast)window.__geminiToast('背景图片保存失败');})()\").catch(function () {});\n            }\n          }\n          if (st.settings && !externalSettingsApplied) {\n            try {\n              var ss = normalizeSettings(st.settings);\n              var ssKey = JSON.stringify(ss);\n              // 多 webview 竞态护栏：仅当本窗口设置相对上次收割真实变化时才落盘，\n              // 防止其他窗口(如 mini/top_bar)的陈旧 __geminiSettings 覆盖刚写入的配置\n              var harvestChanged = (ssKey !== wc.__customUILastHarvest);\n              wc.__customUILastHarvest = ssKey;\n              var cur2 = readSettings();\n              if (harvestChanged && JSON.stringify(ss) !== JSON.stringify(cur2)) {\n                var sraw = writeSettings(ss);\n                wc.__customUISettingsRaw = sraw;\n                if (cur2.background.enabled && !ss.background.enabled) {\n                  try { fs.unlinkSync(BG_PATH); } catch (_) {}\n                  wc.__customUIBgStamp = bgStamp();\n                  wc.__customUIBgData = null;\n                }\n                applyZoom(wc, ss);\n                log('settings persisted wc=' + wc.id + ' font=' + (ss.font.family || 'default') + ',' + ss.font.size + '%,' + ss.font.lineHeight + ' bg=' + (ss.background.enabled ? 'on' : 'off') + ' got=' + JSON.stringify(st.settings && st.settings.font && st.settings.font.family || '') + ' dom=' + JSON.stringify(st.fontVal) + ' af=' + st.af + ' active=' + st.active);\n              }\n            } catch (_) {}\n          }\n          if (st.theme && st.theme !== wc.__customUILastTheme && THEMES[st.theme]) {\n            wc.__customUILastTheme = st.theme;\n            try {\n              var wtxt = '/* THEME: ' + st.theme + ' */' + NL + THEMES[st.theme].css;\n              if (readCss() !== wtxt) fs.writeFileSync(CSS_PATH, wtxt, 'utf8');\n              wc.__customUIFileCss = wtxt;\n              log('theme persisted ' + st.theme);\n            } catch (e) { log('persist error ' + e.message); }\n            syncNativeTheme(st.theme);\n          }\n          if (st.restore && !wc.__customUIRestored) { wc.__customUIRestored = true; doRestore(wc); }\n        }).catch(function () {});\n    } catch (_) {}\n  }, 1500);\n}\n\nfunction applyUI(target) {\n  const wc = target && target.webContents ? target.webContents : target;\n  if (!wc || wc.__customUIHooked) return;\n  wc.__customUIHooked = true;\n  log('hooked wc id=' + wc.id + ' type=' + (wc.getType ? wc.getType() : '?'));\n  wc.on('did-start-navigation', function () { wc.__customUILastCSS = null; wc.__customUIZoom = null; });\n  const apply = function () {\n    try {\n      const u = wc.getURL ? wc.getURL() : '';\n      if (u.indexOf('https://gemini.google.com/') !== 0) return;\n      scheduleClamp(wc);\n      const css = readCss();\n      const settings = readSettings();\n      applyZoom(wc, settings);\n      if (css.trim() && css !== wc.__customUILastCSS) {\n        wc.__customUILastCSS = css;\n        wc.__customUIFileCss = css;\n        const tn = (css.match(/THEME: *([a-z-]+)/) || [])[1] || '';\n        // 用磁盘 css 的 THEME 标记播种 lastTheme：首次 poll 收割时渲染端 theme 与磁盘一致 => 不落盘覆盖\n        if (tn && THEMES[tn]) wc.__customUILastTheme = tn;\n        syncNativeTheme(tn);\n        log('applied ' + css.length + ' chars wc=' + wc.id + ' theme=' + tn);\n      }\n      buildChrome(wc);\n      if (!wc.__customUIProbed) { wc.__customUIProbed = true; probeDom(wc); }\n    } catch (e) { log('apply error ' + e.message); }\n  };\n  wc.on('dom-ready', function () { setTimeout(apply, 0); });\n  wc.on('did-finish-load', apply);\n  wc.on('did-navigate', apply);\n  apply();\n  poll(wc);\n}\n\nfunction patchProto(proto) {\n  var oU = proto.loadURL, oF = proto.loadFile, oG = proto.goto;\n  proto.loadURL = function () { applyUI(this); return oU.apply(this, arguments); };\n  proto.loadFile = function () { applyUI(this); return oF.apply(this, arguments); };\n  if (oG) proto.goto = function () { applyUI(this); return oG.apply(this, arguments); };\n}\n\nreturn  { applyUI, patchProto, readSettings, writeSettings, readSettingsRaw, readBgData, THEMES };\n})();\nlog('hook boot v8');\nvar __el=require('electron');\n__m_bridge.patchProto(__el.BrowserWindow.prototype);\nif(__el.WebContents&&__el.WebContents.prototype)__m_bridge.patchProto(__el.WebContents.prototype);\n__el.app.on('browser-window-created',function(e,win){__m_bridge.applyUI(win);});\n__el.app.on('web-contents-created',function(e,wc){__m_bridge.applyUI(wc);});\nlog('hooks installed');\n}catch(e){__cuBootLog('boot error '+(e&&e.stack||e));}\n})();";
function buildHook(appName, themes) {
  return HOOK_START + '\n' + HOOK_BODY.split('"__CU_APPNAME_TOKEN__"').join(JSON.stringify(appName));
}

function cmdList() {
  console.log('内置主题:');
  for (const [k, t] of Object.entries(THEMES)) console.log('  ' + k.padEnd(12) + t.label);
}

function cmdTheme(name) {
  if (!THEMES[name]) throw new Error('未知主题: ' + name + ' (用 list 查看)');
  const info = findAppDir();
  const p = paths(info);
  writeCss(p.css, name);
  console.log('主题已切换: ' + THEMES[name].label + ' (' + name + ')');
  console.log('已打开的 Gemini 按 Ctrl+R 刷新生效; 新启动自动应用。');
}

const FONT_PRESETS = ['Microsoft YaHei', 'DengXian', 'SimHei', 'SimSun', 'KaiTi', 'Segoe UI', 'Noto Sans SC', 'Source Han Sans SC'];

function cmdFont(args) {
  const info = findAppDir();
  const cur = readSettings(info);
  const sub = String((args && args[0]) || '').toLowerCase();
  if (!sub || sub === 'show' || sub === 'status') {
    console.log('字体族   : ' + (cur.font.family || '(跟随客户端默认)'));
    console.log('字号缩放 : ' + cur.font.size + '%');
    console.log('行高     : ' + cur.font.lineHeight);
    console.log('预设字体 : ' + FONT_PRESETS.join(' / '));
    console.log('用法: font family <名称|default> | font size <80-130> | font line <1.0-2.2> | font reset');
    return;
  }
  if (sub === 'reset') {
    cur.font = { family: DEFAULT_SETTINGS.font.family, size: DEFAULT_SETTINGS.font.size, lineHeight: DEFAULT_SETTINGS.font.lineHeight };
    writeSettings(info, cur);
    console.log('字体配置已恢复默认。');
    return;
  }
  if (sub === 'family') {
    let name = args.slice(1).join(' ').trim();
    if (!name) throw new Error('用法: font family <字体名|default>');
    if (name.toLowerCase() === 'default') name = '';
    cur.font.family = name;
    const saved = writeSettings(info, cur);
    console.log('字体族已设置: ' + (saved.font.family || '(跟随客户端默认)'));
    return;
  }
  if (sub === 'size') {
    const n = +args[1];
    if (!isFinite(n) || n < 80 || n > 130) throw new Error('字号需为 80-130 之间的数字 (%)');
    cur.font.size = Math.round(n);
    writeSettings(info, cur);
    console.log('字号缩放已设置: ' + cur.font.size + '%');
    return;
  }
  if (sub === 'line') {
    const n = +args[1];
    if (!isFinite(n) || n < 1 || n > 2.2) throw new Error('行高需为 1.0-2.2 之间的数字');
    cur.font.lineHeight = Math.round(n * 100) / 100;
    writeSettings(info, cur);
    console.log('行高已设置: ' + cur.font.lineHeight);
    return;
  }
  throw new Error('未知 font 子命令: ' + sub + ' (用 font 查看用法)');
}

function cmdBg(args) {
  const info = findAppDir();
  const p = paths(info);
  const cur = readSettings(info);
  const argv = args || [];
  const sub = String(argv[0] || '').toLowerCase();
  const show = () => {
    const s = readSettings(info);
    const b = s.background;
    console.log('背景图片 : ' + (b.enabled ? (b.name || '自定义背景图') : '未设置'));
    if (b.enabled) {
      console.log('透明度   : ' + b.opacity + '%');
      console.log('模糊     : ' + b.blur + 'px');
      console.log('显示方式 : ' + b.fit);
      console.log('图片文件 : ' + p.bg + (fs.existsSync(p.bg) ? ' (' + fs.statSync(p.bg).size + ' bytes)' : ' (缺失)'));
    }
    console.log('用法: bg <图片路径> [--opacity 0-100] [--blur 0-20] [--fit cover|contain]');
    console.log('      bg opacity <0-100> | bg blur <0-20> | bg fit <cover|contain> | bg off');
  };
  if (!sub || sub === 'status' || sub === 'show') { show(); return; }
  if (sub === 'off') {
    cur.background.enabled = false;
    cur.background.mime = '';
    cur.background.name = '';
    writeSettings(info, cur);
    try { fs.unlinkSync(p.bg); } catch (_) {}
    console.log('背景图片已清除。');
    return;
  }
  if (sub === 'opacity') {
    const n = +argv[1];
    if (argv.length < 2 || !isFinite(n) || n < 0 || n > 100) throw new Error('透明度需为 0-100 之间的数字');
    cur.background.opacity = Math.round(n);
    writeSettings(info, cur);
    console.log('背景透明度已设置: ' + cur.background.opacity + '%');
    return;
  }
  if (sub === 'blur') {
    const n = +argv[1];
    if (argv.length < 2 || !isFinite(n) || n < 0 || n > 20) throw new Error('模糊需为 0-20 之间的数字 (px)');
    cur.background.blur = Math.round(n * 10) / 10;
    writeSettings(info, cur);
    console.log('背景模糊已设置: ' + cur.background.blur + 'px');
    return;
  }
  if (sub === 'fit') {
    const v = String(argv[1] || '').toLowerCase();
    if (v !== 'cover' && v !== 'contain') throw new Error('显示方式需为 cover 或 contain');
    cur.background.fit = v;
    writeSettings(info, cur);
    console.log('背景显示方式已设置: ' + cur.background.fit);
    return;
  }
  // 其余情况: bg <图片路径> [选项]
  let file = null;
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--opacity' || a === '--blur' || a === '--fit') {
      if (i + 1 >= argv.length) throw new Error('选项缺少参数: ' + a);
      opts[a.slice(2)] = argv[++i];
    } else if (a.startsWith('--')) {
      throw new Error('未知选项: ' + a);
    } else if (file === null) {
      file = a;
    } else {
      throw new Error('多余参数: ' + a);
    }
  }
  if (!file) throw new Error('未知 bg 子命令或图片路径: ' + sub);
  const abs = path.resolve(file);
  const buf = fs.readFileSync(abs);
  if (buf.length > 25 * 1024 * 1024) throw new Error('图片过大 (>25MB), 请压缩后再试');
  const mime = sniffImageMime(buf);
  if (!mime) throw new Error('不支持的图片格式 (支持 jpg/png/webp/gif/bmp)');
  if (opts.opacity !== undefined) {
    const n = +opts.opacity;
    if (!isFinite(n) || n < 0 || n > 100) throw new Error('--opacity 需为 0-100 之间的数字');
    cur.background.opacity = Math.round(n);
  }
  if (opts.blur !== undefined) {
    const n = +opts.blur;
    if (!isFinite(n) || n < 0 || n > 20) throw new Error('--blur 需为 0-20 之间的数字');
    cur.background.blur = Math.round(n * 10) / 10;
  }
  if (opts.fit !== undefined) {
    const v = String(opts.fit).toLowerCase();
    if (v !== 'cover' && v !== 'contain') throw new Error('--fit 需为 cover 或 contain');
    cur.background.fit = v;
  }
  fs.writeFileSync(p.bg, buf);
  cur.background.enabled = true;
  cur.background.mime = mime;
  cur.background.name = cleanText(path.basename(abs), 120);
  writeSettings(info, cur);
  console.log('背景图片已设置: ' + cur.background.name + ' (' + mime + ', ' + buf.length + ' bytes)');
  console.log('透明度 ' + cur.background.opacity + '% | 模糊 ' + cur.background.blur + 'px | ' + cur.background.fit);
  console.log('已打开的 Gemini 窗口将自动生效。');
}

function cmdStatus() {
  const info = findAppDir();
  const p = paths(info);
  const s = readSettings(info);
  console.log('版本目录   : ' + info.appName);
  console.log('exe 备份   : ' + (fs.existsSync(p.exeOrig) ? '有' : '无'));
  const f = fuseState(p.exe);
  console.log('asar fuse  : ' + (f === null ? '?' : (f === '0' ? 'OFF (已补丁)' : 'ON (原版)')));
  console.log('app.asar   : ' + fs.statSync(p.asar).size + ' bytes' + (fs.existsSync(p.asarOrig) ? ' | 备份 ' + fs.statSync(p.asarOrig).size + ' bytes' : ' | 无备份'));
  console.log('hook 注入  : ' + (fs.readFileSync(p.asar).includes(Buffer.from(HOOK_START)) ? '是' : '否'));
  console.log('当前主题   : ' + (currentTheme(p.css) || '无'));
  console.log('字体配置   : ' + (s.font.family || '默认') + ' | 字号 ' + s.font.size + '% | 行高 ' + s.font.lineHeight);
  console.log('背景图片   : ' + (s.background.enabled
    ? (s.background.name || '自定义背景图') + ' | 透明度 ' + s.background.opacity + '% | 模糊 ' + s.background.blur + 'px | ' + s.background.fit + (fs.existsSync(p.bg) ? '' : ' | 图片文件缺失')
    : '无'));
  console.log('日志       : ' + p.log);
}

function cmdInstall() {
  const info = findAppDir();
  const p = paths(info);
  killGemini();
  const resDir = info.appDir + '/resources';
  let baseline;
  if (fs.existsSync(p.asarOrig)) {
    baseline = p.asarOrig;
  } else {
    const bak = fs.readdirSync(resDir).find(f => /^app\.asar\.bak/.test(f));
    if (bak) { fs.copyFileSync(resDir + '/' + bak, p.asarOrig); console.log('基准: ' + bak + ' -> app.asar.orig'); }
    else { fs.copyFileSync(p.asar, p.asarOrig); console.log('首次备份: app.asar -> app.asar.orig'); }
    baseline = p.asarOrig;
  }
  if (!fs.existsSync(p.exeOrig)) {
    const ebak = fs.readdirSync(info.appDir).find(f => /^Gemini\.exe\.bak/.test(f));
    if (ebak) fs.copyFileSync(info.appDir + '/' + ebak, p.exeOrig);
    else fs.copyFileSync(p.exe, p.exeOrig);
    console.log('exe 备份 -> Gemini.exe.orig');
  }
  const flipped = flipFuse(p.exe, '0');
  console.log(flipped ? 'fuse EnableEmbeddedAsarIntegrityValidation -> OFF' : 'fuse 已是 OFF');
  const buf = fs.readFileSync(baseline);
  const { hdr, dataStart } = parseAsar(buf);
  let mainPath = null;
  (function walk(n, pre) {
    for (const [k, v] of Object.entries(n.files || {})) {
      const q = pre + '/' + k;
      if (v.files) walk(v, q);
      else if (q.endsWith('/main.js') && !v.unpacked) mainPath = q;
    }
  })(hdr, '');
  if (!mainPath) throw new Error('asar 中未找到 main.js');
  let node = hdr;
  for (const seg of mainPath.split('/').slice(1)) node = node.files[seg];
  const mainOff = parseInt(node.offset, 10);
  let mainSrc = buf.slice(dataStart + mainOff, dataStart + mainOff + Number(node.size)).toString('utf8');
  const hi = mainSrc.indexOf(HOOK_START);
  if (hi >= 0) {
    const hj = mainSrc.indexOf(HOOK_END_ANCHOR, hi);
    mainSrc = hj >= 0 ? mainSrc.slice(hj) : '';
    console.log('检测到旧 hook, 已剥离');
  }
  const newMain = Buffer.from(buildHook(info.appName, THEMES) + '\n' + mainSrc, 'utf8');
  try {
    new (require('vm').Script)(newMain.toString('utf8'), { filename: 'main.js' });
  } catch (e) {
    throw new Error('生成的 main.js 语法错误, 已中止安装 (未写入 app.asar): ' + e.message);
  }
  const oldMainSize = Number(node.size); // rebuildAsar 会就地更新 node.size, 先捕获原值
  const out = rebuildAsar(buf, hdr, dataStart, mainPath, newMain);
  fs.writeFileSync(p.asar, out);
  console.log('app.asar 重建: ' + out.length + ' bytes (main.js ' + oldMainSize + ' -> ' + newMain.length + ')');
  let theme = currentTheme(p.css);
  if (!theme) { theme = DEFAULT_THEME; writeCss(p.css, theme); }
  if (!fs.existsSync(p.settings)) writeSettings(info, readSettings(info));
  console.log('主题: ' + theme + ' (' + THEMES[theme].label + ')');
  console.log('完成。启动 Gemini, 右下角出现 🎨 按钮。');
}

function cmdRestore() {
  const info = findAppDir();
  const p = paths(info);
  killGemini();
  const done = [];
  if (fs.existsSync(p.asarOrig)) { fs.copyFileSync(p.asarOrig, p.asar); fs.unlinkSync(p.asarOrig); done.push('app.asar'); }
  if (fs.existsSync(p.exeOrig)) { fs.copyFileSync(p.exeOrig, p.exe); fs.unlinkSync(p.exeOrig); done.push('Gemini.exe (fuse 恢复 ON)'); }
  if (!done.length) { console.log('没有 .orig 备份可还原'); return; }
  // 清理冗余备份 (.bak-* / .restored-*), 回到零残留态
  const resDir = info.appDir + '/resources';
  for (const f of fs.readdirSync(resDir)) if (/^app\.asar\.bak/.test(f)) { try { fs.unlinkSync(resDir + '/' + f); } catch (_) {} }
  for (const f of fs.readdirSync(info.appDir)) if (/^Gemini\.exe\.(bak|restored-)/.test(f)) { try { fs.unlinkSync(info.appDir + '/' + f); } catch (_) {} }
  console.log('已恢复原版: ' + done.join(', ') + ' (备份已清理)');
  console.log('重启 Gemini 即为原版。');
}

function cmdCmd(js) {
  if (!js || !js.trim()) throw new Error('用法: cmd "<JS 表达式>"');
  const info = findAppDir();
  const p = paths(info);
  fs.writeFileSync(p.cmd, js, 'utf8');
  console.log('已写入 cmd 后门: ' + p.cmd);
  console.log('渲染端最迟 1.5s 内执行, 结果见日志 cmd exec 行: ' + p.log);
}

async function menu() {
  const rl = require('readline').createInterface({ input: process.stdin, output: process.stdout });
  const ask = q => new Promise(res => rl.question(q, res));
  for (;;) {
    console.log('\n=== Gemini Customizer ===');
    console.log('1) 安装/更新补丁   2) 切换主题   3) 状态   4) 恢复原版   5) 列出主题');
    console.log('6) 字体设置        7) 背景图设置 0) 退出');
    const c = (await ask('> ')).trim();
    if (c === '0' || c === 'q' || c === '') break;
    try {
      if (c === '1') cmdInstall();
      else if (c === '2') { cmdList(); const n = (await ask('主题名: ')).trim(); if (THEMES[n]) cmdTheme(n); else console.log('未知主题'); }
      else if (c === '3') cmdStatus();
      else if (c === '4') cmdRestore();
      else if (c === '5') cmdList();
      else if (c === '6') {
        cmdFont([]);
        const fam = (await ask('字体族 (留空不变, default=恢复默认): ')).trim();
        if (fam) cmdFont(['family', fam]);
        const sz = (await ask('字号% 80-130 (留空不变): ')).trim();
        if (sz) cmdFont(['size', sz]);
        const lh = (await ask('行高 1.0-2.2 (留空不变): ')).trim();
        if (lh) cmdFont(['line', lh]);
      }
      else if (c === '7') {
        cmdBg([]);
        const img = (await ask('图片路径 (留空不变, off=清除): ')).trim();
        if (img) cmdBg([img]);
      }
      else console.log('无效选项');
    } catch (e) { console.error('错误: ' + e.message); }
  }
  rl.close();
}

// batch 层 (gemini-custom.cmd) 把原始 cmdcmdline 经环境变量 cucl 交给 node:
// cmd.exe 解析批处理命令行时, 未加引号的参数里 > 会被当重定向操作符 ((()=>({x:1}))() 在 = 处截断),
// %cmdcmdline% 是解析前的原文, 由 node 自行做引号感知切分, 彻底绕过 cmd 的二次解析。
if (process.env.cucl) {
  // batch 层已把 cmdcmdline 里的 " 替换成 ~q~ (避免引号奇偶性破坏 set 行的保护), 此处还原
  var cuRaw = process.env.cucl.split('~q~').join('"');
  var cuBn = 'gemini-custom.cmd';
  var cuBi = cuRaw.indexOf(cuBn);
  var cuRest = cuBi >= 0 ? cuRaw.slice(cuBi + cuBn.length) : cuRaw;
  cuRest = cuRest.replace(/^"\s*/, ''); // 剥离批处理路径的收尾引号 (cmdcmdline 形如 /c ""path" args)
  var cuArgs = [], cuCur = '', cuInQ = false;
  for (var cuI = 0; cuI < cuRest.length; cuI++) {
    var cuC = cuRest[cuI];
    if (cuC === '"') { cuInQ = !cuInQ; continue; }
    if (!cuInQ && (cuC === ' ' || cuC === '\t')) { if (cuCur) { cuArgs.push(cuCur); cuCur = ''; } continue; }
    cuCur += cuC;
  }
  if (cuCur) cuArgs.push(cuCur);
  process.argv = process.argv.slice(0, 2).concat(cuArgs);
}
const cmd = process.argv[2];
try {
  if (cmd === 'install') cmdInstall();
  else if (cmd === 'restore') cmdRestore();
  else if (cmd === 'status') cmdStatus();
  else if (cmd === 'theme') { const n = process.argv[3]; if (!n) { cmdList(); console.log('用法: theme <name>'); } else cmdTheme(n); }
  else if (cmd === 'list') cmdList();
  else if (cmd === 'font') cmdFont(process.argv.slice(3));
  else if (cmd === 'bg') cmdBg(process.argv.slice(3));
  else if (cmd === 'cmd') cmdCmd(process.argv.slice(3).join(' '));
  else menu();
} catch (e) {
  console.error('错误: ' + e.message);
  process.exit(1);
}
