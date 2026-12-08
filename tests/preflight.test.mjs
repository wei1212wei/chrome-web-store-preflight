import test from "node:test";
import assert from "node:assert/strict";
import { auditManifestObject, auditStoreDescription, inspectPngBuffer } from "../bin/cws-preflight.mjs";

function makePngHeader(width, height, colorType) {
  const buf = Buffer.alloc(32);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write("IHDR", 12, "ascii");
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  buf[24] = 8; // bit depth
  buf[25] = colorType;
  return buf;
}

test("catches manifest.json description > 132 chars and MV2", () => {
  const bad = auditManifestObject({
    manifest_version: 2,
    name: "Test Ext",
    version: "1.0.0",
    description: "x".repeat(140)
  });
  assert.equal(bad.errors.length, 2);

  const good = auditManifestObject({
    manifest_version: 3,
    name: "FixPacket",
    version: "1.0.0",
    description: "1-click local bug packet for AI coding workflows.",
    icons: { "128": "icons/icon128.png" }
  });
  assert.equal(good.errors.length, 0);
});

test("detects Yellow Argon third-party brand stuffing and Tags blocks", () => {
  const spammy = auditStoreDescription(
    "Paste straight into Claude, Cursor, Windsurf, ChatGPT, Notion, or GitHub!\nTags: ai, bug, prompt"
  );
  assert.ok(spammy.matchedBrands.length >= 3);
  assert.equal(spammy.warnings.length, 1);
  assert.equal(spammy.errors.length, 1);

  const clean = auditStoreDescription(
    "Paste a clean, secret-redacted debugging packet straight into your AI coding assistant or issue tracker."
  );
  assert.equal(clean.warnings.length, 0);
  assert.equal(clean.errors.length, 0);
});

test("inspects PNG dimensions and RGBA alpha channel without external packages", () => {
  const rgba = inspectPngBuffer(makePngHeader(1280, 800, 6));
  assert.equal(rgba.isPng, true);
  assert.equal(rgba.width, 1280);
  assert.equal(rgba.height, 800);
  assert.equal(rgba.hasAlpha, true);

  const rgb = inspectPngBuffer(makePngHeader(1280, 800, 2));
  assert.equal(rgb.hasAlpha, false);
});
