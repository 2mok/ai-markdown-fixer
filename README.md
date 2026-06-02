# AI Markdown Fixer

AI Markdown Fixer is a Manifest V3 Chrome extension that repairs common markdown
and math rendering problems in AI chat responses. It also adds an answer outline,
scroll tracking, font controls, and manual re-apply tools for pages whose DOM
changes after the extension has already loaded.

The extension has built-in support for ChatGPT, Gemini, and Google AI Studio.
Any other HTTP/HTTPS page can be registered from the popup and given a manually
selected question/answer frame.

## Features

- Repairs unresolved markdown bold markers such as `**bold text**`.
- Handles bold markers split across multiple inline DOM nodes.
- Converts mistaken single-tilde strikethrough output back to range-like text.
- Renders unresolved inline LaTeX expressions such as `$P_{sat}$`.
- Uses bundled KaTeX when enabled, with a lightweight fallback renderer.
- Builds a collapsible outline from response headings.
- Detects markdown-style raw headings when rendered headings are not available.
- Detects simple section titles written as leading bold text.
- Tracks the current scroll position and highlights the active outline item.
- Scrolls to a heading when an outline item is clicked.
- Groups assistant responses and lets the user choose which answer/body section
  should drive the outline.
- Places the outline on the left side of registered non-ChatGPT pages and shifts
  the selected content area by the outline width.
- Resizes the outline panel by dragging its edge.
- Provides separate outline font-size controls.
- Provides outline depth controls.
- Provides text font, math font, and text size controls.
- Limits font changes to question/answer/outline content instead of applying
  them to the full site UI.
- Lets users register additional domains from the popup.
- Lets users select a question/answer frame for custom pages.
- Includes a manual "generate outline and apply" action so the extension can be
  re-run without refreshing the tab.
- Changes the toolbar icon when the global extension toggle is off.

## Supported Sites

Built-in targets:

- `chat.openai.com`
- `chatgpt.com`
- `*.chatgpt.com`
- `gemini.google.com`
- `aistudio.google.com`

Optional targets:

- Any HTTP/HTTPS hostname that the user registers through the popup.

## Popup Controls

The popup contains the main runtime controls:

- Global auto-fix toggle.
- KaTeX enable/disable toggle.
- Outline show/hide toggle.
- Current page registration button.
- Manual generate outline/apply button.
- Question/answer frame selection button.
- Text font input.
- Math font input.
- Text font-size input.

The manual apply button is useful when an AI page updates its internal DOM
without a full reload. It forces the content script to:

1. Re-read the current popup settings.
2. Re-apply font targeting.
3. Re-run markdown repair.
4. Re-render math nodes.
5. Rebuild the outline.
6. Schedule a few short follow-up passes for late-rendered content.

## Installation

This extension is intended to be loaded as an unpacked extension during local
development.

1. Clone or download this repository.
2. Open `chrome://extensions`.
3. Enable Developer mode.
4. Click Load unpacked.
5. Select the repository folder.
6. Pin AI Markdown Fixer from the extensions menu if desired.

After changing files, reload the extension from `chrome://extensions` and then
reload any open target tabs.

## Custom Page Setup

For sites that are not built in:

1. Open the target HTTP/HTTPS page.
2. Open the extension popup.
3. Click the current-page registration button.
4. Click the question/answer frame selection button.
5. Click the main content area that contains the text to be fixed and outlined.
6. Use the manual apply button if the outline or fonts do not appear immediately.

The extension stores registered hostnames and selected frame selectors in
`chrome.storage.local`.

## How It Works

The content script observes the page with `MutationObserver` and watches for
added nodes, text changes, and common streaming/status attributes. For each
candidate response container it:

- Registers the container as a font target.
- Repairs single-tilde strikethrough mistakes when they look like ranges.
- Converts unresolved inline math into KaTeX or fallback math spans.
- Repairs unresolved bold markers.
- Rebuilds outline metadata from headings and heading-like content.

The extension avoids code blocks, inputs, editable fields, existing KaTeX,
MathJax, native MathML, and its own outline UI.

## Storage Keys

The extension uses `chrome.storage.local` for user preferences:

- `mdfxEnabled`: global on/off state.
- `mdfxKatexEnabled`: whether KaTeX should be used for math rendering.
- `mdfxOutlineEnabled`: whether the outline panel should be shown.
- `mdfxTextFont`: custom text font stack.
- `mdfxMathFont`: custom math font stack.
- `mdfxFontSize`: custom response text size in pixels.
- `mdfxOutlineWidth`: outline panel width.
- `mdfxOutlineFontSize`: outline panel font size.
- `mdfxAllowedHosts`: custom hostnames enabled by the user.
- `mdfxHostSelectors`: custom content selectors keyed by hostname.

## Permissions

`manifest.json` requests:

- `storage`: saves user preferences, registered hosts, and selected frame
  selectors.
- `activeTab`: lets the popup message the current tab for manual actions such
  as frame selection and forced re-apply.

The content script is declared for `<all_urls>` so that the user can enable the
extension on arbitrary HTTP/HTTPS pages. Runtime logic only activates on built-in
AI hosts or user-registered hosts.

## Project Structure

```text
.
├── background.js              # Toolbar icon state handling
├── content.js                 # Page detection, markdown repair, outline UI
├── manifest.json              # Manifest V3 extension definition
├── popup.html                 # Popup markup
├── popup.css                  # Popup styling
├── popup.js                   # Popup storage and tab messaging
├── README.md                  # Project documentation
├── icons/                     # Enabled/off toolbar icons
├── scripts/generate_icons.py  # Icon generation script
└── vendor/katex/              # Bundled KaTeX runtime and fonts
```

## Development

There is no build step. Edit the source files directly, then reload the unpacked
extension in Chrome.

Recommended checks:

```bash
node --check content.js
node --check popup.js
node --check background.js
node -e "JSON.parse(require('fs').readFileSync('manifest.json', 'utf8'))"
```

Regenerate icons:

```bash
python scripts/generate_icons.py
```

## Bundled Third-Party Code

KaTeX is bundled in `vendor/katex` so the extension can render math without
loading remote scripts at runtime. If you update KaTeX, replace the bundled CSS,
JavaScript, and font files together.

## Privacy Notes

AI Markdown Fixer does not define a remote API endpoint and does not transmit
page content to a server. Processing happens locally in the content script.
Chrome still grants the content script access to matched pages according to the
extension manifest and the browser's extension permission model.

## Known Limitations

- AI sites change their internal DOM frequently, so selector fallbacks may need
  maintenance.
- The fallback math renderer supports common inline expressions but is not a
  full LaTeX engine.
- Outline generation depends on headings or heading-like text in the rendered
  answer.
- Custom page support works best after selecting a stable content frame.

## Release Notes

Current manifest version: `1.5.10`.

Recent additions include custom page support, manual frame selection, left-side
outline placement for custom pages, separate outline font sizing, KaTeX and
outline toggles, forced manual re-apply, and more robust ChatGPT DOM fallbacks.
