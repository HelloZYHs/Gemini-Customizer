#!/usr/bin/env node
'use strict';
/*
 * gemini-customizer — Gemini 桌面客户端 (Electron) 自定义 UI / 主题工具
 * 单文件、零 npm 依赖、跨电脑复用 (仅需 Node.js >= 18)。
 * 自动定位 %LOCALAPPDATA%\Google\Gemini\app-<版本>。
 *
 * 命令: install | restore | status | theme <name> | list
 * 无参数进入交互菜单。
 * 客户端内: 右下角 🎨 按钮 -> 弹框切换主题, 含"一键恢复原版"。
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
    swatch: 'linear-gradient(135deg,#0b0d12 0%,#1b1030 100%)',
    tint: 'radial-gradient(1100px 600px at 75% -10%,rgba(124,58,237,.20),transparent 60%),radial-gradient(900px 500px at 5% 115%,rgba(56,189,248,.14),transparent 60%)',
    css: 'html,body{background:#0b0d12!important;background-image:radial-gradient(1100px 600px at 75% -10%,rgba(124,58,237,.16),transparent 60%),radial-gradient(900px 500px at 5% 115%,rgba(56,189,248,.10),transparent 60%)!important;background-attachment:fixed!important;}' + SURFACE_DARK,
  },
  amoled: {
    label: 'AMOLED 纯黑',
    dark: true,
    swatch: 'linear-gradient(135deg,#000000,#0a0a0a)',
    css: 'html,body{background:#000!important;}' + SURFACE_DARK,
  },
  ocean: {
    label: '深海之蓝',
    dark: true,
    swatch: 'linear-gradient(135deg,#04263a,#0a4a6b)',
    tint: 'linear-gradient(160deg,rgba(4,38,58,.55) 0%,rgba(7,51,80,.55) 50%,rgba(10,74,107,.55) 100%)',
    css: 'html,body{background:linear-gradient(160deg,#04263a 0%,#073350 50%,#0a4a6b 100%)!important;background-attachment:fixed!important;}' + SURFACE_DARK,
  },
  forest: {
    label: '森林苔绿',
    dark: true,
    swatch: 'linear-gradient(160deg,#0c1f16,#1d3a2a)',
    tint: 'linear-gradient(160deg,rgba(12,31,22,.55) 0%,rgba(18,41,29,.55) 50%,rgba(29,58,42,.55) 100%)',
    css: 'html,body{background:linear-gradient(160deg,#0c1f16 0%,#12291d 50%,#1d3a2a 100%)!important;background-attachment:fixed!important;}' + SURFACE_DARK,
  },
  aurora: {
    label: '极光紫霞',
    dark: true,
    swatch: 'linear-gradient(135deg,#150f2e,#3b1d5e)',
    tint: 'radial-gradient(1000px 500px at 20% -10%,rgba(168,85,247,.24),transparent 60%),radial-gradient(800px 450px at 90% 110%,rgba(45,212,191,.17),transparent 60%)',
    css: 'html,body{background:#150f2e!important;background-image:radial-gradient(1000px 500px at 20% -10%,rgba(168,85,247,.20),transparent 60%),radial-gradient(800px 450px at 90% 110%,rgba(45,212,191,.14),transparent 60%)!important;background-attachment:fixed!important;}' + SURFACE_DARK,
  },
  paper: {
    label: '暖白纸张',
    dark: false,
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
    out[k] = { label: t.label, swatch: t.swatch, dark: !!t.dark, css: t.css, cssInv: invertVariant(t.css, t.tint) };
  }
  return out;
}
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
// ============================ hook v5 (注入 main.js 头部) ============================
function buildHook(appName, themes) {
  return HOOK_START + '\n' + `(function(){
const fs=require('fs');
const BS=String.fromCharCode(92);
const BASE=(process.env.LOCALAPPDATA||'').split(BS).join('/')+'/Google/Gemini';
const APPDIR=BASE+'/${appName}';
const CSS_PATH=BASE+'/custom-ui.css';
const LOG_PATH=BASE+'/custom-ui.log';
const THEMES=${JSON.stringify(themePayload())};
const NL=String.fromCharCode(10);
function log(m){try{fs.appendFileSync(LOG_PATH,new Date().toISOString()+' '+m+NL);}catch(_){}}
log('hook boot v5');
try{
const {app,BrowserWindow,WebContents}=require('electron');
var nativeTheme=null;try{nativeTheme=require('electron').nativeTheme;}catch(_){}
// 按主题同步标题栏/系统外观: 深色主题用 dark, paper 用 light (网页本身明暗由渲染端自适应反色处理)
function syncNativeTheme(name){
  try{var t=THEMES[name];if(!t||!nativeTheme)return;var want=t.dark?'dark':'light';if(nativeTheme.themeSource!==want)nativeTheme.themeSource=want;}catch(_){}
}
function readCss(){try{return fs.readFileSync(CSS_PATH,'utf8');}catch(_){return '';}}
const UI_BODY=
"function detectAppDark(){try{var ss=['bard-sidenav','mat-sidenav','side-navigation','chat-app-orchestrator'];for(var i=0;i<ss.length;i++){var el=document.querySelector(ss[i]);if(!el)continue;var bg=getComputedStyle(el).backgroundColor;var p=bg.match(/[0-9.]+/g);if(p&&p.length>=3){var sum=(+p[0])+(+p[1])+(+p[2]);if(sum>30)return (0.299*(+p[0])+0.587*(+p[1])+0.114*(+p[2]))<128;}}}catch(e){}return !!(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);}" +
"function pickCss(k){var t=themes[k];if(!t)return css;return (detectAppDark()===!!t.dark)?t.css:t.cssInv;}" +
"function boot(){" +
"if(window.__geminiUIBuilt)return;" +
"try{" +
"var ob=document.getElementById('gemini-theme-btn');if(ob)ob.remove();" +
"var op=document.getElementById('gemini-theme-panel');if(op)op.remove();" +
"var st=document.getElementById('gemini-theme-style');" +
"if(!st){st=document.createElement('style');st.id='gemini-theme-style';document.documentElement.appendChild(st);}" +
"var m=css.match(/THEME: *([a-z-]+)/);" +
"var active=(m&&themes[m[1]])?m[1]:null;" +
"st.textContent=active?pickCss(active):css;" +
"window.__geminiThemePersist=active;" +
"var cs=document.getElementById('gemini-theme-chrome-style');" +
"if(!cs){cs=document.createElement('style');cs.id='gemini-theme-chrome-style';document.documentElement.appendChild(cs);}" +
"cs.textContent=CHROME_CSS;" +
"var btn=document.createElement('button');btn.id='gemini-theme-btn';btn.textContent='🎨';btn.title='Gemini 主题';" +
"btn.onclick=function(){var p=document.getElementById('gemini-theme-panel');if(p){p.classList.toggle('open');mark();}};" +
"document.body.appendChild(btn);" +
"var panel=document.createElement('div');panel.id='gemini-theme-panel';" +
"var box=document.createElement('div');box.className='gtm-box';" +
"var ttl=document.createElement('div');ttl.className='gtm-title';ttl.textContent='选择主题';box.appendChild(ttl);" +
"var grid=document.createElement('div');grid.className='gtm-grid';" +
"for(var k in themes){var card=document.createElement('div');card.className='gtm-card';card.setAttribute('data-t',k);var sw=document.createElement('div');sw.className='gtm-sw';sw.style.background=themes[k].swatch;var lb=document.createElement('div');lb.className='gtm-lb';lb.textContent=themes[k].label;card.appendChild(sw);card.appendChild(lb);grid.appendChild(card);}" +
"box.appendChild(grid);" +
"var rb=document.createElement('button');rb.id='gemini-theme-restore';rb.textContent='一键恢复原版';box.appendChild(rb);" +
"var tst=document.createElement('div');tst.id='gemini-theme-toast';box.appendChild(tst);" +
"panel.appendChild(box);" +
"document.body.appendChild(panel);" +
"panel.addEventListener('click',function(e){" +
"var c=e.target.closest('.gtm-card');" +
"if(c){var k=c.getAttribute('data-t');var t=themes[k];if(!t)return;st.textContent=pickCss(k);window.__geminiThemePersist=k;mark();toast('已切换到 '+t.label);return;}" +
"if(e.target.id==='gemini-theme-restore'){window.__geminiRestoreRequest=1;toast('已恢复原版文件, 重启 Gemini 生效');return;}" +
"if(e.target===panel)panel.classList.remove('open');" +
"});" +
"function mark(){var cards=panel.querySelectorAll('.gtm-card');for(var i=0;i<cards.length;i++){cards[i].classList.toggle('gtm-on',cards[i].getAttribute('data-t')===window.__geminiThemePersist);}}" +
"window.__geminiApplyTheme=function(k){var t=themes[k];if(!t)return;st.textContent=pickCss(k);window.__geminiThemePersist=k;mark();};" +
"function toast(msg){var t=document.getElementById('gemini-theme-toast');t.textContent=msg;t.classList.add('show');setTimeout(function(){t.classList.remove('show');},2400);}" +
"window.__geminiToast=toast;" +
"mark();" +
"window.__geminiUIBuilt=true;" +
"}catch(e){window.__geminiUIError=(e&&e.message?e.message:String(e))+' @@ '+((e&&e.stack)||'').split(String.fromCharCode(10)).slice(1,4).join(' >> ');}" +
"}" +
"if(document.body){boot();}else{var iv=setInterval(function(){if(document.body){clearInterval(iv);boot();}},300);}";
// 用 vh/vw 视口单位定位: paper 主题 html 挂 filter 后 fixed 包含块变成 html 盒(可能高于视口),
// bottom/right 会锚到内容底部; 视口单位+显式 top/left 不受包含块高度影响
const CHROME_CSS=
"#gemini-theme-btn{position:fixed;top:calc(100vh - 64px);left:calc(100vw - 64px);z-index:2147483646;width:46px;height:46px;border-radius:50%;background:#1a73e8;color:#fff;border:none;cursor:pointer;font-size:22px;box-shadow:0 2px 10px rgba(0,0,0,.45);}" +
"#gemini-theme-panel{position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:2147483647;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center;}" +
"#gemini-theme-panel.open{display:flex;}" +
"#gemini-theme-panel .gtm-box{background:#1e1f24;color:#e8eaed;border-radius:14px;padding:20px 22px;max-width:460px;box-shadow:0 8px 30px rgba(0,0,0,.5);}" +
".gtm-title{font-size:15px;font-weight:600;margin-bottom:14px;}" +
".gtm-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;}" +
".gtm-card{cursor:pointer;border-radius:10px;padding:8px;border:2px solid transparent;text-align:center;}" +
".gtm-card.gtm-on{border-color:#1a73e8;}" +
".gtm-sw{height:44px;border-radius:8px;margin-bottom:6px;}" +
".gtm-lb{font-size:12px;color:#cfd3dc;}" +
"#gemini-theme-restore{margin-top:14px;width:100%;padding:9px;border:none;border-radius:8px;background:#3c4043;color:#e8eaed;cursor:pointer;font-size:13px;}" +
"#gemini-theme-toast{position:absolute;left:50%;bottom:-46px;transform:translateX(-50%);background:#202124;color:#e8eaed;padding:8px 16px;border-radius:8px;font-size:13px;opacity:0;transition:opacity .25s;white-space:nowrap;}" +
"#gemini-theme-toast.show{opacity:1;}";
function buildChrome(wc){
  wc.executeJavaScript("(function(){var css="+JSON.stringify(readCss())+";var themes="+JSON.stringify(THEMES)+";var CHROME_CSS="+JSON.stringify(CHROME_CSS)+";"+UI_BODY+"})()")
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
      wc.executeJavaScript("(function(){var err=window.__geminiUIError||null;window.__geminiUIError=null;return JSON.stringify({theme:window.__geminiThemePersist||null,restore:window.__geminiRestoreRequest||0,err:err,w:window.innerWidth,h:window.innerHeight,href:location.href,btn:!!document.getElementById('gemini-theme-btn'),ps:!!(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches)});})()")
        .then(function(res){
          if(!res)return;
          var st;try{st=JSON.parse(res);}catch(_){return;}
          var v=st.w+'x'+st.h+' btn='+st.btn+' dark='+st.ps;
          if(wc.__v!==v){wc.__v=v;log('viewport wc='+wc.id+' '+v+' '+st.href);}
          if(st.err)log('UI boot error: '+st.err);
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
  wc.on('did-start-navigation',function(){wc.__customUILastCSS=null;});
  const apply=function(){try{
    const u=wc.getURL?wc.getURL():'';
    if(u.indexOf('https://gemini.google.com/')!==0)return;
    scheduleClamp(wc);
    const css=readCss();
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

function cmdStatus() {
  const info = findAppDir();
  const p = paths(info);
  console.log('版本目录   : ' + info.appName);
  console.log('exe 备份   : ' + (fs.existsSync(p.exeOrig) ? '有' : '无'));
  const f = fuseState(p.exe);
  console.log('asar fuse  : ' + (f === null ? '?' : (f === '0' ? 'OFF (已补丁)' : 'ON (原版)')));
  console.log('app.asar   : ' + fs.statSync(p.asar).size + ' bytes' + (fs.existsSync(p.asarOrig) ? ' | 备份 ' + fs.statSync(p.asarOrig).size + ' bytes' : ' | 无备份'));
  console.log('hook 注入  : ' + (fs.readFileSync(p.asar).includes(Buffer.from(HOOK_START)) ? '是' : '否'));
  console.log('当前主题   : ' + (currentTheme(p.css) || '无'));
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
    console.log('1) 安装/更新补丁   2) 切换主题   3) 状态   4) 恢复原版   5) 列出主题   0) 退出');
    const c = (await ask('> ')).trim();
    if (c === '0' || c === 'q' || c === '') break;
    try {
      if (c === '1') cmdInstall();
      else if (c === '2') { cmdList(); const n = (await ask('主题名: ')).trim(); if (THEMES[n]) cmdTheme(n); else console.log('未知主题'); }
      else if (c === '3') cmdStatus();
      else if (c === '4') cmdRestore();
      else if (c === '5') cmdList();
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
  else menu();
} catch (e) {
  console.error('错误: ' + e.message);
  process.exit(1);
}
