# Cloudflare UI-only preview scope

Frozen UI: `166bf20653424ed4`. Source commit observed at build: `d3642b4a10c5c02613338e13adcb4189154109ea`.

Output: `release/mohandsco/ui-preview`. Build with `python tools/build-ui-preview.py`.

This is a non-operational visual preview. The normal-flow notice on every page says **معاينة الواجهة فقط — تشغيل PS4 غير متاح هنا**. The landing button is labelled **معاينة الواجهة**. Its unchanged owned navigation modules can open only the included quarantined routes. No Git push or deployment is performed by the builder.

## Included

- One landing page, the original menu as a disabled static view, and 15 materialized original HTML views: **17 source-derived pages**.
- The three owned UI modules only: device.js, landing.js and identity.js, copied byte-identically.
- The six protected original V8 images/fonts, each SHA-256 matched, plus the Cairo OFL notice.
- Existing presentation CSS; only the preview clone of legacy root style.css substitutes its old img.jpg reference with the protected atmosphere asset.
- A small preview-only stylesheet, restrictive preview `_headers`, and an explicit `404.html` to prevent SPA fallback from disguising absent engine resources.
- `preview-manifest.json` and `SHA256SUMS` with scope, input/output hashes, transformations and actual static inspection results.

## Quarantined and disabled

Original inline/external scripts, inline event handlers, AppCache manifest attributes, automatic refresh, embedded frames/objects, automatic media and unsafe URL schemes are removed from generated copies only. Every original source button/input/select/textarea is natively disabled and marked aria-disabled. Source operation links lose href; developer credit links remain. Nonprotected automatic source images such as hidden donation QR codes are suppressed. Original visible source/status text and developer credits remain; they do not mean that the engine ran.

No original engine JS, workers, binaries, BIN/ELF, payloads, manifests, functions, service workers, archives or console-operation backend is copied. The output uses a strict file allowlist, not a recursive copy of the repository. Direct requests for absent resources receive the static site's real 404. Preview CSP permits only local allowlisted script files that are physically present, disallows inline script handlers, and blocks connect/worker/frame/object/media execution. Browser-side CSP is a defence in depth; file exclusion and the 404 are the server-side boundary. Source shipping headers are not changed.

## Actual static verification

**177/177 checks passed, completed=true.** These include all 17 page inspections, owned script allowlists, disabled source controls, resource closure, visible notices, preserved attribution/status tokens, absence of binaries/engine JS, all six protected asset hashes, unchanged owned-module hashes and unchanged shipping inputs. Payload files: **34**; artifact files including manifest/checksums: **36**.

Source files remain untouched. Source input hashes are in the manifest and are checked again before output publication. Rebuilds preserve the prior builder-owned preview directory as `ui-preview.previous-<manifest hash>`; unknown output directories are never deleted or overwritten.

## Not claimed

This build is not a new Edge browser run, cloud test, HTTPS staging validation, engine test, compatibility certification or physical PS4 result. The prior 447 source-interface assertions are separate evidence and are not rerun or relabelled by this builder. A focused preview browser/security check must follow on the actual preview URL. No GoldHEN activation is available in this artifact. No fresh licensing permission is inferred from public availability.
