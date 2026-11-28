# GitHub Pages isolated preview build scope

Input: `release/mohandsco/ui-preview`, frozen UI `166bf20653424ed4`. Input manifest SHA-256: `aaca97761eb50fa8059a8cf7af5deae28e5b24f4c88a29598d604bfe0fc4d4ca`. Source commit observed: `391f33bbe88142b17000ef072f8e141ef34ca8b4`.

Output: `release/mohandsco/github-pages-preview`. Project base: **/MOHANDSCO/**. Build command: `python tools/build-github-pages-preview.py`. If and only if the existing isolated preview folder is absent, the adapter invokes its existing builder without editing that builder. The current build reused the existing artifact: **True**.

## Narrow changes

The adapter copies the 17 quarantined HTML views and custom 404, owned presentation CSS/JavaScript, six protected images/fonts and Cairo OFL notice. It adds `.nojekyll`. It never reads or copies original engine JS or payloads from the repository. Relative URLs are already correct below a project prefix and remain unchanged. Only root-absolute HTML href/src values, CSS url values, four exact owned firmware-route literals, and the owned identity home/image literals receive `/MOHANDSCO/`. No detection, UI-state, animation or engine logic is changed.

For every adapted HTML/CSS/JS file, removing the project prefix and the exact newly inserted CSP block restores the original isolated-preview bytes. That is actually checked and logged, not inferred. The six protected assets remain byte-identical. The 37 exact firmware values retain their spelling/order and source-route meaning; this checks URL rebasing only and does not newly certify firmware or GoldHEN support. Home and native firmware routes stay inside the project base.

## GitHub Pages policy limits

Cloudflare `_headers` is deliberately absent. An early CSP meta is inserted into all 18 HTML files with only meta-supported directives; `frame-ancestors` is omitted. The output does **not** claim Cloudflare's no-store, nosniff, X-Frame-Options or other response headers on GitHub Pages. Actual MIME/cache headers must be observed on the URL returned by the Pages API. No published URL or HTTP success is claimed by this build.

Source controls remain intentionally disabled and the visible **معاينة الواجهة فقط — تشغيل PS4 غير متاح هنا** notice remains. No automatic source scripts, handlers, HTML AppCache manifest, iframe, worker, original manifest, BIN/ELF or operation backend enters the output. Custom 404 paths use rebased CSS/home URLs so they do not escape to the account root.

## Two inert diagnostic exceptions

`diagnostics/host-probe.manifest` and `diagnostics/host-probe.appcache` contain only the same fixed authored text starting `MIME observation only; no source workflow`. Their SHA-256 is `aeae8487d9cd32b6b147202d24a21abe452461966177d21a38bf1c2c9971238b`. They are allowlisted by exact path **and** bytes/hash. Neither starts with CACHE MANIFEST grammar, neither contains URLs, and neither is linked to HTML, a manifest attribute or ApplicationCache. They are for text GET MIME/cache-header observation only, not an offline/cache test.

## Actual new static evidence

**200/200 checks passed, completed=true.** Artifact files including manifest/checksums: **38**. `BUILD_STATIC_RESULTS.json` contains the complete receipt. `PATH_TRANSFORMS.json` contains the reversible URL map and 37 route mappings. The artifact also has `github-pages-manifest.json` and `SHA256SUMS`. All input preview files were re-hashed and remain unchanged.

The previous 447 source-interface and 254 Cloudflare-preview assertions were not rerun. No browser or URL smoke test is claimed here; a focused GitHub Pages URL smoke follows after the root agent publishes the isolated artifact. No Git push, Pages API mutation, CNAME, Actions setup or deployment is performed by this adapter.
