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
gemini-custom.cmd status       # Show patch / fuse / theme status
gemini-custom.cmd list         # List built-in themes
gemini-custom.cmd theme ocean  # Switch background theme (deepspace/amoled/ocean/forest/aurora/paper), applies instantly to open windows
gemini-custom.cmd restore      # One-click restore to stock (asar + exe fully reverted, fuse re-enabled)
gemini-custom.cmd              # No arguments: interactive menu
```

You can also copy the entire `gemini-customizer` folder to any machine and run it
directly — the tool locates `%LOCALAPPDATA%\Google\Gemini\app-<version>` automatically
and is not bound to any machine-specific path.

## In-client UI

After installing, launch Gemini and a **🎨 button** appears in the bottom-right corner:

- Click it to open the theme panel; click a swatch to switch the background instantly (no restart)
- The choice is persisted to `custom-ui.css` and survives restarts
- **One-click restore to stock** at the bottom of the panel: live-reverts asar + exe;
  restart returns you to the official client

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
4. The hook polls `window.__geminiThemePersist` / `__geminiRestoreRequest` every 1.5s to
   persist theme choices and run in-app restore; it also watches `custom-ui.css` for
   changes, so a CLI `theme` switch applies instantly to already-open windows, no restart.
5. First `install` automatically backs up `app.asar.orig` / `Gemini.exe.orig`
   (reuses an existing `.bak` if present).

## Notes

- **After a Gemini auto-update** (installed into a new `app-<new-version>` directory)
  the patch is fully invalidated: just run `install` again (it auto-detects the new
  version directory and re-backs-up).
- `install` / `restore` taskkill Gemini first.
- Runtime log: `%LOCALAPPDATA%\Google\Gemini\custom-ui.log`.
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
