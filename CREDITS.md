# Credits

Outside sources and tools used in this repo, with license and commit.

- `package-lock.json` security refresh (2026-12-08): vulnerable transitive packages found with https://github.com/google/osv-scanner (Apache-2.0) v2.7.1, commit 287ee96f01a6d7c13ae69960495e200257541a9a; fixed with `npm audit fix` (no `--force`, `package.json` unchanged). No code copied.
- `.github/dependabot.yml` (npm) — written fresh from GitHub's documented schema; pattern as in https://github.com/dependabot/dependabot-core (MIT), commit fa4269e73b825f77578f742635423b4f2ad9ea72.
- History secret scan with https://github.com/gitleaks/gitleaks (MIT) v8.30.1, commit 5f6ec56cfa6f8c67648d863582c7ae2f206d5c1c, redacted output.
- gitleaks (https://github.com/gitleaks/gitleaks, MIT, commit 5f6ec56cfa6f8c67648d863582c7ae2f206d5c1c): .gitleaksignore fingerprint format; scan run 2026-12-15 (coil gather n=10).
- osv-scanner (https://github.com/google/osv-scanner, Apache-2.0, commit 287ee96f01a6d7c13ae69960495e200257541a9a): osv-scanner.toml IgnoredVulns format, written fresh.
- README layout (2026-12-16, coil gather n=14): section order after https://github.com/RichardLitt/standard-readme (MIT, Copyright (c) 2017-2025 Richard Littauer), commit 5d18ad4db6a39fde5dc845258828153eda9828e8, and https://github.com/jehna/readme-best-practices (Unlicense), commit ef2d30ae0ec30e6f18642c4386f9c8d205182c68. Structure only; text written fresh.
- `scripts/readme-scripts.mjs` (2026-12-16, coil gather n=14): README table generated from source metadata between markers and validated against the real values, pattern after https://github.com/bitnami/readme-generator-for-helm (Apache-2.0), commit eed4a90e87521a4d576ad1d23e2317cce9807d60. Written fresh; no code copied.

- `.lockfile-lintrc.json`: lockfile policy (npm registry host only, https, integrity hashes, package names match) for lockfile-lint by lirantal/lockfile-lint (Apache-2.0), https://github.com/lirantal/lockfile-lint/tree/f1326633d39deead3b7da949d3286aa55c547444. Config written fresh; no code copied. Run: `npx lockfile-lint@5.1.1`. (coil gather n=18, 2026-12-16)
