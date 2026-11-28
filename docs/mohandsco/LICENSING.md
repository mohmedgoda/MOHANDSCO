# MOHANDSCO fork — licensing and distribution audit

**Deployment-phase update, 28 November 2026:** Read `reports/mohandsco/deployment/LICENSING_REFRESH.md` before acting on this earlier bounded audit. Absence of a general detected licence does not establish a blanket prohibition on authorized UI work or a GitHub-fork branch push. GitHub official sign-in and current push permission were verified, and the development branch was pushed. Full inherited-binary distribution outside GitHub remains unreviewed; the separate Cloudflare preview publishes a clearly marked isolated UI artifact only. The earlier 403 is historical and resolved.

Reviewed: **28 November 2026**. Baseline: `52edf4c347a407c58880304b9c17d0c4cc6aace0`, the same source commit already reviewed for V9. This is a bounded engineering audit, not legal clearance or a finding that all inherited material is unlawful. No binary was fetched or executed by this review.

## Observed scope

GitHub identifies `mohmedgoda/MOHANDSCO` as a public fork of `GamerHack/GamerHack.github.io`. Neither has a detected general licence. A complete `git ls-tree -r HEAD` inventory contains **311 tracked files**, including **156 BIN and 7 ELF paths**, and no licence/copying/copyright-named file. This inventory reads tree metadata and object IDs, not blob bodies. A filename establishes neither contents nor redistribution permission. Receipts: `reports/mohandsco/research/fork-provenance.json` and `fork-tree-inventory.json`.

A public repository and an available Fork button are **not a blanket grant to relicense, reskin or redistribute every component on Cloudflare or in a downloadable ZIP**. GitHub's platform terms address permissions within its service; separate component licences and third-party rights still need review. See GitHub's [licensing guide](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository) and [Terms of Service, D.3–D.5](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#d-user-generated-content). This audit makes no legal conclusion about the user's existing fork.

## Component boundaries

| Component | Evidence and treatment |
|---|---|
| Inherited root HTML/CSS/README and original images | No general grant observed on reviewed root UI text. Preserve attribution/history; do not label all inherited work as MOHANDSCO-owned, MIT or public domain. |
| Independently authored MOHANDSCO UI | Keep new presentation/navigation files isolated and attributable to that work. Identify its rights holder before adding a licence; do not extend that grant to inherited material. |
| User-supplied character, logos, console art and background | Reuse within the authorized project scope and preserve hashes/provenance. Third-party artwork/trademark ownership was not independently established here. |
| Cairo fonts | Preserve supplied font bytes and `OFL.txt`. Font changes/subsets need a separate terms check; do not remove notices. |
| PSFree under `g2all/700` and `g2all/900` | Same-pin inspection found AGPL-3.0-or-later headers in specific files, including `alert.js`, `config.js` and `module/offset.js`. Preserve them. Those headers do not automatically license unrelated host assets, payloads or GoldHEN. Covered modifications/distribution need the applicable licence/source obligations reviewed. |
| CSS/Slopkit and kernel-patch components | Prior version/route inspection is not redistribution clearance. No blanket grant established for the complete collection. Keep inherited engine content unchanged during UI work. |
| GoldHEN binary paths | Release support and binary filenames are separate from redistribution permission. No general distribution grant established here; retain developer credits and original release references. |
| Other BIN/ELF and mod-labelled paths | Metadata inventory only. Do not infer legitimacy or illegitimacy from names. Distribution status remains unreviewed. |

Same-pin research receipts retain their original dates under `reports/mohandsco/research/prior-*`. The 100-firmware, 27-release and 13-method research was not restarted or silently promoted in confidence.

## Practical continuation

1. Continue reversible UI work in this fork: isolated MOHANDSCO landing/state/navigation files, scoped styles, supplied design assets with hashes, and developer credits. This does not claim a new licence over inherited material.
2. Prefer a dedicated landing-screen stylesheet. The inherited `style.css` is shared by source pages; replacing it globally can alter their UI/messages and complicate review. Record any necessary surgical change.
3. Distinguish the MOHANDSCO visual/integration layer from GamerHack hosting work, GoldHEN by SiSTRo and developers credited by each source page. Preserve notices and do not imply endorsement.
4. Where full inherited-component clearance is unavailable, package a clearly named **UI/source patch** containing the newly authored/authorized files and notices. Do not describe that patch as a complete executable host.
5. Treat publishing the entire fork or a full host ZIP with inherited binaries as a separate unresolved distribution review. Existing public hosting, a repository write grant and Cloudflare authority do not settle third-party rights.

This does not block independent UI implementation, detection tests, design checks, screenshots or deployment preparation. Do not delete inherited engine files as a workaround or silently change the source of truth. Record unresolved rights separately and request only specific essential permissions.

## Remaining release gate

A complete inherited-component distribution needs a manifest identifying origin, pinned revision/hash, applicable notice/licence, rights holder and scope of any separate permission. Preserve attribution and corresponding source where required. Unknown entries remain **unreviewed**, not approved. This audit adds no blanket licence to the fork and does not authorize a full binary-bearing ZIP or production redeployment.
