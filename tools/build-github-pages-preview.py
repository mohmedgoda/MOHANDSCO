"""Rebase the existing isolated UI preview for the GitHub Pages project path.

No shipping file, Cloudflare preview file, engine, Git branch or deployment is
modified. All URL rewrites are reversible and limited to generated copies.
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
import sys
import tempfile
from urllib.parse import urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "release/mohandsco/ui-preview"
OUTPUT = ROOT / "release/mohandsco/github-pages-preview"
REPORTS = ROOT / "reports/mohandsco/github-pages"
BASE = "/MOHANDSCO/"
KIND = "mohandsco-github-pages-ui-only-preview-v1"
OUTPUT_MANIFEST = "github-pages-manifest.json"
OWN_JS = {"mohandsco/device.js", "mohandsco/identity.js", "mohandsco/landing.js"}
NOTICE = "معاينة الواجهة فقط — تشغيل PS4 غير متاح هنا"
DIAGNOSTIC_BODY = b"MIME observation only; no source workflow\nInert text authored for hosting MIME/cache-header observation.\nNot a CACHE MANIFEST. Not linked to HTML or ApplicationCache.\n"
DIAGNOSTICS = {"diagnostics/host-probe.manifest": DIAGNOSTIC_BODY,
               "diagnostics/host-probe.appcache": DIAGNOSTIC_BODY}
META_CSP = "default-src 'none'; script-src 'self'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'none'; worker-src 'none'; child-src 'none'; frame-src 'none'; object-src 'none'; media-src 'none'; base-uri 'none'; form-action 'none'"
CSP_BLOCK = '<!-- MOHANDSCO_GITHUB_PAGES_CSP_BEGIN --><meta http-equiv="Content-Security-Policy" content="' + html.escape(META_CSP, quote=True) + '"><!-- MOHANDSCO_GITHUB_PAGES_CSP_END -->'
BIN_EXT = {".bin", ".elf", ".wasm", ".exe", ".dll", ".so", ".manifest", ".appcache", ".zip", ".pkg", ".gz"}


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def read_source(relative: str) -> bytes:
    file = (SOURCE / relative).resolve()
    if not file.is_relative_to(SOURCE.resolve()) or not file.is_file():
        raise RuntimeError("Missing allowlisted UI-preview input: " + relative)
    return file.read_bytes()


def prefixed(value: str) -> str:
    if not value.startswith("/") or value.startswith("//") or value.startswith(BASE):
        raise RuntimeError("Unexpected root-URL rewrite: " + value)
    return BASE + value.lstrip("/")


def html_rebase(text: str) -> tuple[str, list[dict]]:
    changes = []
    pattern = re.compile(r"\b(href|src)(\s*=\s*)([\"'])(/[^\"']*)\3", re.I)
    def replace(match):
        old = match.group(4)
        if old.startswith("//"):
            return match.group(0)
        new = prefixed(old)
        changes.append({"kind": "HTML root-absolute attribute", "old": old, "new": new})
        return match.group(1) + match.group(2) + match.group(3) + new + match.group(3)
    result = pattern.sub(replace, text)
    if re.search(r"http-equiv\s*=\s*['\"]Content-Security-Policy", result, re.I):
        raise RuntimeError("Source UI preview already has a CSP meta; do not silently alter it")
    head = re.search(r"<head\b[^>]*>", result, re.I)
    if not head:
        raise RuntimeError("Missing HTML head for early meta CSP")
    # Insert before the first resource. This changes policy delivery, not layout.
    result = result[:head.end()] + CSP_BLOCK + result[head.end():]
    return result, changes


def css_rebase(text: str) -> tuple[str, list[dict]]:
    changes = []
    pattern = re.compile(r"url\((\s*)([\"']?)(/[^\"')\s]+)\2(\s*)\)", re.I)
    def replace(match):
        old = match.group(3)
        if old.startswith("//"):
            return match.group(0)
        new = prefixed(old)
        changes.append({"kind": "CSS root-absolute url literal", "old": old, "new": new})
        return "url(" + match.group(1) + match.group(2) + new + match.group(2) + match.group(4) + ")"
    return pattern.sub(replace, text), changes


def js_rebase(relative: str, text: str) -> tuple[str, list[dict]]:
    changes = []
    if relative == "mohandsco/device.js":
        literals = ["'/505/index.html'", "'/672goldhen/index.html'", "'/900goldhen/index.html'", "'/g2all/index.html'"]
    elif relative == "mohandsco/identity.js":
        literals = ['href="/"', 'src="/mohandsco/assets/brand.png"']
    elif relative == "mohandsco/landing.js":
        literals = []  # It reads the already-rebased target from the device module.
    else:
        raise RuntimeError("Original-engine JS is never a permitted adapter input")
    result = text
    for old in literals:
        count = result.count(old)
        expected = 2 if old == 'href="/"' else 1
        if count != expected:
            raise RuntimeError("Owned URL literal changed unexpectedly in " + relative + ": " + old)
        if old.startswith("'"):
            new = "'" + prefixed(old[1:-1]) + "'"
        else:
            key, value = old.split('="', 1)
            new = key + '="' + prefixed(value[:-1]) + '"'
        result = result.replace(old, new)
        changes.append({"kind": "Exact owned-JS URL literal only", "old": old, "new": new, "occurrences": count})
    return result, changes


def reverse_rebase(relative: str, data: bytes) -> bytes:
    if relative.endswith(".html"):
        block = CSP_BLOCK.encode("utf-8")
        if data.count(block) != 1:
            raise RuntimeError("Expected exactly one inserted CSP block")
        data = data.replace(block, b"", 1)
    return data.replace(BASE.encode(), b"/")


class Inspect(HTMLParser):
    def __init__(self):
        super().__init__()
        self.errors = []
        self.resources = []
        self.links = []
        self.scripts = []
        self.meta_policies = []
        self.preview_notice = 0
    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if "manifest" in attrs or any(key.startswith("on") for key in attrs):
            self.errors.append("AppCache or event handler")
        if tag in {"iframe", "object", "embed", "applet", "base", "audio", "video"}:
            self.errors.append("Embedded execution/media/base element")
        if tag == "script":
            src = attrs.get("src")
            self.scripts.append(src)
            if not src or not src.startswith(BASE) or src[len(BASE):] not in OWN_JS:
                self.errors.append("Non-owned script")
        if tag in {"link", "img", "script"}:
            value = attrs.get("href") if tag == "link" else attrs.get("src")
            if value:
                self.resources.append(value)
        if tag == "a" and attrs.get("href"):
            self.links.append(attrs["href"])
        if tag == "meta" and (attrs.get("http-equiv") or "").lower() == "content-security-policy":
            self.meta_policies.append(attrs.get("content"))
        if "mohandsco-preview-banner" in (attrs.get("class") or "").split():
            self.preview_notice += 1


def resolve_resource(relative: str, value: str) -> str | None:
    resolved = urlsplit(urljoin("https://github-pages-preview.invalid" + BASE + relative, value))
    if resolved.netloc != "github-pages-preview.invalid" or not resolved.path.startswith(BASE):
        return None
    return posixpath.normpath(resolved.path[len(BASE):])


def route_data(text: str) -> tuple[list[str], dict[str, str], str]:
    match = re.search(r"var versions=(\[[^\]]+\]),special=\{([^}]+)\}", text)
    if not match:
        raise RuntimeError("Cannot statically inspect the unchanged owned device route table")
    versions = json.loads(match.group(1))
    special = dict(re.findall(r"'([^']+)':'([^']+)'", match.group(2)))
    default = re.search(r"versions\[i\]===v\)return '([^']+)'", text)
    if not default:
        raise RuntimeError("Cannot inspect the owned default route literal")
    return versions, special, default.group(1)


def write(folder: Path, relative: str, data: bytes) -> None:
    target = (folder / relative).resolve()
    if not target.is_relative_to(folder.resolve()):
        raise RuntimeError("Output path escaped the adapter artifact")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)


def build() -> None:
    source_built = False
    if not SOURCE.exists():
        subprocess.run([sys.executable, str(ROOT / "tools/build-ui-preview.py")], check=True, cwd=ROOT)
        source_built = True
    manifest_bytes = read_source("preview-manifest.json")
    source_manifest = json.loads(manifest_bytes)
    if source_manifest.get("artifact_kind") != "mohandsco-ui-only-quarantined-preview-v1" or source_manifest.get("ui_version") != "166bf20653424ed4":
        raise RuntimeError("Only the approved existing isolated UI preview may be adapted")
    if source_manifest.get("original_engine_js_included") is not False or source_manifest.get("binaries_or_payloads_included") is not False:
        raise RuntimeError("The input is not a declared UI-only artifact")
    source_files = {entry["path"]: entry for entry in source_manifest["files"]}
    expected_source = set(source_files) | {"preview-manifest.json", "SHA256SUMS"}
    actual_source = {p.relative_to(SOURCE).as_posix() for p in SOURCE.rglob("*") if p.is_file()}
    if actual_source != expected_source:
        raise RuntimeError("Unexpected files exist in the source UI-preview artifact")
    initial_hashes = {name: sha(read_source(name)) for name in expected_source}
    for name, entry in source_files.items():
        if initial_hashes[name] != entry["sha256"]:
            raise RuntimeError("Input artifact changed since its manifest: " + name)
    inputs = sorted(set(source_files) - {"_headers"})
    if OUTPUT.is_symlink() or OUTPUT.resolve() != ROOT / "release/mohandsco/github-pages-preview":
        raise RuntimeError("Unexpected GitHub Pages output directory")
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    stage = Path(tempfile.mkdtemp(prefix="github-ui-build-", dir=OUTPUT.parent)).resolve()
    checks = []
    transformations = []
    routes = []
    def check(name, condition, detail=None):
        checks.append({"name": name, "pass": bool(condition), **({} if detail is None else {"detail": detail})})
        if not condition:
            raise RuntimeError("GitHub Pages adapter static check failed: " + name)
    try:
        for relative in inputs:
            original = read_source(relative)
            changes = []
            data = original
            if Path(relative).suffix in {".html", ".css", ".js"}:
                text = original.decode("utf-8")
                check("Input has no pre-existing project prefix " + relative, BASE not in text)
                if relative.endswith(".html"):
                    text, changes = html_rebase(text)
                elif relative.endswith(".css"):
                    text, changes = css_rebase(text)
                else:
                    text, changes = js_rebase(relative, text)
                data = text.encode("utf-8")
                check("Removing base and the declared meta insertion restores exact preview bytes " + relative, reverse_rebase(relative, data) == original)
            write(stage, relative, data)
            transformations.append({"path": relative, "source_sha256": sha(original), "output_sha256": sha(data), "changed": data != original, "url_changes": changes, "meta_csp_inserted": relative.endswith(".html"), "reverse_equals_source_bytes": reverse_rebase(relative, data) == original if relative.endswith((".html", ".css", ".js")) else data == original})
        write(stage, ".nojekyll", b"")
        for relative, data in DIAGNOSTICS.items():
            write(stage, relative, data)
        all_files = {p.relative_to(stage).as_posix() for p in stage.rglob("*") if p.is_file()}
        check("Only isolated preview payload, .nojekyll and two named inert diagnostics are included", all_files == set(inputs) | {".nojekyll"} | set(DIAGNOSTICS))
        check("Cloudflare _headers, CNAME, Actions, server functions and workers are absent", not any(name == "_headers" or name == "CNAME" or name == "_worker.js" or name.startswith((".github/", "functions/")) for name in all_files))
        html_files = sorted(name for name in inputs if name.endswith(".html"))
        check("Exactly 17 quarantined views plus custom 404 are adapted", len(html_files) == 18 and "404.html" in html_files and len(source_manifest["source_html_views"]) == 17)
        for relative in html_files:
            text = (stage / relative).read_text(encoding="utf-8")
            inspector = Inspect()
            inspector.feed(text)
            check(relative + " retains UI-only notice and excludes original execution hooks", inspector.preview_notice == 1 and NOTICE in text and not inspector.errors, inspector.errors)
            check(relative + " gets one supported meta CSP, not a frame-ancestors header claim", inspector.meta_policies == [META_CSP] and "frame-ancestors" not in META_CSP)
            check(relative + " automatic resources resolve within the project artifact", all((target := resolve_resource(relative, value)) is not None and target in all_files for value in inspector.resources), inspector.resources)
            check(relative + " local links resolve under project base or are approved external/contact references", all(urlsplit(value).scheme in {"http", "https", "tel"} or value.startswith("#") or (target := resolve_resource(relative, value)) in all_files or target == "." for value in inspector.links), inspector.links)
            check(relative + " has no link to inert diagnostics or AppCache binding", not re.search(r"\smanifest\s*=", text, re.I) and "diagnostics/host-probe" not in text)
        for relative in sorted(name for name in inputs if name.endswith(".css")):
            text = (stage / relative).read_text(encoding="utf-8")
            values = re.findall(r"url\(\s*['\"]?([^'\")]+)", text, flags=re.I)
            check(relative + " CSS assets resolve inside project base", all((target := resolve_resource(relative, value)) is not None and target in all_files for value in values), values)
        for relative in source_manifest["protected_assets"]:
            check("Protected V8 image/font stays byte-identical " + relative, sha((stage / relative).read_bytes()) == source_files[relative]["sha256"])
        old_versions, old_special, old_default = route_data(read_source("mohandsco/device.js").decode("utf-8"))
        new_versions, new_special, new_default = route_data((stage / "mohandsco/device.js").read_text(encoding="utf-8"))
        check("All 37 firmware values retain their exact source order and spelling", len(old_versions) == 37 and new_versions == old_versions)
        for version in old_versions:
            old = old_special.get(version, old_default)
            new = new_special.get(version, new_default)
            routes.append({"firmware": version, "source_preview_route": old, "github_pages_route": new})
            check("Owned route meaning is preserved under base " + version, new == prefixed(old) and new[len(BASE):] in all_files, routes[-1])
        check("Only three owned UI JavaScript modules exist", {name for name in all_files if name.endswith(".js")} == OWN_JS)
        for relative in sorted(all_files):
            suffix = Path(relative).suffix.lower()
            if suffix in BIN_EXT:
                check("Binary/manifest exception is inert, named and hash-matched " + relative, relative in DIAGNOSTICS and (stage / relative).read_bytes() == DIAGNOSTICS.get(relative), {"sha256": sha((stage / relative).read_bytes())})
        check("No binary or original source manifest can enter by extension", all(Path(name).suffix.lower() not in BIN_EXT or name in DIAGNOSTICS for name in all_files))
        check("Inert diagnostics never contain cache-manifest grammar or URLs", all(not data.startswith(b"CACHE MANIFEST") and b"http" not in data.lower() and data.startswith(b"MIME observation only; no source workflow\n") for data in DIAGNOSTICS.values()))
        check("Source UI-preview files remain byte-unchanged", all(sha(read_source(name)) == expected for name, expected in initial_hashes.items()))
        payload = [{"path": name, "bytes": (stage / name).stat().st_size, "sha256": sha((stage / name).read_bytes())} for name in sorted(all_files)]
        source_commit = subprocess.check_output(["git", "-C", str(ROOT), "rev-parse", "HEAD"], text=True).strip()
        receipt = {"artifact_kind": KIND, "ui_version": source_manifest["ui_version"], "source_ui_version": source_manifest["ui_version"], "source_commit": source_commit, "source_commit_at_build": source_commit,
                   "source_ui_preview_manifest_sha256": sha(manifest_bytes), "base_path": BASE,
                   "source_preview_built_because_missing": source_built, "source_html_views": source_manifest["source_html_views"],
                   "scope": "Non-operational UI-only preview, rebased for a GitHub Pages project. Original engine and payloads excluded.",
                   "visible_notice": NOTICE, "original_engine_js_included": False, "binaries_or_payloads_included": False,
                   "owned_js": sorted(OWN_JS), "protected_assets": source_manifest["protected_assets"],
                   "csp_delivery": {"method": "HTML meta", "policy": META_CSP, "omitted_header_only_directives": ["frame-ancestors"],
                                    "not_claimed_http_headers": ["Cache-Control: no-store", "X-Content-Type-Options", "X-Frame-Options", "Cross-Origin-Resource-Policy", "Referrer-Policy"],
                                    "note": "GitHub Pages does not apply the Cloudflare _headers file. Hosting MIME/cache headers must be observed from the actual URL."},
                   "inert_diagnostic_exceptions": [{"path": name, "sha256": sha(data), "fixed_text": data.decode(), "auto_loaded": False, "purpose": "GET-only MIME/header observation; not an ApplicationCache test"} for name, data in DIAGNOSTICS.items()],
                   "source_input_sha256": initial_hashes, "path_transformations": transformations, "firmware_route_rebasing": routes,
                   "files": payload, "static_checks": checks, "static_result": {"completed": True, "passed": len(checks), "total": len(checks), "failed": 0},
                   "verification_limits": ["Static adapter checks only; no new browser, published URL, engine or PS4 verification.", "Previous 447 source and 254 Cloudflare preview assertions were not rerun or relabelled.", "Relative URLs are deliberately unchanged; only listed root-absolute URL literals are rebased.", "Reverse transformation removes the exact new CSP block and project prefix and restores every adapted HTML/CSS/JS source-preview byte.", "The two diagnostic files are inert authored text, individually name/hash allowlisted and never linked or assigned to HTML manifests.", "No CNAME, Actions, Git push, branch creation or hosting deployment is performed."]}
        write(stage, OUTPUT_MANIFEST, (json.dumps(receipt, ensure_ascii=False, indent=2) + "\n").encode())
        sums = "".join(sha(p.read_bytes()) + "  " + p.relative_to(stage).as_posix() + "\n" for p in sorted(stage.rglob("*")) if p.is_file())
        write(stage, "SHA256SUMS", sums.encode())
        if OUTPUT.exists():
            previous = OUTPUT / OUTPUT_MANIFEST
            if not previous.is_file() or json.loads(previous.read_text(encoding="utf-8")).get("artifact_kind") != KIND:
                raise RuntimeError("Refusing to replace an output not owned by this adapter")
            backup = OUTPUT.with_name("github-pages-preview.previous-" + sha(previous.read_bytes())[:12])
            if backup.exists():
                raise RuntimeError("Preserved adapter backup already exists; do not overwrite it")
            os.replace(OUTPUT, backup)
        os.replace(stage, OUTPUT)
        REPORTS.mkdir(parents=True, exist_ok=True)
        (REPORTS / "BUILD_STATIC_RESULTS.json").write_text(json.dumps(receipt, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        (REPORTS / "PATH_TRANSFORMS.json").write_text(json.dumps({"base_path": BASE, "source_preview_manifest_sha256": sha(manifest_bytes), "transformations": transformations, "firmware_routes": routes}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        text = f"""# GitHub Pages isolated preview build scope

Input: `release/mohandsco/ui-preview`, frozen UI `{source_manifest['ui_version']}`. Input manifest SHA-256: `{sha(manifest_bytes)}`. Source commit observed: `{source_commit}`.

Output: `release/mohandsco/github-pages-preview`. Project base: **{BASE}**. Build command: `python tools/build-github-pages-preview.py`. If and only if the existing isolated preview folder is absent, the adapter invokes its existing builder without editing that builder. The current build reused the existing artifact: **{not source_built}**.

## Narrow changes

The adapter copies the 17 quarantined HTML views and custom 404, owned presentation CSS/JavaScript, six protected images/fonts and Cairo OFL notice. It adds `.nojekyll`. It never reads or copies original engine JS or payloads from the repository. Relative URLs are already correct below a project prefix and remain unchanged. Only root-absolute HTML href/src values, CSS url values, four exact owned firmware-route literals, and the owned identity home/image literals receive `{BASE}`. No detection, UI-state, animation or engine logic is changed.

For every adapted HTML/CSS/JS file, removing the project prefix and the exact newly inserted CSP block restores the original isolated-preview bytes. That is actually checked and logged, not inferred. The six protected assets remain byte-identical. The 37 exact firmware values retain their spelling/order and source-route meaning; this checks URL rebasing only and does not newly certify firmware or GoldHEN support. Home and native firmware routes stay inside the project base.

## GitHub Pages policy limits

Cloudflare `_headers` is deliberately absent. An early CSP meta is inserted into all 18 HTML files with only meta-supported directives; `frame-ancestors` is omitted. The output does **not** claim Cloudflare's no-store, nosniff, X-Frame-Options or other response headers on GitHub Pages. Actual MIME/cache headers must be observed on the URL returned by the Pages API. No published URL or HTTP success is claimed by this build.

Source controls remain intentionally disabled and the visible **{NOTICE}** notice remains. No automatic source scripts, handlers, HTML AppCache manifest, iframe, worker, original manifest, BIN/ELF or operation backend enters the output. Custom 404 paths use rebased CSS/home URLs so they do not escape to the account root.

## Two inert diagnostic exceptions

`diagnostics/host-probe.manifest` and `diagnostics/host-probe.appcache` contain only the same fixed authored text starting `MIME observation only; no source workflow`. Their SHA-256 is `{sha(DIAGNOSTIC_BODY)}`. They are allowlisted by exact path **and** bytes/hash. Neither starts with CACHE MANIFEST grammar, neither contains URLs, and neither is linked to HTML, a manifest attribute or ApplicationCache. They are for text GET MIME/cache-header observation only, not an offline/cache test.

## Actual new static evidence

**{len(checks)}/{len(checks)} checks passed, completed=true.** Artifact files including manifest/checksums: **{len(payload)+2}**. `BUILD_STATIC_RESULTS.json` contains the complete receipt. `PATH_TRANSFORMS.json` contains the reversible URL map and 37 route mappings. The artifact also has `{OUTPUT_MANIFEST}` and `SHA256SUMS`. All input preview files were re-hashed and remain unchanged.

The previous 447 source-interface and 254 Cloudflare-preview assertions were not rerun. No browser or URL smoke test is claimed here; a focused GitHub Pages URL smoke follows after the root agent publishes the isolated artifact. No Git push, Pages API mutation, CNAME, Actions setup or deployment is performed by this adapter.
"""
        (REPORTS / "BUILD_SCOPE.md").write_text(text, encoding="utf-8", newline="\n")
        print(json.dumps({"output": str(OUTPUT), "base_path": BASE, "files": len(payload)+2,
                          "static_result": receipt["static_result"], "protected_assets_unchanged": 6,
                          "exact_firmware_routes_preserved": len(routes), "diagnostic_sha256": sha(DIAGNOSTIC_BODY),
                          "manifest_name": OUTPUT_MANIFEST, "manifest_sha256": sha((OUTPUT / OUTPUT_MANIFEST).read_bytes()), "deployed": False}))
    finally:
        if stage.exists() and stage.parent == OUTPUT.parent.resolve() and stage.name.startswith("github-ui-build-"):
            shutil.rmtree(stage)


if __name__ == "__main__":
    build()
