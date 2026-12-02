# Building the Afront browser (Chromium fork)

This is the reference for turning upstream Chromium into the Afront browser: hardware, setup, our patch system, branding, release builds, signing, updates and keeping up with Chromium releases.

Most Afront work does **not** need any of this. The agent service and the UI run against a stock Chromium during development; see [development.md](development.md). You only need a browser build to work on `chromium/` or to produce a release.

Chromium's own instructions change often. Where they differ from this page, follow theirs:
- [Linux build instructions](https://chromium.googlesource.com/chromium/src/+/main/docs/linux/build_instructions.md)
- [macOS build instructions](https://chromium.googlesource.com/chromium/src/+/main/docs/mac_build_instructions.md)
- [Windows build instructions](https://chromium.googlesource.com/chromium/src/+/main/docs/windows_build_instructions.md)
- [Working with release branches](https://www.chromium.org/developers/how-tos/get-the-code/working-with-release-branches/)
- [Chromium Dash](https://chromiumdash.appspot.com/releases), the current Stable version for each platform

## 1. What you need

Chromium is very large. Plan for these as a minimum, and treat the "comfortable" column as what you actually want:

| | Minimum | Comfortable |
|---|---|---|
| CPU | 8 cores | 32+ cores (build time scales almost linearly) |
| Memory | 16 GB | 64 GB (Windows linking is memory-hungry) |
| Free disk | 100 GB SSD | 250 GB+ SSD (source, two build folders, caches) |
| Network | Stable connection | The first download is tens of GB |

Each platform must be built on its own OS: macOS builds need a Mac, Windows builds need Windows, Linux builds need Linux (x86-64).

**Rough times:**
- First download: 30–90 minutes.
- First development build: 1–3 hours on 32 cores, much longer on 8.
- Optimised release build (`is_official_build=true`): several hours even on a large machine.
- Rebuild after changing one of our files: minutes.

Measure these on our own machines and update this page.

## 2. Our layout

```
chromium/
  CHROMIUM_VERSION      exact upstream tag we build, e.g. 1xx.0.xxxx.yy
  patches/series        ordered list of patch files to apply
  patches/*.patch       our changes to existing Chromium files, one topic per patch
  src/                  brand-new files we add (copied over the checkout as-is)
  branding/             icons, BRANDING values, product strings
  args/                 GN argument files: dev.gn, release.gn
  scripts/
    fetch.sh            get depot_tools and the pinned Chromium checkout
    apply.sh            copy chromium/src over the checkout, apply patches/series
    refresh.sh          turn local commits in the checkout back into patches/*.patch
    build.sh            gn gen + autoninja for a chosen args file
    package-*.sh        app bundle / installer per OS
```

We keep **new files** in `chromium/src/` (for example everything under `chrome/browser/afront/`), not inside patches. New files never conflict when Chromium updates. Patches only hold edits to Chromium's existing files, so they stay small and reviewable.

Rules for patches:
- **One topic per patch, named by topic.** Examples:
  - `branding-product-name.patch`
  - `component-extension-afront-ui.patch`
  - `api-chrome-afront.patch`
  - `service-supervisor.patch`
- **Each patch starts with a header** saying what it changes and why.
- **Prefer, in order:** a new file, then a feature flag or pref default, then a small hook in an existing file, then a large edit.
- **We may adopt patches from [ungoogled-chromium](https://github.com/ungoogled-software/ungoogled-chromium)** (BSD-3) to remove Google services. Keep each one as its own patch, credit the source in its header, and list it in our third-party notices.

## 3. Getting the source

Use Chromium's `depot_tools`. The `chromium/scripts/fetch.sh` script will automate this; the manual steps are:

```bash
git clone https://chromium.googlesource.com/chromium/tools/depot_tools.git
export PATH="$PWD/depot_tools:$PATH"
mkdir chromium-checkout && cd chromium-checkout
fetch --nohooks --no-history chromium
```

Then check out the exact tag in `chromium/CHROMIUM_VERSION`:

```bash
cd src
VERSION=$(cat ../../afront/chromium/CHROMIUM_VERSION)
git fetch --depth=1 origin "refs/tags/$VERSION:refs/tags/$VERSION"
git checkout -B afront "tags/$VERSION"
gclient sync -D --with_branch_heads --with_tags
```

Then the per-platform setup, once:

- **Linux:**
  ```bash
  ./build/install-build-deps.sh
  ```
- **macOS:** install the Xcode version and macOS SDK named in Chromium's Mac instructions.
- **Windows:** install Visual Studio with the components and the Windows SDK named in Chromium's Windows instructions.

Finally:

```bash
gclient runhooks
```

On Linux CI there's an alternative: start from the official source tarball for the version, which is what ungoogled-chromium does. It avoids a git checkout, but Mac and Windows still need extra toolchain downloads.

## 4. Applying Afront and building

```bash
# from the Chromium checkout's src/ folder
../../afront/chromium/scripts/apply.sh            # copies chromium/src/, applies patches/series
gn gen out/Dev --args="import(\"//afront/args/dev.gn\")"
autoninja -C out/Dev chrome
```

`apply.sh` symlinks or copies `chromium/args/` to `//afront/args/` so that GN can import it.

`args/dev.gn`, for development builds (fast to rebuild):

```gn
is_debug = false
is_component_build = true
symbol_level = 1
enable_nacl = false
```

`args/release.gn`, for shipped builds:

```gn
is_official_build = true
is_debug = false
is_component_build = false
symbol_level = 0
enable_nacl = false
chrome_pgo_phase = 2        # use upstream PGO profiles if the checkout has them
```

Settings that need a decision before the first release; see [§9](#9-legal-and-licensing-decisions):
- `proprietary_codecs`, `ffmpeg_branding`: H.264/AAC playback. These are patent-licensed codecs.
- `enable_widevine`: DRM for Netflix, Spotify and similar. Needs a licence from Google.
- `google_api_key` and friends: leave unset. We don't use Google's API keys.

Run the result:
- macOS: `out/Dev/Afront.app`
- Linux: `out/Dev/chrome`
- Windows: `out\Dev\chrome.exe`

## 5. What the fork changes

These are the pieces in [architecture.md](architecture.md#1-afront-browser-chromium), with where they live in Chromium. Check exact file paths against the pinned version when writing each patch.

| Change | Where in Chromium | How |
|---|---|---|
| Product name, company, bundle IDs | `chrome/app/theme/chromium/BRANDING`, `chrome/app/chromium_strings.grd` | Patch + `chromium/branding/` |
| Icons and logos | `chrome/app/theme/chromium/`, platform icon sets | Replaced by `apply.sh` from `chromium/branding/` |
| Built-in UI extension | Component extension loader and resources (`chrome/browser/extensions/component_loader.cc`, a new resources `.grd`) | New files + small patch |
| `chrome.afront` private API | API schema in `chrome/common/extensions/api/`, implementation in `chrome/browser/extensions/api/afront/`, feature allowlist in `_api_features.json` limited to our extension ID | New files + small patch |
| Start and supervise `afrontd` | New `chrome/browser/afront/service/`, hooked into browser start-up and shutdown | New files + small patch |
| Agent tabs render while hidden | Renderer throttling, occlusion and focus | Prefer CDP (focus emulation, lifecycle state). Patch only what CDP can't do |
| Silence the "being debugged" bar for our extension only | Extension debugger infobar | Small patch, allowlisted to our extension ID |
| Vertical tabs, agent tab group | Tab strip views | Use upstream's vertical tabs if available in the pinned version, else a patch |
| Privacy defaults | Pref defaults, field trials, Google services | Selected ungoogled-chromium patches + our pref defaults |
| New tab, side panel | None | The extension does this with standard APIs (`chrome_url_overrides`, `chrome.sidePanel`) |

## 6. Packaging, signing and notarisation

| OS | Package | Signing |
|---|---|---|
| macOS | `.app` in a `.dmg` | Developer ID Application certificate (Apple Developer Program, $99/year). Sign every nested binary, including `afrontd`, frameworks and helpers, with hardened runtime and entitlements. Then notarise with `notarytool` and staple. |
| Windows | Installer (`mini_installer`-based, or our own wrapper) | Code-signing certificate, either Azure Artifact Signing or an OV/EV certificate. Sign every `.exe`/`.dll` and the installer. |
| Linux | `.deb`, `.rpm`, and later AppImage or Flatpak | GPG-signed package repository |

Without signing, macOS and Windows show "unknown developer" warnings that most people won't get past. Signing is required for the first public release.

## 7. Updates

A browser must update itself: security fixes can't wait for users to download a new version by hand.

- **macOS:** Sparkle 2. It needs a signed appcast feed and EdDSA-signed updates.
- **Windows:** decide in M5. The options are Omaha (Google's open-source updater; heavy, battle-tested) and WinSparkle (simple).
- **Linux:** the package repository handles updates.
- **Hosting:** release files on GitHub Releases; the update feed is a static file. No Afront servers are needed.

## 8. Keeping up with Chromium

Chromium ships a new Stable version every four weeks, and security fixes in between, often weekly. A browser that falls behind exposes its users.

The policy we'll follow:
- **Track Stable.** Never ship a Beta or Dev base.
- **Security updates:** apply new Stable point releases within 3 days.
- **New major versions:** move to each one within 2 weeks of its Stable release.

**Rebase steps:**
1. Bump `CHROMIUM_VERSION`.
2. Run `fetch.sh`, then `apply.sh`.
3. Fix conflicts in the checkout.
4. Run `refresh.sh`.
5. Build.
6. Run the smoke tests (launch, sign-in-free browsing, extension loads, `afrontd` handshake, an agent task end to end).
7. Release.

**Keeping this sustainable:** the patch set must stay small. Track its size (patch count and lines changed) in CI, and treat growth as a cost that needs a reason.

**Build machines.** GitHub's free runners don't have the disk, memory or time for Chromium. The options are:

| Option | Rough cost | Notes |
|---|---|---|
| Your own fast Mac (Apple Silicon, 32 GB+ RAM, 250 GB free) | Already owned | Builds macOS. Can be a self-hosted GitHub runner |
| Cloud Linux VM, 32–64 vCPU, 128 GB RAM, 500 GB SSD | Roughly $1–4 per hour while running | Builds Linux. Start and stop it per build |
| Cloud Windows VM, same size | Similar | Builds Windows |
| Cloud Mac (AWS EC2 Mac, MacStadium) | Monthly, or a 24-hour minimum | If no local Mac is available |
| Build cache (sccache or ccache, or a remote build service) | Varies | Cuts rebuild times a lot. Set up after M0 |

## 9. Legal and licensing decisions

These need a decision before the first public release:

- **Name and trademarks.** We must not use "Chrome", "Google" or Chrome's logos. "Based on Chromium" is fine. Check that "Afront" is free to use as a software name.
- **Licence notices.** Chromium and its third-party code have many licences. Ship the generated `about:credits` and add our own notices.
- **Codecs.** H.264 and AAC are patent-licensed. Many Chromium-based browsers enable them; we need a deliberate decision. On macOS and Windows, the system's decoders are an option.
- **Widevine DRM.** Streaming services need it. It requires an agreement with Google, and on macOS and Windows also signing through castLabs EVS. Plan for v1 without it, and say so in the release notes.
- **Safe Browsing.** Google's Safe Browsing API has usage terms. Decide whether to use it, an alternative, or none.
- **Our own licence.** Chromium is BSD-3, and our code can be MIT or Apache-2.0. See [decisions.md](decisions.md).
