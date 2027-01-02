#!/usr/bin/env node
'use strict';
/*
 * gemini-customizer — Gemini 桌面客户端 (Electron) 自定义 UI / 主题工具
 * 单文件、零 npm 依赖、跨电脑复用 (仅需 Node.js >= 18)。
 * 自动定位 %LOCALAPPDATA%\Google\Gemini\app-<版本>。
 *
 * 命令: install | restore | status | theme <name> | list
 *       font ... | bg ...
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

// 页面不透明表面适配 (DOM probe 实证: input-area-v2/.mini-input-area=rgb(30,31,32),
// .mdc-button=rgba(255,255,255,.12), .gem-segmented-button-row-slider=rgb(51,53,55), chat-spark-toggle=#000)
// 注意: gem-segmented-button-row-slider 是 div 的 class (DOM probe 实证), 非自定义元素
const SURFACE_DARK = 'input-area-v2,.mini-input-area{background:rgba(255,255,255,.07)!important;}mat-button,.mdc-button{background:rgba(255,255,255,.10)!important;}.mat-ripple{background:rgba(255,255,255,.08)!important;}.gem-segmented-button-row-slider{background:rgba(255,255,255,.12)!important;}chat-spark-toggle{background:transparent!important;}';

// dark: 主题的自然形态是否为深色 (供渲染端判断是否需要反色适配客户端明暗)
// 所有 css 写"自然形态"(深色主题=深色, paper=浅色); 若客户端自身明暗与主题相反, 用 invertVariant() 预反色 + 全局 filter。
const THEMES = {
  deepspace: {
    label: '深空暗夜',
    dark: true,
    base: '#0b0d12',
    swatch: 'linear-gradient(135deg,#0b0d12 0%,#1b1030 100%)',
    tint: 'radial-gradient(1100px 600px at 75% -10%,rgba(124,58,237,.20),transparent 60%),radial-gradient(900px 500px at 5% 115%,rgba(56,189,248,.14),transparent 60%)',
    css: 'html,body{background:#0b0d12!important;background-image:radial-gradient(1100px 600px at 75% -10%,rgba(124,58,237,.16),transparent 60%),radial-gradient(900px 500px at 5% 115%,rgba(56,189,248,.10),transparent 60%)!important;background-attachment:fixed!important;}' + SURFACE_DARK,
  },
  amoled: {
    label: 'AMOLED 纯黑',
    dark: true,
    base: '#000000',
    swatch: 'linear-gradient(135deg,#000000,#0a0a0a)',
    css: 'html,body{background:#000!important;}' + SURFACE_DARK,
  },
  ocean: {
    label: '深海之蓝',
    dark: true,
    base: '#04263a',
    swatch: 'linear-gradient(135deg,#04263a,#0a4a6b)',
    tint: 'linear-gradient(160deg,rgba(4,38,58,.55) 0%,rgba(7,51,80,.55) 50%,rgba(10,74,107,.55) 100%)',
    css: 'html,body{background:linear-gradient(160deg,#04263a 0%,#073350 50%,#0a4a6b 100%)!important;background-attachment:fixed!important;}' + SURFACE_DARK,
  },
  forest: {
    label: '森林苔绿',
    dark: true,
    base: '#0c1f16',
    swatch: 'linear-gradient(160deg,#0c1f16,#1d3a2a)',
    tint: 'linear-gradient(160deg,rgba(12,31,22,.55) 0%,rgba(18,41,29,.55) 50%,rgba(29,58,42,.55) 100%)',
    css: 'html,body{background:linear-gradient(160deg,#0c1f16 0%,#12291d 50%,#1d3a2a 100%)!important;background-attachment:fixed!important;}' + SURFACE_DARK,
  },
  aurora: {
    label: '极光紫霞',
    dark: true,
    base: '#150f2e',
    swatch: 'linear-gradient(135deg,#150f2e,#3b1d5e)',
    tint: 'radial-gradient(1000px 500px at 20% -10%,rgba(168,85,247,.24),transparent 60%),radial-gradient(800px 450px at 90% 110%,rgba(45,212,191,.17),transparent 60%)',
    css: 'html,body{background:#150f2e!important;background-image:radial-gradient(1000px 500px at 20% -10%,rgba(168,85,247,.20),transparent 60%),radial-gradient(800px 450px at 90% 110%,rgba(45,212,191,.14),transparent 60%)!important;background-attachment:fixed!important;}' + SURFACE_DARK,
  },
  paper: {
    label: '暖白纸张',
    dark: false,
    base: '#f6f1e7',
    swatch: 'linear-gradient(135deg,#f6f1e7,#efe6d8)',
    // 浅色自然形态: 暖色纸面 + sepia 泛黄滤镜; 若客户端是深色则由 invertVariant 反成浅色
    css: 'html{filter:sepia(.42) brightness(1.03)!important;}html,body{background:#f6f1e7!important;background-image:linear-gradient(160deg,#faf6ee 0%,#f2ead9 100%)!important;background-attachment:fixed!important;}',
  },
};
// 预反色: 显示层 filter = invert(1) hue-rotate(180deg), 故 painted = invert(hue180(目标色))
function preInvertColor(r, g, b) {
  const R = -0.574 * r + 1.430 * g + 0.144 * b;
  const G = 0.426 * r + 0.430 * g + 0.144 * b;
  const B = 0.426 * r + 1.430 * g - 0.856 * b;
  const c = [R, G, B].map(v => Math.max(0, Math.min(255, 255 - v)));
  return c.map(v => Math.round(v));
}
function invertColors(css) {
  const hex2 = (h) => {
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    const c = preInvertColor((n >> 16) & 255, (n >> 8) & 255, n & 255);
    return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  };
  return css
    .replace(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g, (m, h) => hex2(h))
    .replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/g, (m, r, g, b, a) => {
      const c = preInvertColor(+r, +g, +b);
      return 'rgba(' + c.join(',') + (a !== undefined ? ',' + a : '') + ')';
    });
}
function invertVariant(css, tint) {
  const base = css.replace(/html\{filter:[^}]*\}/g, '');
  let out = 'html{filter:invert(1) hue-rotate(180deg)!important;}' + invertColors(base) +
    'html img,html video,html canvas,html #gemini-theme-btn,html #gemini-theme-panel{filter:invert(1) hue-rotate(180deg)!important;}';
  if (tint) out += 'html::after{content:"";position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:2147483640;pointer-events:none;background:' + invertColors(tint) + '!important;}';
  return out;
}
function themePayload() {
  const out = {};
  for (const [k, t] of Object.entries(THEMES)) {
    out[k] = { label: t.label, swatch: t.swatch, dark: !!t.dark, base: t.base, css: t.css, cssInv: invertVariant(t.css, t.tint) };
  }
  return out;
}
const DEFAULT_THEME = 'deepspace';
const DEFAULT_SETTINGS = {
  font: { family: '', size: 100, lineHeight: 1.5 },
  background: { enabled: false, mime: '', name: '', opacity: 100, blur: 0, fit: 'cover' },
};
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
// ============================ 字体 / 背景设置 ============================
function clampNum(v, min, max, def) {
  const n = +v;
  if (!isFinite(n)) return def;
  return n < min ? min : (n > max ? max : n);
}
function cleanText(v, maxLen) {
  return typeof v === 'string' ? v.replace(/[\r\n\t]/g, ' ').trim().slice(0, maxLen) : '';
}
function normalizeSettings(s) {
  s = s && typeof s === 'object' ? s : {};
  const f = s.font && typeof s.font === 'object' ? s.font : {};
  const b = s.background && typeof s.background === 'object' ? s.background : {};
  return {
    font: {
      family: cleanText(f.family, 80),
      size: Math.round(clampNum(f.size, 80, 130, DEFAULT_SETTINGS.font.size)),
      lineHeight: Math.round(clampNum(f.lineHeight, 1, 2.2, DEFAULT_SETTINGS.font.lineHeight) * 100) / 100,
    },
    background: {
      enabled: !!b.enabled,
      mime: /^image\/(png|jpeg|webp|gif|bmp)$/.test(b.mime || '') ? b.mime : '',
      name: cleanText(b.name, 120),
      opacity: Math.round(clampNum(b.opacity, 0, 100, DEFAULT_SETTINGS.background.opacity)),
      blur: Math.round(clampNum(b.blur, 0, 20, DEFAULT_SETTINGS.background.blur) * 10) / 10,
      fit: b.fit === 'contain' ? 'contain' : 'cover',
    },
  };
}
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
// ============================ hook v6 (注入 main.js 头部) ============================
const CHROME_CSS =
  "#gemini-theme-btn{position:fixed;top:calc(100vh - 64px);left:calc(100vw - 64px);z-index:2147483646;width:46px;height:46px;border-radius:50%;background:#1a73e8;color:#fff;border:none;cursor:pointer;font-size:22px;box-shadow:0 2px 10px rgba(0,0,0,.45);}" +
  "#gemini-theme-panel{position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:2147483647;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center;}" +
  "#gemini-theme-panel.open{display:flex;}" +
  "#gemini-theme-panel .gtm-box{background:#1e1f24;color:#e8eaed;border-radius:14px;padding:20px 22px;width:520px;max-width:92vw;max-height:86vh;overflow-y:auto;box-sizing:border-box;box-shadow:0 8px 30px rgba(0,0,0,.5);}" +
  ".gtm-title{font-size:15px;font-weight:600;margin-bottom:14px;}" +
  ".gtm-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;}" +
  ".gtm-card{cursor:pointer;border-radius:10px;padding:8px;border:2px solid transparent;text-align:center;}" +
  ".gtm-card.gtm-on{border-color:#1a73e8;}" +
  ".gtm-sw{height:44px;border-radius:8px;margin-bottom:6px;}" +
  ".gtm-lb{font-size:12px;color:#cfd3dc;}" +
  ".gtm-sec{margin-top:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,.12);}" +
  ".gtm-sec-title{font-size:13px;font-weight:600;margin-bottom:10px;color:#e8eaed;}" +
  ".gtm-row{display:flex;align-items:center;gap:10px;margin:8px 0;font-size:12px;color:#cfd3dc;}" +
  ".gtm-row>label{width:56px;flex:none;color:#cfd3dc;}" +
  ".gtm-row input[type=text],.gtm-row select{flex:1;min-width:0;background:#2b2d31;color:#e8eaed;border:1px solid #44474e;border-radius:6px;padding:6px 8px;font-size:12px;outline:none;}" +
  ".gtm-row select{padding:5px 6px;}" +
  ".gtm-row input[type=range]{flex:1;min-width:0;accent-color:#1a73e8;}" +
  ".gtm-val{width:46px;flex:none;text-align:right;color:#e8eaed;font-variant-numeric:tabular-nums;}" +
  ".gtm-actions{display:flex;gap:8px;margin-bottom:6px;}" +
  ".gtm-btn{flex:1;padding:8px;border:none;border-radius:8px;background:#3c4043;color:#e8eaed;cursor:pointer;font-size:12px;}" +
  ".gtm-btn:hover{background:#4a4e53;}" +
  ".gtm-bgname{font-size:11px;color:#9aa0a6;margin:4px 0 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}" +
  "#gemini-theme-restore{margin-top:14px;width:100%;padding:9px;border:none;border-radius:8px;background:#3c4043;color:#e8eaed;cursor:pointer;font-size:13px;}" +
  "#gemini-theme-toast{position:absolute;left:50%;bottom:32px;transform:translateX(-50%);background:#202124;color:#e8eaed;padding:8px 16px;border-radius:8px;font-size:13px;opacity:0;transition:opacity .25s;white-space:nowrap;pointer-events:none;z-index:5;}" +
  "#gemini-theme-toast.show{opacity:1;}";

const UI_SOURCE = String.raw`(function(css,themes,CHROME_CSS,INITIAL_SETTINGS,INITIAL_BG_DATA){
function detectAppDark(){try{var ss=['bard-sidenav','mat-sidenav','side-navigation','chat-app-orchestrator'];for(var i=0;i<ss.length;i++){var el=document.querySelector(ss[i]);if(!el)continue;var bg=getComputedStyle(el).backgroundColor;var p=bg.match(/[0-9.]+/g);if(p&&p.length>=3){var sum=(+p[0])+(+p[1])+(+p[2]);if(sum>30)return (0.299*(+p[0])+0.587*(+p[1])+0.114*(+p[2]))<128;}}}catch(e){}return !!(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);}
function pickCss(k){var t=themes[k];if(!t)return css;return (detectAppDark()===!!t.dark)?t.css:t.cssInv;}
function num(v,min,max,def){var n=+v;if(!isFinite(n))return def;if(n<min)return min;if(n>max)return max;return n;}
function fam(v){return typeof v==='string'?v.replace(/[\r\n\t]/g,' ').trim().slice(0,80):'';}
function nm(v){return typeof v==='string'?v.replace(/[\r\n\t]/g,' ').trim().slice(0,120):'';}
function mergeSettings(s){
  s=s&&typeof s==='object'?s:{};
  var f=s.font&&typeof s.font==='object'?s.font:{};
  var b=s.background&&typeof s.background==='object'?s.background:{};
  return {
    font:{family:fam(f.family),size:Math.round(num(f.size,80,130,100)),lineHeight:Math.round(num(f.lineHeight,1,2.2,1.5)*100)/100},
    background:{enabled:!!b.enabled,mime:/^image\/(png|jpeg|webp|gif|bmp)$/.test(b.mime||'')?b.mime:'',name:nm(b.name),opacity:Math.round(num(b.opacity,0,100,100)),blur:Math.round(num(b.blur,0,20,0)*10)/10,fit:b.fit==='contain'?'contain':'cover'}
  };
}
function ensureBgEls(){
  var base=document.getElementById('gemini-bg-base');
  if(!base){base=document.createElement('div');base.id='gemini-bg-base';document.body.appendChild(base);}
  var img=document.getElementById('gemini-bg-img');
  if(!img){img=document.createElement('div');img.id='gemini-bg-img';document.body.appendChild(img);}
  return {base:base,img:img};
}
function buildFontCss(s){
  var out='';
  var f=s.font;
  var excl=':not(i):not(mat-icon):not(.mat-icon):not(.material-icons):not([class*="symbol"]):not([class*="icon"]):not([class*="ligature"])';
  var sel='body,body *'+excl;
  if(f.family){
    var safe=f.family.replace(/[\\"]/g,'').replace(/[{};]/g,'');
    out+=sel+'{font-family:"'+safe+'","Microsoft YaHei","Segoe UI",Arial,sans-serif!important;}';
    out+='body pre,body pre *,body code,body code *,body kbd,body kbd *,body samp,body samp *{font-family:ui-monospace,SFMono-Regular,Consolas,"Courier New",monospace!important;}';
  }
  if(f.lineHeight>0){
    out+=sel+'{line-height:'+f.lineHeight+'!important;}';
  }
  return out;
}
function renderCustomCss(){
  var ss=document.getElementById('gemini-settings-style');
  if(!ss){ss=document.createElement('style');ss.id='gemini-settings-style';document.documentElement.appendChild(ss);}
  var s=window.__geminiSettings;
  var active=window.__geminiThemePersist;
  var t=active?themes[active]:null;
  var inv=!!(t&&detectAppDark()!==!!t.dark);
  var out=buildFontCss(s);
  var bg=s.background;
  var root=document.documentElement;
  var useBg=!!(bg.enabled&&window.__geminiBgData);
  if(useBg){
    var els=ensureBgEls();
    root.classList.add('gcf-bg');
    out+='html.gcf-bg,html.gcf-bg body{background:transparent!important;}';
    if(!inv&&t&&/html\{filter:/.test(t.css||''))out+='html.gcf-bg{filter:none!important;}';
    out+='#gemini-bg-base{position:fixed!important;top:0!important;left:0!important;width:100vw!important;height:100vh!important;z-index:-2!important;pointer-events:none!important;background:#0b0d12!important;';
    if(inv)out+='filter:invert(1) hue-rotate(180deg)!important;';
    out+='}';
    var data=String(window.__geminiBgData).replace(/["\\\r\n)]/g,'');
    var flt=[];
    if(bg.blur>0)flt.push('blur('+bg.blur+'px)');
    if(inv)flt.push('invert(1) hue-rotate(180deg)');
    out+='#gemini-bg-img{position:fixed!important;top:0!important;left:0!important;width:100vw!important;height:100vh!important;z-index:-1!important;pointer-events:none!important;background-color:transparent!important;background-image:url("'+data+'")!important;background-position:center center!important;background-size:'+bg.fit+'!important;background-repeat:no-repeat!important;opacity:'+(bg.opacity/100)+'!important;';
    if(flt.length)out+='filter:'+flt.join(' ')+'!important;';
    if(bg.blur>0)out+='transform:scale(1.08)!important;';
    out+='}';
    els.base.style.display='block';
    els.img.style.display='block';
  }else{
    root.classList.remove('gcf-bg');
    var b0=document.getElementById('gemini-bg-base');if(b0)b0.style.display='none';
    var i0=document.getElementById('gemini-bg-img');if(i0)i0.style.display='none';
  }
  ss.textContent=out;
}
function syncPanel(){
  var s=window.__geminiSettings;if(!s)return;
  function setIf(id,v){var el=document.getElementById(id);if(el&&document.activeElement!==el)el.value=v;}
  setIf('gtm-font-family',s.font.family||'');
  setIf('gtm-font-size',s.font.size);
  setIf('gtm-font-line',s.font.lineHeight);
  setIf('gtm-bg-opacity',s.background.opacity);
  setIf('gtm-bg-blur',s.background.blur);
  setIf('gtm-bg-fit',s.background.fit);
  var e1=document.getElementById('gtm-font-size-val');if(e1)e1.textContent=s.font.size+'%';
  var e2=document.getElementById('gtm-font-line-val');if(e2)e2.textContent=(+s.font.lineHeight).toFixed(2);
  var e3=document.getElementById('gtm-bg-opacity-val');if(e3)e3.textContent=s.background.opacity+'%';
  var e4=document.getElementById('gtm-bg-blur-val');if(e4)e4.textContent=s.background.blur+'px';
  var e5=document.getElementById('gtm-bg-name');if(e5)e5.textContent=(s.background.enabled&&window.__geminiBgData)?(s.background.name||'自定义背景图'):'未设置背景图';
}
function toastPanel(msg){try{if(window.__geminiToast)window.__geminiToast(msg);}catch(_){}}
function handleImageFile(file){
  if(!file)return;
  if(!/^image\//.test(file.type||'')){toastPanel('请选择图片文件');return;}
  if(file.size>40*1024*1024){toastPanel('图片过大 (>40MB)');return;}
  var fr=new FileReader();
  fr.onload=function(){
    var img=new Image();
    img.onload=function(){
      try{
        var max=2560,w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
        var scale=Math.min(1,max/Math.max(w,h));
        var cw=Math.max(1,Math.round(w*scale)),ch=Math.max(1,Math.round(h*scale));
        var cv=document.createElement('canvas');cv.width=cw;cv.height=ch;
        var ctx=cv.getContext('2d');ctx.drawImage(img,0,0,cw,ch);
        var dataUrl=cv.toDataURL('image/webp',0.9);
        if(dataUrl.indexOf('data:image/webp')!==0)dataUrl=cv.toDataURL('image/jpeg',0.9);
        var m=dataUrl.match(/^data:([^;,]+);/);
        var mime=m?m[1]:'image/jpeg';
        var name=(file.name||'image').replace(/[\r\n\t]/g,' ').trim().slice(0,120);
        window.__geminiBgData=dataUrl;
        window.__geminiBgPending={id:String(Date.now())+'_'+Math.floor(Math.random()*1e9),dataUrl:dataUrl,mime:mime,name:name};
        var s=window.__geminiSettings;
        s.background.enabled=true;s.background.mime=mime;s.background.name=name;
        renderCustomCss();syncPanel();
        toastPanel('背景图片已应用');
      }catch(err){toastPanel('处理图片失败: '+(err&&err.message||err));}
    };
    img.onerror=function(){toastPanel('无法解析图片');};
    img.src=fr.result;
  };
  fr.onerror=function(){toastPanel('读取图片失败');};
  fr.readAsDataURL(file);
}
function boot(){
  if(window.__geminiUIBuilt)return;
  try{
    var ob=document.getElementById('gemini-theme-btn');if(ob)ob.remove();
    var op=document.getElementById('gemini-theme-panel');if(op)op.remove();
    var st=document.getElementById('gemini-theme-style');
    if(!st){st=document.createElement('style');st.id='gemini-theme-style';document.documentElement.appendChild(st);}
    var m=css.match(/THEME: *([a-z-]+)/);
    var active=(m&&themes[m[1]])?m[1]:null;
    st.textContent=active?pickCss(active):css;
    window.__geminiThemePersist=active;
    var cs=document.getElementById('gemini-theme-chrome-style');
    if(!cs){cs=document.createElement('style');cs.id='gemini-theme-chrome-style';document.documentElement.appendChild(cs);}
    cs.textContent=CHROME_CSS;
    var sst=document.getElementById('gemini-settings-style');
    if(!sst){sst=document.createElement('style');sst.id='gemini-settings-style';document.documentElement.appendChild(sst);}
    window.__geminiSettings=mergeSettings(INITIAL_SETTINGS);
    window.__geminiBgData=INITIAL_BG_DATA||null;
    renderCustomCss();
    var btn=document.createElement('button');btn.id='gemini-theme-btn';btn.textContent='🎨';btn.title='Gemini 主题';btn.type='button';
    btn.onclick=function(){var p=document.getElementById('gemini-theme-panel');if(p){p.classList.toggle('open');mark();}};
    document.body.appendChild(btn);
    var panel=document.createElement('div');panel.id='gemini-theme-panel';
    var box=document.createElement('div');box.className='gtm-box';
    box.innerHTML='<div class="gtm-title">选择主题</div>'+
      '<div class="gtm-grid"></div>'+
      '<div class="gtm-sec"><div class="gtm-sec-title">字体</div>'+
      '<div class="gtm-row"><label>字体族</label><input id="gtm-font-family" type="text" list="gtm-font-list" placeholder="跟随客户端默认" maxlength="80">'+
      '<datalist id="gtm-font-list"><option value="Microsoft YaHei"><option value="DengXian"><option value="SimHei"><option value="SimSun"><option value="KaiTi"><option value="Segoe UI"><option value="Noto Sans SC"><option value="Source Han Sans SC"></datalist></div>'+
      '<div class="gtm-row"><label>字号</label><input id="gtm-font-size" type="range" min="80" max="130" step="5"><span id="gtm-font-size-val" class="gtm-val"></span></div>'+
      '<div class="gtm-row"><label>行高</label><input id="gtm-font-line" type="range" min="1" max="2.2" step="0.05"><span id="gtm-font-line-val" class="gtm-val"></span></div>'+
      '</div>'+
      '<div class="gtm-sec"><div class="gtm-sec-title">背景图片</div>'+
      '<div class="gtm-actions"><button type="button" id="gtm-bg-pick" class="gtm-btn">选择图片</button><button type="button" id="gtm-bg-clear" class="gtm-btn">清除背景</button></div>'+
      '<input id="gtm-bg-file" type="file" accept="image/*" style="display:none">'+
      '<div id="gtm-bg-name" class="gtm-bgname">未设置背景图</div>'+
      '<div class="gtm-row"><label>透明度</label><input id="gtm-bg-opacity" type="range" min="0" max="100" step="1"><span id="gtm-bg-opacity-val" class="gtm-val"></span></div>'+
      '<div class="gtm-row"><label>模糊</label><input id="gtm-bg-blur" type="range" min="0" max="20" step="1"><span id="gtm-bg-blur-val" class="gtm-val"></span></div>'+
      '<div class="gtm-row"><label>显示方式</label><select id="gtm-bg-fit"><option value="cover">铺满</option><option value="contain">适应</option></select></div>'+
      '</div>'+
      '<button id="gemini-theme-restore" type="button">一键恢复原版</button>';
    panel.appendChild(box);
    var toastEl=document.createElement('div');toastEl.id='gemini-theme-toast';panel.appendChild(toastEl);
    document.body.appendChild(panel);
    var grid=box.querySelector('.gtm-grid');
    for(var k in themes){
      var card=document.createElement('div');card.className='gtm-card';card.setAttribute('data-t',k);
      var sw=document.createElement('div');sw.className='gtm-sw';sw.style.background=themes[k].swatch;
      var lb=document.createElement('div');lb.className='gtm-lb';lb.textContent=themes[k].label;
      card.appendChild(sw);card.appendChild(lb);grid.appendChild(card);
    }
    syncPanel();
    panel.addEventListener('click',function(e){
      var c=e.target&&e.target.closest?e.target.closest('.gtm-card'):null;
      if(c){var k=c.getAttribute('data-t');var t=themes[k];if(!t)return;st.textContent=pickCss(k);window.__geminiThemePersist=k;renderCustomCss();mark();toast('已切换到 '+t.label);return;}
      var id=e.target&&e.target.id;
      if(id==='gemini-theme-restore'){window.__geminiRestoreRequest=1;toast('已恢复原版文件, 重启 Gemini 生效');return;}
      if(id==='gtm-bg-pick'){var fi=document.getElementById('gtm-bg-file');if(fi)fi.click();return;}
      if(id==='gtm-bg-clear'){
        window.__geminiBgPending=null;window.__geminiBgData=null;
        var s=window.__geminiSettings;s.background.enabled=false;s.background.mime='';s.background.name='';
        renderCustomCss();syncPanel();toast('已清除背景图片');return;
      }
      if(e.target===panel)panel.classList.remove('open');
    });
    panel.addEventListener('input',function(e){
      var id=e.target&&e.target.id;if(!id)return;
      var s=window.__geminiSettings;var v=e.target.value;
      if(id==='gtm-font-family'){s.font.family=v;renderCustomCss();}
      else if(id==='gtm-font-size'){var el=document.getElementById('gtm-font-size-val');if(el)el.textContent=v+'%';}
      else if(id==='gtm-font-line'){s.font.lineHeight=Math.round((+v)*100)/100;renderCustomCss();var el2=document.getElementById('gtm-font-line-val');if(el2)el2.textContent=(+s.font.lineHeight).toFixed(2);}
      else if(id==='gtm-bg-opacity'){s.background.opacity=Math.round(+v);renderCustomCss();var el3=document.getElementById('gtm-bg-opacity-val');if(el3)el3.textContent=s.background.opacity+'%';}
      else if(id==='gtm-bg-blur'){s.background.blur=Math.round((+v)*10)/10;renderCustomCss();var el4=document.getElementById('gtm-bg-blur-val');if(el4)el4.textContent=s.background.blur+'px';}
    });
    panel.addEventListener('change',function(e){
      var id=e.target&&e.target.id;if(!id)return;
      var s=window.__geminiSettings;
      if(id==='gtm-font-size'){s.font.size=Math.round(+e.target.value);var el=document.getElementById('gtm-font-size-val');if(el)el.textContent=s.font.size+'%';}
      else if(id==='gtm-bg-fit'){s.background.fit=e.target.value==='contain'?'contain':'cover';renderCustomCss();}
      else if(id==='gtm-bg-file'){var f=e.target.files&&e.target.files[0];if(f)handleImageFile(f);e.target.value='';}
    });
    panel.addEventListener('dragover',function(e){e.preventDefault();});
    panel.addEventListener('drop',function(e){e.preventDefault();var f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];if(f)handleImageFile(f);});
    function mark(){var cards=panel.querySelectorAll('.gtm-card');for(var i=0;i<cards.length;i++){cards[i].classList.toggle('gtm-on',cards[i].getAttribute('data-t')===window.__geminiThemePersist);}}
    window.__geminiApplyTheme=function(k){var t=themes[k];if(!t)return;st.textContent=pickCss(k);window.__geminiThemePersist=k;renderCustomCss();mark();};
    window.__geminiApplySettings=function(s,bgData){
      if(arguments.length>1)window.__geminiBgData=bgData||null;
      window.__geminiSettings=mergeSettings(s);
      renderCustomCss();syncPanel();
    };
    function toast(msg){var t=document.getElementById('gemini-theme-toast');t.textContent=msg;t.classList.add('show');setTimeout(function(){t.classList.remove('show');},2400);}
    window.__geminiToast=toast;
    mark();
    window.__geminiUIBuilt=true;
  }catch(e){window.__geminiUIError=(e&&e.message?e.message:String(e))+' @@ '+((e&&e.stack)||'').split(String.fromCharCode(10)).slice(1,4).join(' >> ');}
}
if(document.body){boot();}else{var iv=setInterval(function(){if(document.body){clearInterval(iv);boot();}},300);}
})`;

function buildHook(appName, themes) {
  return HOOK_START + '\n' + `(function(){
const fs=require('fs');
const BS=String.fromCharCode(92);
const BASE=(process.env.LOCALAPPDATA||'').split(BS).join('/')+'/Google/Gemini';
const APPDIR=BASE+'/${appName}';
const CSS_PATH=BASE+'/custom-ui.css';
const SETTINGS_PATH=BASE+'/custom-ui-settings.json';
const BG_PATH=BASE+'/custom-ui-bg.img';
const LOG_PATH=BASE+'/custom-ui.log';
const THEMES=${JSON.stringify(themePayload())};
const DEFAULTS=${JSON.stringify(DEFAULT_SETTINGS)};
const UI_BODY=${JSON.stringify(UI_SOURCE)};
const CHROME_CSS=${JSON.stringify(CHROME_CSS)};
const NL=String.fromCharCode(10);
function log(m){try{fs.appendFileSync(LOG_PATH,new Date().toISOString()+' '+m+NL);}catch(_){}}
log('hook boot v6');
try{
const {app,BrowserWindow,WebContents}=require('electron');
function num(v,min,max,def){var n=+v;if(!isFinite(n))return def;if(n<min)return min;if(n>max)return max;return n;}
function cleanText(v,maxLen){return typeof v==='string'?v.replace(/[\\r\\n\\t]/g,' ').trim().slice(0,maxLen):'';}
function normalizeSettings(s){
  s=s&&typeof s==='object'?s:{};
  var f=s.font&&typeof s.font==='object'?s.font:{};
  var b=s.background&&typeof s.background==='object'?s.background:{};
  return {
    font:{family:cleanText(f.family,80),size:Math.round(num(f.size,80,130,DEFAULTS.font.size)),lineHeight:Math.round(num(f.lineHeight,1,2.2,DEFAULTS.font.lineHeight)*100)/100},
    background:{enabled:!!b.enabled,mime:/^image\\/(png|jpeg|webp|gif|bmp)$/.test(b.mime||'')?b.mime:'',name:cleanText(b.name,120),opacity:Math.round(num(b.opacity,0,100,DEFAULTS.background.opacity)),blur:Math.round(num(b.blur,0,20,DEFAULTS.background.blur)*10)/10,fit:b.fit==='contain'?'contain':'cover'}
  };
}
function readSettingsRaw(){try{return fs.readFileSync(SETTINGS_PATH,'utf8');}catch(_){return '';}}
function readSettings(){try{return normalizeSettings(JSON.parse(readSettingsRaw()||'{}'));}catch(_){return normalizeSettings({});}}
function writeSettings(s){var ns=normalizeSettings(s);var raw=JSON.stringify(ns,null,2)+NL;try{fs.writeFileSync(SETTINGS_PATH,raw,'utf8');}catch(e){log('write settings error '+e.message);}return raw;}
function bgStamp(){try{var st=fs.statSync(BG_PATH);return st.size+':'+Math.round(st.mtimeMs);}catch(_){return '';}}
function readBgData(){
  try{
    var s=readSettings();
    if(!s.background.enabled||!s.background.mime)return null;
    var buf=fs.readFileSync(BG_PATH);
    return 'data:'+s.background.mime+';base64,'+buf.toString('base64');
  }catch(_){return null;}
}
function saveBgPending(p){
  try{
    if(!p||typeof p.dataUrl!=='string')return '';
    var m=p.dataUrl.match(/^data:(image\\/[a-z+.-]+);base64,([\\s\\S]+)$/);
    if(!m)return '';
    if(!/^image\\/(png|jpeg|webp|gif|bmp)$/.test(m[1]))return '';
    var buf=Buffer.from(m[2],'base64');
    if(buf.length<32||buf.length>30*1024*1024)return '';
    fs.writeFileSync(BG_PATH,buf);
    return m[1];
  }catch(e){log('save bg error '+e.message);return '';}
}
var nativeTheme=null;try{nativeTheme=require('electron').nativeTheme;}catch(_){}
// 按主题同步标题栏/系统外观: 深色主题用 dark, paper 用 light (网页本身明暗由渲染端自适应反色处理)
function syncNativeTheme(name){
  try{var t=THEMES[name];if(!t||!nativeTheme)return;var want=t.dark?'dark':'light';if(nativeTheme.themeSource!==want)nativeTheme.themeSource=want;}catch(_){}
}
function readCss(){try{return fs.readFileSync(CSS_PATH,'utf8');}catch(_){return '';}}
function applyZoom(wc,settings){
  try{
    if(!wc||!wc.setZoomFactor)return;
    var f=Math.max(0.8,Math.min(1.3,(settings&&settings.font?settings.font.size:100)/100));
    if(wc.__customUIZoom!==f){wc.__customUIZoom=f;wc.setZoomFactor(f);}
  }catch(e){log('zoom error '+e.message);}
}
function buildChrome(wc){
  var css=readCss();
  var settings=readSettings();
  var raw=readSettingsRaw();
  var stamp=bgStamp();
  var bgData=readBgData();
  wc.__customUISettingsRaw=raw;
  wc.__customUIBgStamp=stamp;
  wc.__customUIBgData=bgData;
  wc.executeJavaScript(UI_BODY+"("+JSON.stringify(css)+","+JSON.stringify(THEMES)+","+JSON.stringify(CHROME_CSS)+","+JSON.stringify(settings)+","+JSON.stringify(bgData)+")")
    .catch(function(e){log('chrome error '+e.message);});
}
function probeDom(wc){
  wc.executeJavaScript("(function(){try{" +
    "var out=[];var b=document.body;if(!b)return 'no body';" +
    "var kids=b.children;out.push('body children: '+kids.length);" +
    "for(var i=0;i<Math.min(kids.length,30);i++){var e=kids[i];out.push(' - '+e.tagName+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className.trim()?'.'+e.className.trim().split(' ').slice(0,4).join('.'):''));}" +
    "var cs=getComputedStyle(b);out.push('body bg: '+cs.backgroundColor+' | img: '+cs.backgroundImage.slice(0,90));" +
    "var hs=getComputedStyle(document.documentElement);out.push('html bg: '+hs.backgroundColor+' filter: '+hs.filter);" +
    "var sn=document.querySelector('bard-sidenav');if(sn){out.push('sidenav bg: '+getComputedStyle(sn).backgroundColor);}" +
    "out.push('html rect h: '+Math.round(document.documentElement.getBoundingClientRect().height)+' body scrollH: '+b.scrollHeight+' innerH: '+window.innerHeight+' innerW: '+window.innerWidth);" +
    "var gb=document.getElementById('gemini-theme-btn');if(gb){var gr=gb.getBoundingClientRect();var gc=getComputedStyle(gb);out.push('btn rect: '+Math.round(gr.left)+','+Math.round(gr.top)+' '+Math.round(gr.width)+'x'+Math.round(gr.height)+' pos:'+gc.position+' disp:'+gc.display+' z:'+gc.zIndex+' bg:'+gc.backgroundColor);var ef=document.elementFromPoint(window.innerWidth-40,window.innerHeight-40);out.push('elementFromPoint(bottom-right): '+(ef?ef.tagName+(ef.id?'#'+ef.id:''):'null'));}else{out.push('btn: MISSING');}" +
    "var ql=document.querySelector('ql-input-box,.ql-input-box');out.push('ql-input-box: '+(ql?'yes':'no'));" +
    "var ar=document.querySelector('chat-app-orchestrator');if(ar){var inner=ar.shadowRoot||ar;out.push('app-root '+(ar.shadowRoot?'[shadow]':'[light]')+' bg:'+getComputedStyle(ar).backgroundColor);var ds=inner.querySelectorAll('*');var seen={};var n=0;for(var i2=0;i2<ds.length&&n<40;i2++){var e3=ds[i2];var c3=getComputedStyle(e3);var bg3=c3.backgroundColor;if(bg3&&bg3!=='rgba(0, 0, 0, 0)'){var key=e3.tagName+'|'+bg3;if(!seen[key]){seen[key]=1;out.push(' * '+e3.tagName+(typeof e3.className==='string'&&e3.className.trim()?'.'+e3.className.trim().split(' ')[0]:'')+'='+bg3);n++;}}}}else{out.push('app-root: not found');}" +
    "var all=document.querySelectorAll('*');var opaque=[];" +
    "for(var i=0;i<all.length&&i<5000;i++){var e2=all[i];var r=e2.getBoundingClientRect();if(r.width>300&&r.height>200){var c=getComputedStyle(e2);var bg=c.backgroundColor;if(bg&&bg!=='rgba(0, 0, 0, 0)'&&bg!=='transparent'){opaque.push(e2.tagName+(e2.id?'#'+e2.id:'')+'='+bg);}}}" +
    "out.push('large opaque ('+opaque.length+'): '+opaque.slice(0,25).join(' | '));" +
    "return out.join(' || ');}catch(e){return 'probe error '+e.message;}})()")
    .then(function(r){log('DOM PROBE: '+r);})
    .catch(function(e){log('probe error '+e.message);});
}
function doRestore(wc){
  try{
    try{wc.setZoomFactor(1);}catch(_){}
    var asar=APPDIR+'/resources/app.asar';
    var asarOrig=APPDIR+'/resources/app.asar.orig';
    var exe=APPDIR+'/Gemini.exe';
    var exeOrig=APPDIR+'/Gemini.exe.orig';
    var msg='';
    if(fs.existsSync(asarOrig)){fs.copyFileSync(asarOrig,asar);msg='asar 已还原';}
    if(fs.existsSync(exeOrig)){
      try{fs.renameSync(exe,exe+'.restored-'+Date.now());}catch(_){}
      fs.copyFileSync(exeOrig,exe);msg+=' exe 已还原(fuse 恢复开启)';
    }
    log('in-app restore: '+msg);
    wc.executeJavaScript("(function(){if(window.__geminiToast)window.__geminiToast('已恢复原版, 重启 Gemini 生效');})()").catch(function(){});
  }catch(e){log('restore error '+e.message);}
}
function poll(wc){
  setInterval(function(){
    try{
      if(wc.isDestroyed&&wc.isDestroyed())return;
      // CLI 切主题 (custom-ui.css 变化) 实时套用到已打开窗口
      try{
        var fc=fs.readFileSync(CSS_PATH,'utf8');
        if(wc.__customUIFileCss===undefined){wc.__customUIFileCss=fc;}
        else if(fc!==wc.__customUIFileCss){
          wc.__customUIFileCss=fc;
          var mm=fc.match(/THEME: *([a-z-]+)/);
          if(mm&&THEMES[mm[1]]){syncNativeTheme(mm[1]);wc.executeJavaScript('window.__geminiApplyTheme&&window.__geminiApplyTheme('+JSON.stringify(mm[1])+')').catch(function(){});}
        }
      }catch(_){}
      // CLI 修改字体 / 背景设置 实时套用到已打开窗口
      var externalSettingsApplied=false;
      try{
        var raw=readSettingsRaw();
        var stamp=bgStamp();
        var cfgChanged=(raw!==wc.__customUISettingsRaw);
        var bgChanged=(stamp!==wc.__customUIBgStamp);
        if(cfgChanged||bgChanged){
          var ns=readSettings();
          if(bgChanged||wc.__customUIBgData===undefined)wc.__customUIBgData=readBgData();
          wc.__customUISettingsRaw=raw;
          wc.__customUIBgStamp=stamp;
          externalSettingsApplied=true;
          applyZoom(wc,ns);
          wc.executeJavaScript('window.__geminiApplySettings&&window.__geminiApplySettings('+JSON.stringify(ns)+','+JSON.stringify(wc.__customUIBgData||null)+')').catch(function(){});
        }
      }catch(_){}
      wc.executeJavaScript("(function(){var err=window.__geminiUIError||null;window.__geminiUIError=null;return JSON.stringify({theme:window.__geminiThemePersist||null,restore:window.__geminiRestoreRequest||0,err:err,w:window.innerWidth,h:window.innerHeight,href:location.href,btn:!!document.getElementById('gemini-theme-btn'),ps:!!(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches),settings:window.__geminiSettings||null,bgPending:window.__geminiBgPending||null});})()")
        .then(function(res){
          if(!res)return;
          var st;try{st=JSON.parse(res);}catch(_){return;}
          var v=st.w+'x'+st.h+' btn='+st.btn+' dark='+st.ps;
          if(wc.__v!==v){wc.__v=v;log('viewport wc='+wc.id+' '+v+' '+st.href);}
          if(st.err)log('UI boot error: '+st.err);
          if(st.bgPending){
            var p=st.bgPending;
            var pm=saveBgPending(p);
            if(pm){
              var cur=readSettings();
              cur.background.enabled=true;cur.background.mime=pm;cur.background.name=cleanText(p.name||'',120);
              var praw=writeSettings(cur);
              wc.__customUISettingsRaw=praw;
              wc.__customUIBgStamp=bgStamp();
              wc.__customUIBgData=readBgData();
              log('bg image saved '+(p.name||'')+' '+pm);
              if(externalSettingsApplied)wc.executeJavaScript('window.__geminiApplySettings&&window.__geminiApplySettings('+JSON.stringify(cur)+','+JSON.stringify(wc.__customUIBgData||null)+')').catch(function(){});
              wc.executeJavaScript("(function(){if(window.__geminiBgPending&&window.__geminiBgPending.id==="+JSON.stringify(p.id||'')+")window.__geminiBgPending=null;})()").catch(function(){});
            }else{
              log('bg image save failed');
              wc.executeJavaScript("(function(){if(window.__geminiBgPending)window.__geminiBgPending=null;if(window.__geminiToast)window.__geminiToast('背景图片保存失败');})()").catch(function(){});
            }
          }
          if(st.settings&&!externalSettingsApplied){
            try{
              var ss=normalizeSettings(st.settings);
              var cur2=readSettings();
              if(JSON.stringify(ss)!==JSON.stringify(cur2)){
                var sraw=writeSettings(ss);
                wc.__customUISettingsRaw=sraw;
                if(cur2.background.enabled&&!ss.background.enabled){
                  try{fs.unlinkSync(BG_PATH);}catch(_){}
                  wc.__customUIBgStamp=bgStamp();
                  wc.__customUIBgData=null;
                }
                applyZoom(wc,ss);
                log('settings persisted font='+(ss.font.family||'default')+','+ss.font.size+'%,'+ss.font.lineHeight+' bg='+(ss.background.enabled?'on':'off'));
              }
            }catch(_){}
          }
          if(st.theme&&st.theme!==wc.__customUILastTheme&&THEMES[st.theme]){
            wc.__customUILastTheme=st.theme;
            try{var wtxt='/* THEME: '+st.theme+' */'+NL+THEMES[st.theme].css;fs.writeFileSync(CSS_PATH,wtxt,'utf8');wc.__customUIFileCss=wtxt;log('theme persisted '+st.theme);}catch(e){log('persist error '+e.message);}
            syncNativeTheme(st.theme);
          }
          if(st.restore&&!wc.__customUIRestored){wc.__customUIRestored=true;doRestore(wc);}
        }).catch(function(){});
    }catch(_){}
  },1500);
}
function findWin(wc){
  try{
    const el=require('electron');
    const b=el.BrowserWindow&&el.BrowserWindow.fromWebContents(wc); if(b&&!b.isDestroyed())return b;
    const ws=(el.BaseWindow&&el.BaseWindow.getAllWindows)?el.BaseWindow.getAllWindows():[];
    for(const w of ws){try{const ch=(w.contentView&&w.contentView.children)||[];for(const c of ch){if(c&&c.webContents===wc)return w;}}catch(_){}}
  }catch(_){}
  return null;
}
function clampWin(w){
  try{
    const sc=require('electron').screen; if(!sc){log('clamp no screen');return;} if(w.isDestroyed())return;
    const b=w.getBounds(); if(!b)return;
    const wa=sc.getDisplayMatching(b).workArea;
    let nb={x:b.x,y:b.y,width:b.width,height:b.height};
    if(nb.width>wa.width)nb.width=wa.width;
    if(nb.height>wa.height)nb.height=wa.height;
    if(nb.x<wa.x)nb.x=wa.x;
    if(nb.y<wa.y)nb.y=wa.y;
    if(nb.x+nb.width>wa.x+wa.width)nb.x=wa.x+wa.width-nb.width;
    if(nb.y+nb.height>wa.y+wa.height)nb.y=wa.y+wa.height-nb.height;
    if(nb.x!==b.x||nb.y!==b.y||nb.width!==b.width||nb.height!==b.height){w.setBounds(nb);log('clamped window '+JSON.stringify(b)+' -> '+JSON.stringify(nb));}
  }catch(e){log('clamp error '+(e&&e.message||e));}
}
function scheduleClamp(wc){
  if(wc.__customUIClampScheduled)return; wc.__customUIClampScheduled=true;
  [600,2000,5000].forEach(function(d){setTimeout(function(){try{var w=findWin(wc);if(w)clampWin(w);}catch(_){}},d);});
}
function applyUI(target){
  const wc=target&&target.webContents?target.webContents:target;
  if(!wc||wc.__customUIHooked)return;
  wc.__customUIHooked=true;
  log('hooked wc id='+wc.id+' type='+(wc.getType?wc.getType():'?'));
  wc.on('did-start-navigation',function(){wc.__customUILastCSS=null;wc.__customUIZoom=null;});
  const apply=function(){try{
    const u=wc.getURL?wc.getURL():'';
    if(u.indexOf('https://gemini.google.com/')!==0)return;
    scheduleClamp(wc);
    const css=readCss();
    const settings=readSettings();
    applyZoom(wc,settings);
    if(css.trim()&&css!==wc.__customUILastCSS){
      wc.__customUILastCSS=css;
      wc.__customUIFileCss=css;
      const tn=(css.match(/THEME: *([a-z-]+)/)||[])[1]||'';
      syncNativeTheme(tn);
      log('applied '+css.length+' chars wc='+wc.id+' theme='+tn);
    }
    buildChrome(wc);
    if(!wc.__customUIProbed){wc.__customUIProbed=true;probeDom(wc);}
  }catch(e){log('apply error '+e.message);}};
  wc.on('dom-ready',function(){setTimeout(apply,0);});
  wc.on('did-finish-load',apply);
  wc.on('did-navigate',apply);
  apply();
  poll(wc);
}
function patchProto(proto){
  var oU=proto.loadURL,oF=proto.loadFile,oG=proto.goto;
  proto.loadURL=function(){applyUI(this);return oU.apply(this,arguments);};
  proto.loadFile=function(){applyUI(this);return oF.apply(this,arguments);};
  if(oG)proto.goto=function(){applyUI(this);return oG.apply(this,arguments);};
}
patchProto(BrowserWindow.prototype);
if(WebContents&&WebContents.prototype)patchProto(WebContents.prototype);
app.on('browser-window-created',function(e,win){applyUI(win);});
app.on('web-contents-created',function(e,wc){applyUI(wc);});
log('hooks installed');
}catch(e){log('boot error '+(e&&e.stack||e));}
})();
`;
}
// ============================ 命令 ============================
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
  const out = rebuildAsar(buf, hdr, dataStart, mainPath, newMain);
  fs.writeFileSync(p.asar, out);
  console.log('app.asar 重建: ' + out.length + ' bytes (main.js ' + node.size + ' -> ' + newMain.length + ')');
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
  if (fs.existsSync(p.asarOrig)) { fs.copyFileSync(p.asarOrig, p.asar); done.push('app.asar'); }
  if (fs.existsSync(p.exeOrig)) { fs.copyFileSync(p.exeOrig, p.exe); done.push('Gemini.exe (fuse 恢复 ON)'); }
  if (!done.length) { console.log('没有 .orig 备份可还原'); return; }
  console.log('已恢复原版: ' + done.join(', '));
  console.log('custom-ui.css 保留。重启 Gemini 即为原版。');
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

const cmd = process.argv[2];
try {
  if (cmd === 'install') cmdInstall();
  else if (cmd === 'restore') cmdRestore();
  else if (cmd === 'status') cmdStatus();
  else if (cmd === 'theme') { const n = process.argv[3]; if (!n) { cmdList(); console.log('用法: theme <name>'); } else cmdTheme(n); }
  else if (cmd === 'list') cmdList();
  else if (cmd === 'font') cmdFont(process.argv.slice(3));
  else if (cmd === 'bg') cmdBg(process.argv.slice(3));
  else menu();
} catch (e) {
  console.error('错误: ' + e.message);
  process.exit(1);
}
