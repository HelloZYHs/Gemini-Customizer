# Gemini Customizer

Custom UI / background theme tool for the Gemini desktop client (Electron).
Single file, zero npm dependencies, reusable across machines.

[中文说明](README.md)

> **Disclaimer: This project is for personal study and technical research only.
> Do not use it for any commercial or illegal purposes.**

## Requirements

- Windows + Gemini desktop client installed
- Node.js >= 18

## Usage

```
gemini-custom.cmd install      # Patch: flip asar integrity fuse + inject hook + write theme
gemini-custom.cmd status       # Show patch / fuse / theme / font / background status
gemini-custom.cmd list         # List built-in themes
gemini-custom.cmd theme ocean  # Switch background theme (deepspace/amoled/ocean/forest/aurora/paper), applies instantly to open windows
gemini-custom.cmd restore      # One-click restore to stock (asar + exe fully reverted, fuse re-enabled)
gemini-custom.cmd              # No arguments: interactive menu

# Font configuration
gemini-custom.cmd font                           # Show current font settings
gemini-custom.cmd font family "Microsoft YaHei"  # Set font family (default = follow client)
gemini-custom.cmd font size 110                  # Font zoom 80-130 (%)
gemini-custom.cmd font line 1.6                  # Line height 1.0-2.2
gemini-custom.cmd font reset                     # Reset font settings

# Custom background image (independent of themes)
gemini-custom.cmd bg <image-path>                # Set background image; flags: --opacity 0-100 --blur 0-20 --fit cover|contain
gemini-custom.cmd bg opacity 60                  # Background image opacity 0-100%
gemini-custom.cmd bg blur 6                      # Background blur 0-20px
gemini-custom.cmd bg fit cover                   # Fit mode: cover / contain
gemini-custom.cmd bg off                         # Clear background image
gemini-custom.cmd bg                             # Show current background settings

# Renderer command backdoor (diagnostics / automation)
gemini-custom.cmd cmd "<JS expression>"           # Writes custom-ui-cmd.json; the client evaluates it once in the renderer within 1.5s (result logged as cmd exec)
```

The no-argument interactive menu adds `6) Font settings` and `7) Background image settings`.

You can also copy the entire `gemini-customizer` folder to any machine and run it
directly — the tool locates `%LOCALAPPDATA%\Google\Gemini\app-<version>` automatically
and is not bound to any machine-specific path.

## In-client UI

After installing, launch Gemini and a **🎨 button** appears in the bottom-right corner:

- Click it to open the settings panel, split into **Theme / Font / Background image** sections (scrollable)
- Theme: click a swatch to switch the background instantly (no restart)
- Font: font family (free-form installed font name), font zoom, line height — live preview and auto-persisted
- Background image: click "Select image" (or drop an image) to set a custom background, with
  opacity, blur and cover/contain fit; "Clear background" restores the theme background
- All choices are persisted automatically and survive restarts
- **One-click restore to stock** at the bottom of the panel: live-reverts asar + exe;
  restart returns you to the official client

## Custom Font & Background Image

- Font settings are stored in `%LOCALAPPDATA%\Google\Gemini\custom-ui-settings.json`:
  - Font family overrides UI text font (icon fonts are excluded; code blocks stay monospace)
  - Line height applies to text elements
  - Font zoom uses Electron native page zoom (same as browser zoom; stable and layout-safe)
- The background image is independent of themes: when enabled it replaces the current theme
  background (a fixed dark `#0b0d12` base shows through when opacity < 100%), while the theme
  still controls surface styles; turning the background off restores the theme background.
  - The image is copied to `%LOCALAPPDATA%\Google\Gemini\custom-ui-bg.img`, independent of its original path
  - Images picked in the panel are compressed to max 2560px WebP/JPEG; CLI supports jpg/png/webp/gif/bmp (≤25MB)
  - Compatible with light/dark adaptive inversion: the background image keeps its original colors
  - Switching themes keeps the background image

## Built-in Themes

| Name | Description |
|---|---|
| deepspace | Deep-space night (default) |
| amoled | AMOLED pure black |
| ocean | Deep-sea blue |
| forest | Forest moss green |
| aurora | Aurora violet |
| paper | Warm paper white |

## How It Works

1. Flips the Electron fuse `EnableEmbeddedAsarIntegrityValidation` (1 byte) inside
   `Gemini.exe` so the modified `app.asar` can be loaded.
2. Rebuilds the asar from the pristine `app.asar.orig` baseline: injects a hook at the
   top of `src/main.js` that uses `app.on('web-contents-created')` to cover the main
   window (`BaseWindow` + `WebContentsView`), the mini window, etc. — all webContents.
   The button/dialog are built via `executeJavaScript`, with state synced by polling.
3. Adaptive light/dark: the hook syncs `nativeTheme` per theme (dark themes → dark,
   paper → light); the renderer detects the page's actual light/dark mode and, when it
   mismatches the theme, automatically uses a pre-inverted variant (global
   `invert + hue-rotate(180deg)` filter, theme colors pre-compensated through a hue
   matrix; images/videos/canvas/panels double-inverted back). So each theme's signature
   colors render correctly whether the client itself is in light or dark mode.
4. The hook polls `window.__geminiThemePersist` / `__geminiRestoreRequest` / font and
   background settings every 1.5s to persist choices and run in-app restore; it also
   watches `custom-ui.css`, `custom-ui-settings.json` and the background image, so CLI
   `theme` / `font` / `bg` changes apply instantly to already-open windows, no restart.
   Harvesting is race-guarded: settings/theme are written to disk only when they truly
   changed in this webview, and the css file only when its content differs — so secondary
   webviews (mini / top_bar) can't overwrite freshly written config with stale state.
5. The `custom-ui-cmd.json` backdoor: its content is evaluated once as a JS expression in
   the renderer and the file is deleted afterwards (for diagnostics/automation that drives
   real event handlers); the return value or error is logged as `cmd exec wc=<id> OK|ERR ...`.
6. First `install` automatically backs up `app.asar.orig` / `Gemini.exe.orig`
   (reuses an existing `.bak` if present).
7. Hook v8 is generated programmatically from the `custom-ui/` source tree (11 modules) and
   inlined into the single-file deliverable: main-process bridge, config schema, theme
   registry and renderer payload all share one source; `normalizeSettings` and the renderer
   `mergeSettings` share the same schema (SSOT); theme css is generated from token templates,
   with `/* THEME: <name> */` as the on-disk theme SSOT.

## Notes

- **After a Gemini auto-update** (installed into a new `app-<new-version>` directory)
  the patch is fully invalidated: just run `install` again (it auto-detects the new
  version directory and re-backs-up).
- Upgrading from an older version of this tool also requires re-running `install`
  to refresh the injected hook (font / background features rely on the new hook).
- `install` / `restore` taskkill Gemini first.
- Runtime log: `%LOCALAPPDATA%\Google\Gemini\custom-ui.log`.
- The `custom-ui-cmd.json` backdoor file is executed once by the first polling renderer and
  then deleted (only one execution even with multiple webviews); the expression must be a
  single JS expression, e.g. `document.title` or an IIFE.
- The in-app "one-click restore to stock" renames the running `Gemini.exe` to
  `Gemini.exe.restored-<timestamp>` then copies the stock version back
  (you can delete that file manually to free space).

## Disclaimer

- **For personal study and technical research only**; no commercial profit scenarios,
  no illegal uses.
- This tool modifies the official Gemini client (flips the Electron fuse, rebuilds
  `app.asar`, injects a hook) to achieve the custom UI. This is reverse engineering
  and tampering of official software and may violate Google's Terms of Service;
  all consequences (account anomalies, client corruption, data loss, etc.) are borne
  by the user.
- Not affiliated with Google in any way; not an official product. The "Gemini"
  trademark belongs to Google.
- The tool provides `app.asar.orig` / `Gemini.exe.orig` backups and one-click restore,
  but **does not guarantee** a complete revert in every situation; back up important
  data yourself.
- Patch invalidation after a Gemini auto-update is normal behavior — re-run `install`;
  the author makes no promises about update compatibility.
- By using this tool you are deemed to have read and accepted this disclaimer.

## License

Released under the **PolyForm Noncommercial License 1.0.0** — see [LICENSE](LICENSE)
(<https://polyformproject.org/licenses/noncommercial/1.0.0>).

- Any **noncommercial** purpose is permitted: personal study, technical research,
  hobby customization, and free redistribution;
- **Commercial use prohibited**: any use primarily intended for commercial
  advantage or monetary compensation, or interacting with the software in a
  commercial manner — including selling/leasing/licensing (alone or bundled),
  paid or ad-supported hosting/services, charging for installation/deployment/
  support/maintenance, and use within a for-profit organization's
  revenue-generating operations;
- Changes and new works: you may modify and build on the software, but must
  distribute them under the same terms;
- Distribution: you must include a copy of these terms (or the URL above) and
  existing copyright notices;
- Copyright license only (with a limited patent license and patent-defense
  clause); provided "AS IS", without warranty.
