# Gemini Customizer

Gemini 桌面客户端 (Electron) 自定义 UI / 背景主题工具。
单文件、零 npm 依赖、跨电脑复用。

## 要求

- Windows + 已安装 Gemini 桌面客户端
- Node.js >= 18

## 用法

```
gemini-custom.cmd install      # 打补丁: 关 asar 完整性 fuse + 注入 hook + 写主题
gemini-custom.cmd status       # 查看补丁 / fuse / 主题状态
gemini-custom.cmd list         # 列出内置主题
gemini-custom.cmd theme ocean  # 切换背景主题 (deepspace/amoled/ocean/forest/aurora/paper)，已打开窗口即时生效
gemini-custom.cmd restore      # 一键恢复原版 (asar + exe 全部还原, fuse 恢复开启)
gemini-custom.cmd              # 无参数进入交互菜单
```

也可以把整个 `gemini-customizer` 文件夹拷到任何电脑直接运行 —— 工具自动定位
`%LOCALAPPDATA%\Google\Gemini\app-<版本>`，不绑定本机路径。

## 客户端内 UI

安装后启动 Gemini，窗口右下角出现 **🎨 按钮**：

- 点击弹出主题面板，点色卡即时切换背景（无需重启）
- 选择自动持久化到 `custom-ui.css`，重启后保持
- 面板底部 **一键恢复原版**：活体还原 asar + exe，重启即回到官方原版

## 内置主题

| 名称 | 说明 |
|---|---|
| deepspace | 深空暗夜（默认） |
| amoled | AMOLED 纯黑 |
| ocean | 深海之蓝 |
| forest | 森林苔绿 |
| aurora | 极光紫霞 |
| paper | 暖白纸张 |

## 原理

1. `Gemini.exe` 内翻转 Electron fuse `EnableEmbeddedAsarIntegrityValidation`（1 字节），
   允许加载被修改的 `app.asar`。
2. 从原版 `app.asar.orig` 纯净基准重建 asar：`src/main.js` 头部注入 hook，经
   `app.on('web-contents-created')` 覆盖主窗口（`BaseWindow`+`WebContentsView`）、mini 窗口等
   所有 webContents，通过 `executeJavaScript` 构建按钮/弹框并轮询同步状态。
3. 自适应明暗：hook 按主题同步 `nativeTheme`（深色主题 dark / paper light）；渲染端检测页面
   实际明暗，与主题不一致时自动使用预反色变体（`invert + hue-rotate(180deg)` 全局滤镜，
   主题色经色相矩阵预补偿；图片/视频/画布/面板二次反转还原）。因此无论客户端本身是浅色还是
   深色模式，各主题的特征色都能正确显示。
4. hook 每 1.5s 轮询页面 `window.__geminiThemePersist` / `__geminiRestoreRequest`，
   持久化主题选择、执行应用内恢复；同时监听 `custom-ui.css` 变化，CLI `theme` 切换后
   已打开的窗口即时生效，无需重启。
5. 首次 install 自动备份 `app.asar.orig` / `Gemini.exe.orig`（已有 `.bak` 则沿用）。

## 注意

- **Gemini 自动更新后**（安装到新的 `app-<新版本>` 目录）补丁全部失效：
  重新跑一次 `install` 即可（会自动识别新版本目录并重新备份）。
- `install` / `restore` 会先 taskkill Gemini。
- 运行日志: `%LOCALAPPDATA%\Google\Gemini\custom-ui.log`。
- 应用内「一键恢复原版」会把正在运行的 `Gemini.exe` 重命名为 `Gemini.exe.restored-<时间戳>`
  再复制回原版（可手动删除该文件释放空间）。
