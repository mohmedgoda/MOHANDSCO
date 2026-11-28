"""Build a strictly allowlisted, non-operational MOHANDSCO interface preview.

This tool reads the approved fork. It never edits shipping HTML/JS/CSS/headers,
downloads source code, runs the original engine, pushes Git, or deploys a site.
"""
from __future__ import annotations

import hashlib
import html
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import posixpath
import re
import shutil
import subprocess
import tempfile
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "release" / "mohandsco" / "ui-preview"
SCOPE_REPORT = ROOT / "reports" / "mohandsco" / "deployment" / "PREVIEW_SCOPE.md"
UI_VERSION = "166bf20653424ed4"
KIND = "mohandsco-ui-only-quarantined-preview-v1"
NOTICE = "معاينة الواجهة فقط — تشغيل PS4 غير متاح هنا"
OWN_JS = {
    "/mohandsco/device.js", "/mohandsco/identity.js", "/mohandsco/landing.js"
}
CSS_FILES = {"style.css", "mohandsco/style.css", "mohandsco/landing.css", "mohandsco/theme.css"}
PROTECTED = (
    "mohandsco/assets/atmosphere.jpg", "mohandsco/assets/brand.png",
    "mohandsco/assets/console.png", "mohandsco/assets/gamer.png",
    "mohandsco/assets/Cairo-400.woff", "mohandsco/assets/Cairo-700.woff",
)
CREDIT_HOSTS = {"github.com", "www.github.com", "twitter.com", "www.twitter.com", "x.com", "www.x.com"}
OMIT_ELEMENTS = {"iframe", "frame", "frameset", "object", "embed", "applet", "foreignobject", "audio", "video"}
VOID_ELEMENTS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
BINARY_EXTENSIONS = {".bin", ".elf", ".wasm", ".exe", ".dll", ".so", ".manifest", ".appcache", ".map", ".zip", ".gz", ".pkg", ".dat"}


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def source_bytes(relative: str) -> bytes:
    file = (ROOT / relative).resolve()
    if not file.is_relative_to(ROOT) or not file.is_file():
        raise RuntimeError("Required local source file is unavailable: " + relative)
    return file.read_bytes()


def local_path(value: str, document: str) -> str | None:
    parsed = urlsplit(html.unescape(value).strip())
    if parsed.scheme or parsed.netloc or "\\" in parsed.path:
        return None
    decoded = unquote(parsed.path)
    if decoded.startswith("/"):
        result = posixpath.normpath(decoded)
    else:
        result = posixpath.normpath(posixpath.join("/", posixpath.dirname(document), decoded))
    return result if result.startswith("/") and not result.startswith("/../") else None


def attrs_text(attributes: list[tuple[str, str | None]]) -> str:
    return "".join(" " + key + ("" if value is None else '="' + html.escape(value, quote=True) + '"') for key, value in attributes)


class Quarantine(HTMLParser):
    """Serialize static presentation while retaining only owned external scripts."""

    def __init__(self, document: str, script_hashes: dict[str, str]):
        super().__init__(convert_charrefs=False)
        self.document = document
        self.landing = document == "index.html"
        self.script_hashes = script_hashes
        self.output: list[str] = []
        self.owned_scripts: list[str] = []
        self.skip_script = False
        self.skip_depth = 0
        self.launch_depth = 0
        self.has_notice = False
        self.counts = {"removed_original_scripts": 0, "removed_event_handlers": 0,
                       "removed_manifests": 0, "removed_embeds": 0,
                       "disabled_controls": 0, "disabled_source_links": 0,
                       "suppressed_nonprotected_images": 0}

    def handle_decl(self, decl: str) -> None:
        if not self.skip_depth and not self.skip_script:
            self.output.append("<!" + decl + ">")

    def handle_comment(self, data: str) -> None:
        if not self.skip_depth and not self.skip_script:
            self.output.append("<!--" + data + "-->")

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        raw = self.get_starttag_text()
        values = dict(attrs)
        if self.skip_depth:
            if tag not in VOID_ELEMENTS:
                self.skip_depth += 1
            return
        if tag in OMIT_ELEMENTS:
            self.counts["removed_embeds"] += 1
            if tag not in VOID_ELEMENTS and tag != "frame":
                self.skip_depth = 1
            return
        if tag == "script":
            src = local_path(values.get("src") or "", self.document)
            if values.get("src") and src in OWN_JS:
                if src not in self.owned_scripts:
                    self.owned_scripts.append(src)
            else:
                self.counts["removed_original_scripts"] += 1
            self.skip_script = True
            return
        if self.skip_script:
            return
        if tag == "base":
            return
        if tag == "meta" and (values.get("http-equiv") or "").lower() in {"refresh", "content-security-policy", "content-security-policy-report-only"}:
            return
        if tag == "link":
            rel = (values.get("rel") or "").lower().split()
            target = local_path(values.get("href") or "", self.document)
            if "stylesheet" not in rel or target is None or target.lstrip("/") not in CSS_FILES:
                return
        new_attrs: list[tuple[str, str | None]] = []
        changed = False
        for key, value in attrs:
            if key.startswith("on"):
                self.counts["removed_event_handlers"] += 1
                changed = True
                continue
            if key == "manifest":
                self.counts["removed_manifests"] += 1
                changed = True
                continue
            if key in {"srcdoc", "srcset", "ping", "action", "formaction", "poster", "integrity", "autofocus"}:
                changed = True
                continue
            if key in {"src", "href", "xlink:href"} and value:
                if re.match(r"\s*(?:javascript|vbscript|data):", html.unescape(value), re.I):
                    changed = True
                    continue
                if tag == "img" and key == "src":
                    if local_path(value, self.document) not in {"/" + item for item in PROTECTED}:
                        self.counts["suppressed_nonprotected_images"] += 1
                        changed = True
                        continue
                if tag == "a" and key == "href":
                    parsed = urlsplit(html.unescape(value))
                    safe_credit = parsed.scheme == "https" and parsed.hostname in CREDIT_HOSTS and not Path(parsed.path).suffix.lower() in BINARY_EXTENSIONS
                    safe_landing = self.landing and (local_path(value, self.document) in {"/", "/index.html", "/source-menu.html"} or (parsed.scheme == "https" and parsed.hostname == "wa.me") or parsed.scheme == "tel")
                    if not (safe_credit or safe_landing):
                        self.counts["disabled_source_links"] += 1
                        changed = True
                        continue
            new_attrs.append((key, value))
        if not self.landing and tag in {"button", "input", "select", "textarea"}:
            new_attrs = [(k, v) for k, v in new_attrs if k not in {"disabled", "aria-disabled", "tabindex", "title"}]
            new_attrs += [("disabled", None), ("aria-disabled", "true"), ("tabindex", "-1"), ("title", NOTICE)]
            self.counts["disabled_controls"] += 1
            changed = True
        if tag == "a" and not any(k == "href" for k, _ in new_attrs):
            new_attrs = [(k, v) for k, v in new_attrs if k not in {"aria-disabled", "tabindex", "title"}]
            new_attrs += [("aria-disabled", "true"), ("tabindex", "-1"), ("title", NOTICE)]
            changed = True
        if tag == "body":
            new_attrs += [("data-mohandsco-preview", "ui-only")]
            changed = True
        if tag == "button" and values.get("id") == "launch":
            self.launch_depth = 1
        elif self.launch_depth and tag not in VOID_ELEMENTS:
            self.launch_depth += 1
        self.output.append("<" + tag + attrs_text(new_attrs) + ">" if changed else raw)
        if tag == "body":
            self.output.append('<aside class="mohandsco-preview-banner" role="note" dir="rtl">' + NOTICE + "</aside>")
            self.has_notice = True

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.handle_starttag(tag, attrs)
        if tag not in VOID_ELEMENTS and not self.skip_script and not self.skip_depth:
            self.handle_endtag(tag)

    def handle_endtag(self, tag: str) -> None:
        if self.skip_script:
            if tag == "script":
                self.skip_script = False
            return
        if self.skip_depth:
            self.skip_depth -= 1
            return
        if tag in OMIT_ELEMENTS or tag == "base":
            return
        if tag == "head":
            self.output.append('<meta name="robots" content="noindex,nofollow,noarchive"><link rel="stylesheet" href="/mohandsco/preview-only.css">')
        if tag == "body":
            for src in self.owned_scripts:
                self.output.append('<script src="' + src + '"></script>')
        self.output.append("</" + tag + ">")
        if self.launch_depth:
            self.launch_depth -= 1

    def handle_data(self, data: str) -> None:
        if not self.skip_script and not self.skip_depth:
            self.output.append(data.replace("بدء التعديل", "معاينة الواجهة") if self.landing and self.launch_depth else data)

    def handle_entityref(self, name: str) -> None:
        if not self.skip_script and not self.skip_depth:
            self.output.append("&" + name + ";")

    def handle_charref(self, name: str) -> None:
        if not self.skip_script and not self.skip_depth:
            self.output.append("&#" + name + ";")

    def result(self) -> bytes:
        if not self.has_notice or self.skip_depth or self.skip_script:
            raise RuntimeError("Quarantine could not serialize a complete preview: " + self.document)
        expected = ["/mohandsco/device.js", "/mohandsco/landing.js"] if self.landing else ["/mohandsco/device.js", "/mohandsco/identity.js"]
        if self.owned_scripts != expected:
            raise RuntimeError("Unexpected owned script order in " + self.document + ": " + repr(self.owned_scripts))
        return "".join(self.output).encode("utf-8")


class Inspect(HTMLParser):
    def __init__(self, document: str):
        super().__init__()
        self.document = document
        self.scripts = []
        self.events = []
        self.errors = []
        self.references = []
        self.body_seen = False
        self.notice_count = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        if tag == "body":
            self.body_seen = values.get("data-mohandsco-preview") == "ui-only"
        if "mohandsco-preview-banner" in (values.get("class") or "").split():
            self.notice_count += 1
        self.events.extend(k for k, _ in attrs if k.startswith("on"))
        if "manifest" in values or tag in OMIT_ELEMENTS or tag == "base":
            self.errors.append("Active embed, base or AppCache manifest")
        if tag == "script":
            self.scripts.append(values.get("src"))
            if values.get("src") not in OWN_JS:
                self.errors.append("Non-owned or inline script")
        if self.document != "index.html" and tag in {"button", "input", "select", "textarea"} and "disabled" not in values:
            self.errors.append("Enabled original source control")
        if tag == "meta" and (values.get("http-equiv") or "").lower() == "refresh":
            self.errors.append("Automatic refresh")
        if tag in {"script", "img", "link"}:
            value = values.get("href") if tag == "link" else values.get("src")
            if value:
                target = local_path(value, self.document)
                if target is None:
                    self.errors.append("Nonlocal automatic resource")
                else:
                    self.references.append(target.lstrip("/"))
        for key, value in attrs:
            if key in {"href", "src", "xlink:href"} and value and re.match(r"\s*(?:javascript|vbscript|data):", html.unescape(value), re.I):
                self.errors.append("Active URL scheme")


def write(scope: Path, relative: str, data: bytes) -> None:
    file = (scope / relative).resolve()
    if not file.is_relative_to(scope.resolve()):
        raise RuntimeError("Output escaped the dedicated preview directory")
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_bytes(data)


def build() -> None:
    implementation = json.loads(source_bytes("reports/mohandsco/implementation.json"))
    if implementation.get("ui_version") != UI_VERSION:
        raise RuntimeError("Stop: the preview was requested for frozen UI " + UI_VERSION)
    pages = ["index.html", "source-menu.html"] + implementation["modified_ui_pages"]
    if len(pages) != 17 or len(set(pages)) != 17:
        raise RuntimeError("Expected landing, source-menu and 15 materialized original views")
    requirements = json.loads(source_bytes("reports/mohandsco/design/v8-identity-requirements.json"))
    expected_assets = {item["candidate_target"]: item for item in requirements["protected_assets"]}
    if set(PROTECTED) != set(expected_assets):
        raise RuntimeError("Protected six-asset scope changed")
    inputs = pages + sorted(CSS_FILES) + sorted(s.lstrip("/") for s in OWN_JS) + list(PROTECTED) + ["mohandsco/assets/OFL.txt"]
    original_hashes = {file: digest(source_bytes(file)) for file in inputs}
    for file in PROTECTED:
        expected = expected_assets[file]
        if original_hashes[file] != expected["sha256"] or len(source_bytes(file)) != expected["bytes"]:
            raise RuntimeError("Protected V8 asset does not match: " + file)
    script_hashes = {src: original_hashes[src.lstrip("/")] for src in OWN_JS}
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    if OUTPUT.is_symlink() or OUTPUT.resolve() != ROOT / "release" / "mohandsco" / "ui-preview":
        raise RuntimeError("Refusing an unexpected output directory")
    stage = Path(tempfile.mkdtemp(prefix="ui-preview-build-", dir=OUTPUT.parent)).resolve()
    records = []
    inspections = []
    try:
        for file in inputs:
            data = source_bytes(file)
            transformation = "byte-identical allowlisted owned asset/module"
            if file.endswith(".html"):
                parser = Quarantine(file, script_hashes)
                parser.feed(data.decode("utf-8"))
                parser.close()
                data = parser.result()
                records.append({"path": file, "source_sha256": original_hashes[file], "preview_sha256": digest(data), "changes": parser.counts, "owned_scripts_retained": parser.owned_scripts})
                transformation = "static quarantine; original scripts/handlers/manifest removed; original controls disabled"
            elif file == "style.css":
                data = re.sub(rb"url\(\s*(['\"]?)img\.jpg\1\s*\)", b"url('/mohandsco/assets/atmosphere.jpg')", data)
                transformation = "preview CSS clone: legacy img.jpg replaced with the protected original atmosphere asset"
            write(stage, file, data)
        css = '.mohandsco-preview-banner{position:relative;display:block;box-sizing:border-box;margin:0 auto;padding:6px 12px;max-width:1500px;text-align:center;direction:rtl;font:700 13px/1.6 Cairo,MohandscoCairo,Tahoma,Arial,sans-serif;color:#b8f3ff;background:#07182f;border-bottom:1px solid #24c5f0}.btn:disabled,button[aria-disabled="true"],input[aria-disabled="true"],select[aria-disabled="true"],textarea[aria-disabled="true"],a[aria-disabled="true"]{cursor:not-allowed!important;filter:saturate(.55);opacity:.75}a[aria-disabled="true"]{pointer-events:none}.mohandsco-preview-banner+main.stage{position:relative}'
        write(stage, "mohandsco/preview-only.css", css.encode())
        csp = "default-src 'none'; script-src 'self'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'none'; worker-src 'none'; child-src 'none'; frame-src 'none'; object-src 'none'; media-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
        headers = "/*\n  Content-Security-Policy: " + csp + "\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Referrer-Policy: no-referrer\n  Cross-Origin-Resource-Policy: same-origin\n  Cache-Control: no-store, max-age=0\n  X-MOHANDSCO-Preview: ui-only; engine-disabled\n"
        write(stage, "_headers", headers.encode())
        not_found = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>معاينة الواجهة فقط</title><link rel="stylesheet" href="/mohandsco/theme.css"><link rel="stylesheet" href="/mohandsco/preview-only.css"></head><body data-mohandsco-preview="ui-only"><aside class="mohandsco-preview-banner" role="note">' + NOTICE + '</aside><main><h1>هذا المورد غير متاح في معاينة الواجهة</h1><p>ملفات تشغيل PS4 والمحرك وBIN وELF غير موجودة في حزمة المعاينة.</p><a href="/">العودة للرئيسية</a></main></body></html>'
        write(stage, "404.html", not_found.encode())
        checks = []
        def check(name: str, passed: bool, detail=None) -> None:
            checks.append({"name": name, "pass": bool(passed), **({} if detail is None else {"detail": detail})})
            if not passed:
                raise RuntimeError("Preview static verification failed: " + name)
        for file in pages:
            raw = (stage / file).read_text(encoding="utf-8")
            inspector = Inspect(file)
            inspector.feed(raw)
            expected_scripts = ["/mohandsco/device.js", "/mohandsco/landing.js"] if file == "index.html" else ["/mohandsco/device.js", "/mohandsco/identity.js"]
            check(file + " has exactly the owned scripts for its role", inspector.scripts == expected_scripts)
            check(file + " has no original handlers, embeds, manifest, refresh or active URLs", not inspector.events and not inspector.errors, inspector.errors)
            check(file + " has one normal-flow visible notice and explicit preview body", inspector.body_seen and inspector.notice_count == 1 and NOTICE in raw)
            check(file + " automatic resource references exist in preview", all((stage / ref).is_file() for ref in inspector.references), inspector.references)
            original = source_bytes(file).decode("utf-8")
            for marker in ["Special Thanks", "Designed by", "GamerHack", "SiSTR0", "GoldHEN"]:
                check(file + " preserves attribution/status token " + marker, marker not in original or marker in raw)
            inspections.append({"path": file, "scripts": inspector.scripts, "automatic_resources": inspector.references, "disabled_controls": next(r for r in records if r["path"] == file)["changes"]["disabled_controls"]})
        for file in PROTECTED:
            check("Protected asset byte identity " + file, digest((stage / file).read_bytes()) == expected_assets[file]["sha256"])
        for file in sorted(OWN_JS):
            check("Owned JS byte identity " + file, digest((stage / file.lstrip("/")).read_bytes()) == script_hashes[file])
        for file in sorted(CSS_FILES | {"mohandsco/preview-only.css"}):
            text = (stage / file).read_text(encoding="utf-8")
            check(file + " contains no remote import or executable CSS", not re.search(r"@import|javascript\s*:|expression\s*\(|-moz-binding|behavior\s*:", text, re.I))
            references = re.findall(r"url\(\s*['\"]?([^'\")]+)", text, flags=re.I)
            check(file + " CSS URLs are local and included", all((local_path(ref, file) or "").lstrip("/") in {p.relative_to(stage).as_posix() for p in stage.rglob("*") if p.is_file()} for ref in references), references)
        all_files = sorted(p.relative_to(stage).as_posix() for p in stage.rglob("*") if p.is_file())
        allowed = set(inputs) | {"mohandsco/preview-only.css", "_headers", "404.html"}
        check("Exact output allowlist contains only approved preview files", set(all_files) == allowed)
        check("No binaries, payloads, manifests, workers, functions or original engine JS included", all(Path(file).suffix.lower() not in BINARY_EXTENSIONS and (not file.endswith(".js") or "/" + file in OWN_JS) and not file.startswith("functions/") and file != "_worker.js" for file in all_files))
        check("Primary action is labelled as a preview, not an operation", "معاينة الواجهة<small" in (stage / "index.html").read_text(encoding="utf-8"))
        check("Preview HTTP policy blocks connect/worker/frame/embedded execution", all(part in headers for part in ["connect-src 'none'", "worker-src 'none'", "frame-src 'none'", "object-src 'none'", "script-src-attr 'none'", "nosniff", "no-store"]))
        check("All original shipping inputs remain unchanged", all(digest(source_bytes(file)) == original_hashes[file] for file in inputs))
        payload = [{"path": file, "bytes": (stage / file).stat().st_size, "sha256": digest((stage / file).read_bytes())} for file in all_files]
        try:
            commit = subprocess.check_output(["git", "-C", str(ROOT), "rev-parse", "HEAD"], text=True, stderr=subprocess.DEVNULL).strip()
        except (OSError, subprocess.CalledProcessError):
            commit = None
        manifest = {"artifact_kind": KIND, "ui_version": UI_VERSION, "source_commit_at_build": commit,
                    "scope": "UI-only static preview. No original engine execution or console modification is available.",
                    "visible_notice": NOTICE, "source_html_views": pages,
                    "original_engine_js_included": False, "binaries_or_payloads_included": False,
                    "owned_js": sorted(OWN_JS), "protected_assets": list(PROTECTED),
                    "source_input_sha256": original_hashes, "quarantine": records,
                    "html_inspections": inspections, "files": payload,
                    "integrity_note": "File entries cover payload and _headers/404. SHA256SUMS additionally covers this manifest; SHA256SUMS intentionally cannot hash itself.",
                    "static_checks": checks, "static_result": {"completed": True, "passed": len(checks), "total": len(checks), "failed": 0},
                    "verification_limits": ["Static preview packaging only; not a new browser, staging, engine or physical PS4 test.",
                                            "Original source buttons/inputs/selects are natively disabled and source operation links lack href.",
                                            "Original visible status strings and developer credits are preserved as static presentation, not evidence of operation.",
                                            "The primary landing action navigates only to an included quarantined own-origin view selected by the unchanged owned device/landing modules.",
                                            "Network/worker/frame activity is blocked by preview-only CSP; absent engine/binary files resolve to the explicit 404 rather than a SPA fallback.",
                                            "UI assets are byte-matched against the six protected V8 references. This build does not make a new licensing conclusion."]}
        write(stage, "preview-manifest.json", (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode())
        sums = "".join(digest(p.read_bytes()) + "  " + p.relative_to(stage).as_posix() + "\n" for p in sorted(stage.rglob("*")) if p.is_file())
        write(stage, "SHA256SUMS", sums.encode())
        # Rebuilding may replace only a directory positively identified as our prior artifact.
        if OUTPUT.exists():
            previous = OUTPUT / "preview-manifest.json"
            if not previous.is_file() or json.loads(previous.read_text(encoding="utf-8")).get("artifact_kind") != KIND:
                raise RuntimeError("Refusing to replace an output directory not owned by this builder")
            backup = OUTPUT.with_name("ui-preview.previous-" + digest(previous.read_bytes())[:12])
            if backup.exists():
                raise RuntimeError("Prior preview backup exists; preserve it and select a fresh output outside this build")
            os.replace(OUTPUT, backup)
        os.replace(stage, OUTPUT)
        SCOPE_REPORT.parent.mkdir(parents=True, exist_ok=True)
        report = f"""# Cloudflare UI-only preview scope

Frozen UI: `{UI_VERSION}`. Source commit observed at build: `{commit}`.

Output: `release/mohandsco/ui-preview`. Build with `python tools/build-ui-preview.py`.

This is a non-operational visual preview. The normal-flow notice on every page says **{NOTICE}**. The landing button is labelled **معاينة الواجهة**. Its unchanged owned navigation modules can open only the included quarantined routes. No Git push or deployment is performed by the builder.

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

**{len(checks)}/{len(checks)} checks passed, completed=true.** These include all 17 page inspections, owned script allowlists, disabled source controls, resource closure, visible notices, preserved attribution/status tokens, absence of binaries/engine JS, all six protected asset hashes, unchanged owned-module hashes and unchanged shipping inputs. Payload files: **{len(payload)}**; artifact files including manifest/checksums: **{len(payload)+2}**.

Source files remain untouched. Source input hashes are in the manifest and are checked again before output publication. Rebuilds preserve the prior builder-owned preview directory as `ui-preview.previous-<manifest hash>`; unknown output directories are never deleted or overwritten.

## Not claimed

This build is not a new Edge browser run, cloud test, HTTPS staging validation, engine test, compatibility certification or physical PS4 result. The prior 447 source-interface assertions are separate evidence and are not rerun or relabelled by this builder. A focused preview browser/security check must follow on the actual preview URL. No GoldHEN activation is available in this artifact. No fresh licensing permission is inferred from public availability.
"""
        SCOPE_REPORT.write_text(report, encoding="utf-8", newline="\n")
        print(json.dumps({"output": str(OUTPUT), "scope_report": str(SCOPE_REPORT), "ui_version": UI_VERSION,
                          "source_html_views": len(pages), "files": len(payload)+2,
                          "static_checks": manifest["static_result"],
                          "manifest_sha256": digest((OUTPUT / "preview-manifest.json").read_bytes()),
                          "engine_included": False, "deployed": False}, ensure_ascii=False))
    finally:
        if stage.exists():
            # The path is the unique directory returned by mkdtemp under our exact release parent.
            if stage.parent == OUTPUT.parent.resolve() and stage.name.startswith("ui-preview-build-"):
                shutil.rmtree(stage)


if __name__ == "__main__":
    build()
