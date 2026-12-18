# Deepak's HDD Engineering Sheets — V3.2.0
Release date: 18 December 2026 | Update infrastructure release | Engineering screening only

## User installation
**Before changing software: open V3.1 Recovery R2 and export all projects (Project data & backup > Export all projects). Save the JSON outside the application. Close V3.1. Do not delete the old application or browser data.**

- Mac: extract the Mac ZIP and open the V3.2.0 .app. It uses the previous V3.1 application-data directory and browser-profile convention, so the existing projects may remain visible if the same browser/profile is used. It is a shell-launcher app, not an Apple-notarized binary. If macOS blocks it, do not disable platform security; use the standalone HTML in Chrome instead. Keep the old app closed.
- Windows: extract the Windows ZIP to a normal folder and double-click Start_HDD_V32.cmd. The launcher uses Chrome or Edge app mode where available; it is not a native EXE. Existing browser data may be accessible if the same browser/profile/path is used. The ZIP must be extracted before launching.
- Standalone: open the V3.2.0 HTML in a modern Chrome or Edge. Storage belongs to this file/browser context; moving/renaming the file or switching devices may cause existing projects not to appear. Import your original JSON backup under Project data & backup if needed.
- iPhone: publish the extracted PWA directory to an HTTPS static web host at the existing app URL (keep the same origin and path). Open it in Safari and Add to Home Screen. Back up first. Deployment and iOS device testing are not included. Installing a PWA is not a native iOS App Store installation.

In each case, check the actual project list, active alignment, inputs and calculations after opening. If your projects are missing, use **Project data & backup > Import JSON backup**. The existing importer adds copies with new project IDs; it does not automatically replace all projects.

## What's new
- Software > Update centre: installed version, update history, offline verified package selection, optional HTTPS release feed, explicit install, rollback, safe mode.
- Before install, the engine flushes projects to their existing browser storage keys, and saves a snapshot with projects, catalogue and active project ID as part of the update-state transaction. A separate manual backup can be downloaded anytime. The original project JSON schema is still version 1. The existing importer restores projects, not the catalogue or active-project selection automatically.
- Update state is kept separately from the engineering project keys. The current and previous signed engine, pinned public key, release feed and bounded history are stored in browser localStorage. If quota is exceeded or storage is unavailable, installation fails rather than committing partial update state.
- Previous engine rollback is explicit and one level; it does not replace working projects. A re-install of the exact same verified release is allowed after rolling back; older or conflicting releases are blocked.
- The embedded V3.2.0 baseline is available through safe mode (append ?hdd-safe=1 to the app URL). If a stored engine fails signature or checksum verification, it falls back to embedded V3.2.0. If a valid signed engine fails initial startup, a safe-mode recovery prompt is provided when detectable.
- The original source is retained in baseline-r2.html; no engineering equations or controls were intentionally changed. No casing/hammer calculations added in this release.

## Publisher setup (one-time, before future updates)
The initial V3.2.0 release is an embedded trusted baseline. **No public key or live server is preconfigured.** Keep the signing private key under the software owner's control, outside the Git repository, in protected offline backup. Never publish or share it. This source package includes no production keys or project backup.

From this source directory with Python 3 and OpenSSL installed:
    python3 release.py keygen ../HDD-release-keys

The script prints the SHA-256 fingerprint of the public key. In the app Update centre, select release-public.pem and verify the fingerprint through a trusted independent source. Enter the last 12 fingerprint characters to enroll. Enrollment is permanent for this browser profile; this version has no automated key rotation. If the key is lost or compromised, issue a replacement bootstrap and re-enroll using a documented recovery procedure, after backups.

## Make a later engine update (example V3.2.1)
1. On a development branch, edit the engineering source or update-ui.js. Do not edit production user project data. Preserve the HDDProjectBridge, HDDUpdater bridge and schema 1 contract. Review calculations independently.
2. Build a new engine:
    python3 build.py --version 3.2.1 --out dist-next
3. Sign it using your owner key:
    python3 release.py sign --key ../HDD-release-keys/release-private.pem --engine dist-next/engine.html --version 3.2.1 --notes "Describe verified changes" --out V3.2.1.hddrelease.json
4. Test in a separate browser profile. Share the signed JSON with authorized users for offline installation via the Update centre.
5. Optional online feed: publish exactly that signed release JSON to a stable HTTPS URL, e.g. /latest.hddrelease.json. Provide suitable CORS headers if cross-origin. Avoid redirects, credentials or token-bearing URLs. Save that URL in each installed app's Update centre. Press Check for updates, review the verified version and click Install. This is user-initiated, not unattended auto-update. A private Git repo alone is not a release server; never put private repository access tokens in the application. Set up an appropriate authenticated deployment strategy separately if private delivery is required.

The application uses Web Crypto RSA PKCS#1 v1.5 SHA-256 validation (minimum 3072-bit key), SHA-256 payload checksum, strict application and project-schema checks, size limits, version control, HTTPS-only manual feed, and explicit confirmation. The signature covers version, schema, date, notes and hash; the payload is verified against the signed hash. The exact signed HTML executes with app permissions, so only trusted source should be signed. This is browser-origin trust, not OS code signing; an attacker with access to the browser profile/hosting origin or signing key can compromise it. Browser storage is not durable backup. Close other app tabs before an update. There is no schema migration framework for future incompatible schema changes; incompatible releases are intentionally rejected.

## Source structure
- baseline-r2.html: untouched exact original.
- update-ui.js: engineering app bridge and update navigation.
- loader.js: stable runtime verifier, release management UI and recovery.
- build.py: engine/loader builder; dist/index.html is the stable launcher.
- release.py: publisher signing utility.
- platform/: desktop launcher and PWA files.
- package.py: build platform bundles.
- test.cjs: Node integration tests with mocked DOM and network, real crypto and original engineering calculations. Requires a compatible JSON backup, test public key and test signed package. Do not use a production private key for testing.

## Testing
See TEST_RESULTS.txt. Browser process could not launch in the build environment (Chromium binary unavailable). Node tests verified application logic; real browser rendering, Mac/Windows launching, PWA service worker, iPhone and HTTPS hosting must be tested before production rollout. Engineering validation is separate: no construction approval or certification by this release.
