# chrome-web-store-preflight

Zero-dependency Node.js CLI to catch **Chrome Web Store automated rejections** before you upload your extension `.zip`.

Built after shipping two approved Manifest V3 Chrome extensions ([FixPacket](https://chromewebstore.google.com/detail/aeoneefmlabomggfjonapljhbljdmcfh) and [PromptSlash](https://chromewebstore.google.com/detail/jclkpgodcmhoadkmnmceokpgiacocmod)) and hitting Google's 15-minute **"Yellow Argon"** auto-rejection on day 1.

## What It Checks (Zero `npm` Dependencies)

1. **`manifest.json` Hard Limits** — Verifies `manifest_version: 3`, valid dot-separated `version`, `name <= 75` chars, and `description <= 132` chars.
2. **Permission Review Risk** — Flags `<all_urls>` / `*://*/*` host wildcards (which trigger slow manual review) and blocks `webRequestBlocking`.
3. **Store Screenshot Specs (`1280×800` / `640×400`, No Alpha)** — Parses PNG `IHDR` headers directly to catch RGBA transparency (`colorType = 6`) before Chrome Web Store rejects your upload.
4. **"Yellow Argon" Keyword-Spam Detector** — Scans your store description file for `Tags:` blocks and 3+ third-party brand lists (e.g., *"Works with Tool A, Tool B, Tool C, Tool D..."*), which trigger automated keyword-spam rejections in ~15 minutes.

## Quick Start

```bash
# Check an unpacked extension folder + store description + screenshot folder
node bin/cws-preflight.mjs ./extension --desc ./STORE_LISTING.md --assets ./assets

# Run unit tests
node --test tests/preflight.test.mjs
```

## 4 Real Chrome Web Store Gotchas in 2026 (Field Notes)

- **Yellow Argon = Keyword Spam**: Listing 3+ third-party brand names in your description gets auto-rejected. Replace brand lists with plain functional categories (*"your AI coding assistant or issue tracker"*). [Full case study →](https://magenta-kitten-37c332.netlify.app/guides/chrome-web-store-yellow-argon-rejection-fix.html)
- **Privacy Policy `HTTP 401` Trap**: If you drop a static `privacy.html` onto Netlify Drop, check that Visitor Access is set to **Public** — otherwise Google's validator hits `401 Unauthorized`. Need a clean `privacy.html` in 10 seconds? Use our free [PolicyCraft Local generator](https://spiffy-concha-0d7e68.netlify.app).
- **2-Extension Cap on New Accounts**: Brand-new `$5` publisher accounts are capped at 2 published items until the account builds age and healthy activity. [Workarounds →](https://magenta-kitten-37c332.netlify.app/guides/chrome-web-store-new-developer-2-extension-limit.html)
- **Zero-Backend Monetization (`$0/mo` server)**: You can verify paid license keys directly inside Manifest V3 via `POST https://api.gumroad.com/v2/licenses/verify`. [Copy-paste MV3 code →](https://magenta-kitten-37c332.netlify.app/guides/gumroad-license-verification-chrome-extension-mv3.html)

## Free Tools & Indie Boilerplates

- **[Free Indie Builder & Freelancer Starter Pack (`$0`)](https://weiwave3.gumroad.com/l/dpxrvc)** — Pre-flight scripts, checklists & 20 EN/繁體中文 AI slash prompts.
- **[FixPacket (Chrome Web Store)](https://chromewebstore.google.com/detail/aeoneefmlabomggfjonapljhbljdmcfh)** — Click any broken UI element for a 1-shot AI bug fix prompt.
- **[PromptSlash (Chrome Web Store)](https://chromewebstore.google.com/detail/jclkpgodcmhoadkmnmceokpgiacocmod)** — Local `/shortcut` prompt expander with `{{variable|default}}` modals.
- **[ExtShip Kit (`$39` → 25% off with code `LAUNCH25`)](https://weiwave3.gumroad.com/l/fjgbog/LAUNCH25)** — Complete zero-backend Manifest V3 Chrome extension boilerplate with Gumroad license verification, paywall UI & store asset generator.
- **[All 16 EN & 繁體中文 Indie Shipping Guides](https://magenta-kitten-37c332.netlify.app/guides/)**

## License

MIT
