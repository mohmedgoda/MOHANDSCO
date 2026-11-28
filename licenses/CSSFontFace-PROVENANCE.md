# Scoped CSSFontFace licence provenance

Reviewed **28 November 2026**, approximately 09:31–09:38 UTC. Scope: the GamerHack `g2all/css` path selected for PS4 11.00. No binary/payload was fetched or executed. Binary equality below comes exclusively from Git tree object IDs.

GamerHack baseline/current upstream HEAD: `52edf4c347a407c58880304b9c17d0c4cc6aace0`.

Identified developer source: [ntfargo/CSSFontFace-Exploit](https://github.com/ntfargo/CSSFontFace-Exploit/tree/221baa6e7349b96a6fd299808a25a4178e47741c), commit `221baa6e7349b96a6fd299808a25a4178e47741c`. The earlier developer reference under ufm42 redirects to this repository. Its pinned [LICENSE](https://github.com/ntfargo/CSSFontFace-Exploit/blob/221baa6e7349b96a6fd299808a25a4178e47741c/LICENSE) explicitly grants MIT terms, copyright 2026 Nathan Fargo. The verbatim notice is retained in `CSSFontFace-MIT.txt`; expected UTF-8/LF SHA-256: `27733007935689bfd85e2a13aae08144377e385b9d2aec9b72de295b9a6218f0`.

## Exact Git blob matches

Each destination below matches `public/src/<suffix>` at the developer pin, with the same Git object ID. No inference from matching filenames is used.

| GamerHack path | Developer suffix | Shared Git blob ID |
|---|---|---|
| `g2all/css/lapse.js` | `lapse.js` | `a87ac90f86d2fb0d6f9979c667338e05077a576c` |
| `g2all/css/loader.js` | `loader.js` | `2274b5363f8b61cd7296ff63b12cdb6d361e3f41` |
| `g2all/css/ps4/kernel.js` | `ps4/kernel.js` | `5cacc1b9b1e66467c0154b4daf2806daf5dd3e5f` |
| `g2all/css/ps4/userland.js` | `ps4/userland.js` | `11cd3226639527eda6e3fabb83a652bbbba03add` |
| `g2all/css/ps4/patches/1000.bin` | `ps4/patches/1000.bin` | `ef6bf1d6dcc7183126b80dc427ea988aadb9a04a` |
| `g2all/css/ps4/patches/1050.bin` | `ps4/patches/1050.bin` | `5e9d3772ae9906eb252c2c948317446b1092ee9b` |
| `g2all/css/ps4/patches/1100.bin` | `ps4/patches/1100.bin` | `cfd3515b4ae9a1e46fcd8f92b05e89b9d2c7c01b` |
| `g2all/css/ps4/patches/1102.bin` | `ps4/patches/1102.bin` | `214da06f6b8261b708d48d4d7d5dc2bad34f3014` |

These eight matches provide positive MIT-source provenance, subject to retaining the licence/copyright notice and any applicable third-party notices. This does not claim a complete historical ownership audit.

## Same text with different line endings

`g2all/css/ps4/constants.js` has GamerHack blob `881827d21b1238416b5e77592f09dbfad21f855a`; developer `public/src/ps4/constants.js` has blob `d1e580bfabcb9d65379be93f195c6f8cd593fcd9`. Inert text comparison found **zero changed line-content hunks**; byte lengths were 23,889 and 24,540. Treat this as EOL-normalized text identity, not byte identity.

Full-file SHA-256 values:

- GamerHack: `52c6af4a7f75c87238345ad6f6e0761a04e3c54a052ed68a5363461a5a92ef72`.
- Developer: `c832a6f7ba08b729a291a5807caf5f2caffac52823e32ca8bca6dbba3252e329`.

## Four modified files — separate classification

`main.js`, `misc.js`, `worker.js` and `workers.js` do not exactly match their developer counterparts. Inert comparisons found path/string changes, logging/error handling, worker transfer/message/timeout differences, and the selection/loading of GamerHack's named GoldHEN file. They are MIT-source derivatives by the observed structural/content provenance, but **the licence/grant for the additional GamerHack modifications has not been independently established**. Hash inequality alone is neither a prohibition nor a complete permission analysis. Do not describe all differences as cosmetic or swap implementations without regression/physical tests.

## Boundaries

This notice does **not** put GamerHack's whole repository, its root HTML/artwork, all firmware methods, or `g2all/goldhen_2.4b18.14.bin` under MIT. The developer README explicitly leaves the payload/HEN to the integrator; it does not bundle or license GoldHEN through the CSSFontFace notice. Earlier AGPL observations in the separate `g2all/700` and `g2all/900` routes must not be applied indiscriminately to this CSS path.

Metadata references: [GamerHack current ref](https://api.github.com/repos/GamerHack/GamerHack.github.io/git/ref/heads/main), [developer ref](https://api.github.com/repos/ntfargo/CSSFontFace-Exploit/git/ref/heads/main), [pinned developer tree](https://api.github.com/repos/ntfargo/CSSFontFace-Exploit/git/trees/221baa6e7349b96a6fd299808a25a4178e47741c?recursive=1). Preserve the pins above rather than assuming the live branches stay unchanged.
