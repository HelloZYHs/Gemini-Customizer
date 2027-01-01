# Gemini Customizer

Gemini 桌面客户端 (Electron) 自定义 UI / 背景主题工具。
单文件、零 npm 依赖、跨电脑复用。

English version: [README.en.md](README.en.md)

> **免责声明：本项目仅供个人学习与技术研究使用，请勿用于任何商业或违法用途。**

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

## 免责声明

- **仅供个人学习与技术研究使用**，不得用于任何商业盈利场景或违法用途。
- 本工具通过修改 Gemini 官方客户端（翻转 Electron fuse、重建 `app.asar`、注入 hook）
  实现自定义 UI，属于对官方软件的逆向与篡改，可能违反 Google 服务条款；
  由此产生的一切后果（账号异常、客户端损坏、数据丢失等）由使用者自行承担。
- 与 Google 无任何关联，非官方出品；"Gemini" 商标归 Google 所有。
- 工具提供 `app.asar.orig` / `Gemini.exe.orig` 备份与一键恢复，但**不保证**任何情况下
  都能完整还原；重要数据请自行备份。
- Gemini 自动更新后补丁失效属正常现象，重跑 `install` 即可；作者不对更新兼容性做承诺。
- 使用者使用本工具即视为已阅读并接受本免责声明。

## 许可协议

本项目采用 **PolyForm Noncommercial License 1.0.0** —— 全文见 [LICENSE](LICENSE)
（<https://polyformproject.org/licenses/noncommercial/1.0.0>）。

- 一切**非商业**用途均许可：个人学习、技术研究、hobby 定制、免费再分发；
- **禁止商用**：以商业优势或金钱报酬为主要目的、或以商业方式与软件交互的使用，
  包括出售/出租/授权（含捆绑）、付费或广告托管服务、收费的安装/部署/支持/维护、
  营利组织营收业务内部使用等；
- 修改与衍生作品：可以修改并基于本软件创建新作品，但必须以相同条款分发；
- 再分发：必须附带本许可条款（或上述 URL）及原有版权声明；
- 仅授予版权许可（含有限的专利许可与专利防御条款）；无担保，按「原样」提供。
