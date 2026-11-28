# MOHANDSCO fork — Design/source integrity report

Verified working-tree UI build: `166bf20653424ed4`. Audit time: 2026-11-28T08:09:01.796519+00:00. Active source: `C:/Users/10/Desktop/ps4jilibreak/mohandsco-fork`, branch `work/mohandsco-v9-design-lock`. Original fork baseline and current uncommitted HEAD: `52edf4c347a407c58880304b9c17d0c4cc6aace0`.

This report concerns the active GitHub-fork project. The older `mohandsco/` checkpoint is historical and is not promoted as this fork's final release. No engine was executed, no binary blob was fetched, no ZIP was created/audited, and no Git push or production deployment was performed by this audit.

## Original visual identity — source verified

Authoritative original V8 ZIP SHA-256: `15338524fd1360d51b8af355cdee3489dc51e12deec0d2ab817f9cdcf4f23a87`. The implementation owner copied the original visual assets into the owned `mohandsco/` path. This audit compared their actual working-tree bytes:

| Owned candidate asset | V8 SHA-256 before | Candidate SHA-256 after | Result |
|---|---|---|---|
| `mohandsco/assets/Cairo-400.woff` | `0bf81cc23bdb20a9f5f0eece622f6c3c4eb26490d4c0a705733e02a240b2d0a6` | `0bf81cc23bdb20a9f5f0eece622f6c3c4eb26490d4c0a705733e02a240b2d0a6` | Identical |
| `mohandsco/assets/Cairo-700.woff` | `bc652d25fd0432efd2b88bb4078653ea58d41228b698ad77eac7fe6ecf4b09c1` | `bc652d25fd0432efd2b88bb4078653ea58d41228b698ad77eac7fe6ecf4b09c1` | Identical |
| `mohandsco/assets/atmosphere.jpg` | `0e5f30d37f433b168fc9f717716673275a7a564d5e2643fc1187ac8933564417` | `0e5f30d37f433b168fc9f717716673275a7a564d5e2643fc1187ac8933564417` | Identical |
| `mohandsco/assets/brand.png` | `e31f38d7e20d5e45d81537bfe1152da56a4199d0397b5e4f3ca2c3a350c1a9a6` | `e31f38d7e20d5e45d81537bfe1152da56a4199d0397b5e4f3ca2c3a350c1a9a6` | Identical |
| `mohandsco/assets/console.png` | `deb94e9ab411a31f9f4ef995dae5a58821dad5bad8089efc6333507940b80068` | `deb94e9ab411a31f9f4ef995dae5a58821dad5bad8089efc6333507940b80068` | Identical |
| `mohandsco/assets/gamer.png` | `c373ca5f79eb5aba664bfcdd7ea9edd6cbb9df44d0bcc0031bf9c86b6c6e5c32` | `c373ca5f79eb5aba664bfcdd7ea9edd6cbb9df44d0bcc0031bf9c86b6c6e5c32` | Identical |

All six images/fonts match exactly, including the original character, Arabic/English logo, PlayStation console/background and local Cairo fonts. No regeneration, recompression, cropping or conversion is present in those six files. Original `mohandsco/assets/OFL.txt` also matches V8 byte for byte: `a4554e1799d42e1405924b61eb0e0722ae1623b1f1f07f995348f96c496362a9`.

- Owned `mohandsco/style.css` is the **complete original V8 stylesheet**, byte-identical SHA-256 `310e08b71d268c18cf5137bd172739dd14348c9cb9e5ff988474dcdc6f404dda`.
- The landing main-stage fragment is exactly equal to V8 after only the logo `src` relocation from `assets/brand.png` to `mohandsco/assets/brand.png`. No other main-fragment change is normalized away. The original V8 fragment hash is `b607249675466c305a6693bcfaf71f0a2bb54c850a00a3ebe5c5a99e118d618b`.
- The original radar, blue/purple lighting, glass effects, decorative motion, character/console layers, services panel and contact footer remain in that preserved markup/stylesheet. Character/console are original raster art moving in CSS, not newly invented 3D models.
- Service/contact destinations remain `https://wa.me/201202306712`, `https://wa.me/201202752735`, `tel:+2035250179`; the original main fragment comparison covers their exact values. No actual call or message was sent.

Full root `index.html` is intentionally different: it is the owned MOHANDSCO landing page with own scripts and additional attribution; no full-document byte equality is claimed. Browser geometry/screenshots are separate QA evidence. Source hashes do not by themselves prove legacy PS4 rendering.

## Upstream styles and engine paths — preserved

The shared upstream root `style.css` remains byte-identical SHA-256 `8165adbe3e2127d83175f65d004b0d64cbd4083a36b1511158ccbb2cacea491d`. It was not replaced by the branded stylesheet. This matters because original engine/cache pages and AppCache manifests reference `../style.css` and `../img.jpg`. MOHANDSCO styling is isolated under its owned path instead.

**274 original engine-extension path/Git-object-ID pairs are unchanged in the Git index** against the immutable baseline. There are **zero materialized engine files** in the sparse checkout; therefore this is Git-index/object preservation evidence, not 274 on-disk SHA-256 comparisons or functional engine verification. The audit never materializes missing engine blobs. Its Git reads explicitly use `protocol.allow=never` so missing objects fail instead of being downloaded.

The complete original tree has 311 tracked blobs. Baseline object metadata is retained in `reports/mohandsco/design/upstream-tree-baseline.json` and `engine-blob-preservation-baseline.json`. This preservation check is independent from licensing, compatibility and exploit reliability.

## Existing HTML, manifests and original menu — verified

- **15 materialized original engine/cache/restore HTML files:** all **31 original script blocks** retain exact attributes/body hashes and ordering after filtering only the newly added own `/mohandsco/` script references. All **352 original inline event handlers** and original `href`/`src` references are unchanged. The complete original `<body>` bytes also match in all 15 pages; original status/credit/body content was not rewritten.
- **10 original AppCache manifests:** every original byte remains an exact prefix. Each append adds nine owned presentation resources, and all nine paths resolve locally. Original cache entries, including their path separators, were not normalized or replaced.
- **`source-menu.html`:** preserves the original root menu's two script blocks, 21 inline handlers, links, images and attribution references; its entire original `<body>` is byte-identical. Only own head presentation references were added. Original-source scripts are not represented as newly authored code.
- Static inspection of `mohandsco/identity.js` shows updates target its own new header/note/badge; no source engine callback, result variable, `#msgs`/`#progress` text or original handler is replaced. Its 20-second note explicitly keeps the result uncertain.
- Static inspection of `mohandsco/theme.css` found no added transparent blocker or rule hiding original controls/status/credits. Original status/control elements receive presentation styling; decorative fixed artwork has `pointer-events:none` and negative z-order. Actual visibility/layout is still covered by the separate browser QA, not inferred solely from CSS.

These are source-preservation results. They do not certify that inherited engine logic is correct, bug-free, secure, properly licensed or physically operational. Inherited source defects were not silently repaired inside engine scripts.

## Reproducible audit

Run from the active checkout:

```powershell
python reports/mohandsco/design/check-source-preservation.py --build 166bf20653424ed4
```

The default command is read-only and prints the check summary. `--write-report` explicitly rewrites only the owned audit JSON. No browser, console, network request, script evaluation or engine download is part of this test. Machine-readable receipt: `reports/mohandsco/design/post-branding-preservation.json`. It contains all 274 index comparisons, 15 HTML checks, 10 manifest checks and six asset digests.

## Licensing / physical / deployment boundaries

No LICENSE/LICENCE/COPYING/NOTICE filename exists in the 311-entry baseline tree, and no general license grant was found in the inspected materialized README/UI. This is an observed limit, not a legal conclusion about every embedded component. Public fork visibility, unchanged blobs and retained credit do not establish redistribution permission. Use `docs/mohandsco/LICENSING.md` and `FORK_REVIEW.md` for component-specific decisions.

The project remains a local development-branch/UI patch candidate in this audit. Git write HTTP403 and any required publication permissions are recorded by the owner separately. No full binary-host ZIP or production deployment is claimed. Physical PS4 acceptance and GoldHEN activation remain unverified; neither loading nor these automated source checks establish them.
