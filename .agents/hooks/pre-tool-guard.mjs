#!/usr/bin/env node
// PreToolUse hook: blocks manual edits to dist/ or node_modules/ and real RANDOM_ORG_API_KEY leaks.
import { readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const API_KEY_UUID_RE =
  /\bRANDOM_ORG_API_KEY\b\s*[:=]\s*["']?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}["']?/i;
const FORBIDDEN_DIR_RE = /(^|\/)(dist|node_modules)(\/|$)/;

function collectPaths(args) {
  const paths = [];
  for (const key of ["Path", "TargetFile", "path"]) {
    if (typeof args[key] === "string") paths.push(args[key]);
  }
  if (Array.isArray(args.edits)) {
    for (const item of args.edits) {
      if (item && typeof item.path === "string") paths.push(item.path);
    }
  }
  return paths;
}

function collectTexts(args) {
  const texts = [];
  for (const key of ["Content", "CodeContent", "Replacement"]) {
    if (typeof args[key] === "string") texts.push(args[key]);
  }
  if (Array.isArray(args.Edits)) {
    for (const item of args.Edits) {
      if (item && typeof item.Replacement === "string") texts.push(item.Replacement);
    }
  }
  if (Array.isArray(args.ReplacementChunks)) {
    for (const item of args.ReplacementChunks) {
      if (item && typeof item.ReplacementContent === "string") {
        texts.push(item.ReplacementContent);
      }
    }
  }
  if (Array.isArray(args.edits)) {
    for (const item of args.edits) {
      if (!item || typeof item !== "object") continue;
      if (typeof item.create === "string") texts.push(item.create);
      if (Array.isArray(item.hunks)) {
        for (const h of item.hunks) {
          if (h && typeof h.replacement === "string") texts.push(h.replacement);
        }
      }
    }
  }
  return texts;
}

try {
  const raw = readFileSync(0, "utf8");
  const payload = raw ? JSON.parse(raw) : {};
  const args = payload?.toolCall?.args;
  if (!args || typeof args !== "object") {
    process.stdout.write("{}");
    process.exit(0);
  }

  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  for (const p of collectPaths(args)) {
    const rel = p.startsWith("/") ? relative(repoRoot, p) : p;
    const normalized = rel.replace(/\\/g, "/");
    if (!normalized.startsWith("..") && FORBIDDEN_DIR_RE.test(normalized)) {
      process.stdout.write(
        JSON.stringify({
          decision: "deny",
          reason: `Blocked by AuraDraw guard: do not manually edit ${normalized} (dist/ or node_modules/).`,
        }),
      );
      process.exit(0);
    }
  }

  for (const text of collectTexts(args)) {
    if (API_KEY_UUID_RE.test(text)) {
      process.stdout.write(
        JSON.stringify({
          decision: "deny",
          reason:
            "Blocked by AuraDraw guard: detected a real RANDOM_ORG_API_KEY UUID in file content.",
        }),
      );
      process.exit(0);
    }
  }

  process.stdout.write("{}");
} catch {
  process.stdout.write("{}");
}
