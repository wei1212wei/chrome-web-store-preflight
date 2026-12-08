#!/usr/bin/env node
/**
 * chrome-web-store-preflight (zero-dependency Node.js CLI)
 * Catches common Chrome Web Store auto-rejections before you upload your ZIP:
 *  1. Manifest V3 structure, name (<= 75 chars), description (<= 132 chars)
 *  2. Broad permission warnings (<all_urls>, webRequestBlocking, etc.)
 *  3. PNG store screenshot specs (1280x800 or 640x400, NO alpha channel / RGBA)
 *  4. "Yellow Argon" keyword-spam triggers in store listing descriptions
 */
import fs from "node:fs";
import path from "node:path";

const COMMON_BRANDS = [
  "chatgpt", "openai", "claude", "anthropic", "cursor", "windsurf", "copilot",
  "codex", "gemini", "perplexity", "notion", "slack", "discord", "jira",
  "github", "gitlab", "linear", "trello", "asana", "figma", "canva",
  "shopify", "stripe", "airtable", "zapier", "youtube", "gmail", "linkedin"
];

export function inspectPngBuffer(buf) {
  const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!buf || buf.length < 29) return { isPng: false };
  for (let i = 0; i < 8; i++) {
    if (buf[i] !== PNG_SIG[i]) return { isPng: false };
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const colorType = buf[25]; // 2 = RGB, 6 = RGBA, 4 = Grayscale+Alpha, 3 = Indexed
  const hasAlpha = colorType === 6 || colorType === 4;
  return { isPng: true, width, height, colorType, hasAlpha };
}

export function auditManifestObject(manifest) {
  const errors = [];
  const warnings = [];

  if (manifest.manifest_version !== 3) {
    errors.push(`manifest_version must be 3 (found ${manifest.manifest_version ?? "missing"}).`);
  }
  if (!manifest.name || typeof manifest.name !== "string") {
    errors.push("Missing required 'name' string in manifest.json.");
  } else if (manifest.name.length > 75) {
    errors.push(`manifest.name is ${manifest.name.length} chars (Chrome Web Store limit is 75).`);
  }

  if (!manifest.version || !/^\d+(\.\d+){0,3}$/.test(String(manifest.version))) {
    errors.push(`Invalid 'version' "${manifest.version ?? ""}" (must be 1-4 dot-separated integers).`);
  }

  if (!manifest.description || typeof manifest.description !== "string") {
    errors.push("Missing required 'description' string in manifest.json.");
  } else if (manifest.description.length > 132) {
    errors.push(`manifest.description is ${manifest.description.length} chars (Chrome Web Store hard limit is 132).`);
  }

  const perms = [...(manifest.permissions || []), ...(manifest.host_permissions || [])];
  if (perms.includes("<all_urls>") || perms.includes("*://*/*") || perms.includes("http://*/*") || perms.includes("https://*/*")) {
    warnings.push("Broad host permission (<all_urls> / *://*/*) detected: expect slower manual review unless you switch to 'activeTab' or justify every host on the Privacy tab.");
  }
  if (perms.includes("webRequestBlocking")) {
    errors.push("'webRequestBlocking' is not allowed for regular Manifest V3 extensions (use declarativeNetRequest).");
  }
  if (!manifest.icons || !manifest.icons["128"]) {
    warnings.push("Missing 'icons.128' in manifest.json (128x128 store icon recommended).");
  }

  return { errors, warnings };
}

export function auditStoreDescription(text) {
  const errors = [];
  const warnings = [];
  const lower = text.toLowerCase();

  const matchedBrands = COMMON_BRANDS.filter((b) => new RegExp(`\\b${b}\\b`, "i").test(lower));
  if (matchedBrands.length >= 3) {
    warnings.push(
      `Yellow Argon (Keyword Spam) risk: store description mentions ${matchedBrands.length} third-party brands (${matchedBrands.join(", ")}). Listing 3+ brand names often triggers a 15-minute automated keyword-spam rejection. Replace brand lists with generic categories (e.g., "AI coding assistants" or "issue trackers").`
    );
  }

  if (/\b(tags|keywords)\s*:/i.test(text)) {
    errors.push("Yellow Argon trigger: remove 'Tags:' or 'Keywords:' blocks from your store description.");
  }

  return { errors, warnings, matchedBrands };
}

export function auditScreenshotFile(filePath) {
  const errors = [];
  const buf = fs.readFileSync(filePath);
  const info = inspectPngBuffer(buf);
  const base = path.basename(filePath);
  if (!info.isPng) return { errors, info };

  const validSize = (info.width === 1280 && info.height === 800) || (info.width === 640 && info.height === 400);
  if (!validSize) {
    errors.push(`${base}: invalid screenshot dimensions ${info.width}x${info.height} (must be 1280x800 or 640x400).`);
  }
  if (info.hasAlpha) {
    errors.push(`${base}: PNG contains an alpha channel (RGBA). Chrome Web Store requires 24-bit RGB PNG or JPEG without transparency.`);
  }
  return { errors, info };
}

function parseArgs(argv) {
  const out = { extDir: ".", descFile: null, assetsDir: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--desc" && argv[i + 1]) out.descFile = argv[++i];
    else if (a === "--assets" && argv[i + 1]) out.assetsDir = argv[++i];
    else if (!a.startsWith("-")) out.extDir = a;
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, "/")}` || path.basename(process.argv[1] || "") === "cws-preflight.mjs") {
  const { extDir, descFile, assetsDir } = parseArgs(process.argv.slice(2));
  const manifestPath = path.resolve(extDir, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    console.error(`❌ manifest.json not found at ${manifestPath}`);
    process.exit(1);
  }

  const allErrors = [];
  const allWarnings = [];

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const mRes = auditManifestObject(manifest);
  allErrors.push(...mRes.errors);
  allWarnings.push(...mRes.warnings);

  if (descFile && fs.existsSync(descFile)) {
    const dRes = auditStoreDescription(fs.readFileSync(descFile, "utf8"));
    allErrors.push(...dRes.errors);
    allWarnings.push(...dRes.warnings);
  }

  if (assetsDir && fs.existsSync(assetsDir)) {
    for (const fn of fs.readdirSync(assetsDir)) {
      if (/screenshot/i.test(fn) && fn.toLowerCase().endsWith(".png")) {
        const sRes = auditScreenshotFile(path.join(assetsDir, fn));
        allErrors.push(...sRes.errors);
      }
    }
  }

  console.log(`\n🔍 Chrome Web Store Preflight — ${manifest.name || "Extension"} v${manifest.version || "?"}`);
  for (const w of allWarnings) console.log(`  ⚠️  WARN: ${w}`);
  for (const e of allErrors) console.log(`  ❌ ERROR: ${e}`);

  if (allErrors.length === 0) {
    console.log(`  ✅ Passed preflight checks (${allWarnings.length} warning(s), 0 blocking errors).\n`);
    process.exit(0);
  } else {
    console.log(`\n  ❌ Failed with ${allErrors.length} blocking error(s).\n`);
    process.exit(1);
  }
}
