# Focused shipping path tests

Recorded 2026-11-28T09:37:07.607Z. UI `a3f1d1c33cd49d5e`; source checkpoint `391f33bbe88142b17000ef072f8e141ef34ca8b4`.

Result: 165/165 focused assertions passed, 0 failed. Completed: true.

The current shipping sources were checked independently of the generated public preview. Exactly 37 firmware mappings resolve beneath `/MOHANDSCO/`; 17 HTML documents contain 53 owned references that resolve in that prefix. Ten manifests retain their original byte prefixes and resolve all 90 appended owned resource references. Protected V8 assets, primary styles and landing behavior remain checkpoint-identical.

Installed Microsoft Edge 158.0.4370.45 ran a localhost fixture from shipping bytes. The PS4 11.00 primary action reached `/MOHANDSCO/g2all/index.html`, the identity home link returned to `/MOHANDSCO/`, branding and both Cairo weights loaded, mobile launch stayed unavailable, and reopening retained no saved success. The in-memory fixture stripped only original script blocks, inline event handlers and AppCache attributes; no sanitizer was written into shipping files. All 17 source documents loaded their owned references in this fixture.

Evidence image: `shipping-path-source-evidence.png` (inert local source fixture only).

## Scope limits

- This is local installed Microsoft Edge with PS4 user-agent simulation; it is not physical PS4, cloud-browser, GoldHEN activation, or full-engine certification.
- The localhost fixture removes original source scripts, inline handlers and AppCache attributes only in memory; it never writes its sanitizer into shipping HTML.
- Shipping owned scripts, CSS, images and fonts are served from current source bytes. Original source controls and messages are retained visually, but original actions do not run in this fixture.
- Upstream executable resources, binaries, original manifests, workers and network APIs are denied. Manifest bytes are inspected statically only.
- Only new /MOHANDSCO/ path changes and their narrow preservation guards are tested. Prior 447/254/200 suites are not rerun or newly certified.
- No public URL is tested or deployed, and no hosting setting is changed. A generated public UI preview remains a separate quarantined artifact, not a final engine release.

Run: `node tests/mohandsco/shipping-path-qa.cjs`. Detailed assertions, routes, hashes, fixture transforms and request records are in `SHIPPING_PATH_TESTS.json`.
