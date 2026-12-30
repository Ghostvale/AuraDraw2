#!/usr/bin/env node
// PreToolUse hook: blocks edits to dist/ or node_modules/, RANDOM_ORG_API_KEY UUID leaks,
// and Math.random() calls in non-test frontend source files.
import { readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const API_KEY_UUID_RE =
  /\bRANDOM_ORG_API_KEY\b\s*[:=]\s*["']?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}["']?/i;
const FORBIDDEN_DIR_RE = /(^|\/)(dist|node_modules)(\/|$)/;
const CODE_FILE_RE = /\.(ts|tsx|js|jsx|mjs|cjs|vue|svelte|astro)$/i;
const EXEMPT_MATH_RANDOM_PATH_RE =
  /(^|\/)(__tests__|tests?|scripts|\.agents)(\/|$)|\.(test|spec)\.[^./]+$/i;
const MATH_RANDOM_RE = /\bMath\.random\s*\(/;

function stripComments(code) {
  return code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/.*$/gm, "$1");
}

function collectEntries(args) {
  const entries = [];
  const singlePath =
    typeof args.Path === "string"
      ? args.Path
      : typeof args.TargetFile === "string"
        ? args.TargetFile
        : typeof args.path === "string"
          ? args.path
          : "";

  if (singlePath) {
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
    entries.push({ path: singlePath, texts });
  }

  if (Array.isArray(args.edits)) {
    for (const item of args.edits) {
      if (!item || typeof item !== "object") continue;
      const p = typeof item.path === "string" ? item.path : "";
      const texts = [];
      if (typeof item.create === "string") texts.push(item.create);
      if (Array.isArray(item.hunks)) {
        for (const h of item.hunks) {
          if (h && typeof h.replacement === "string") texts.push(h.replacement);
        }
      }
      if (p) entries.push({ path: p, texts });
    }
  }

  return entries;
}

function deny(reason) {
  process.stdout.write(JSON.stringify({ decision: "deny", reason }));
  process.exit(0);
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
  for (const entry of collectEntries(args)) {
    const rel = entry.path.startsWith("/") ? relative(repoRoot, entry.path) : entry.path;
    const normalized = rel.replace(/\\/g, "/");

    if (!normalized.startsWith("..") && FORBIDDEN_DIR_RE.test(normalized)) {
      deny(`Blocked by AuraDraw guard: do not manually edit ${normalized} (dist/ or node_modules/).`);
    }

    const checkMathRandom =
      !normalized.startsWith("..") &&
      CODE_FILE_RE.test(normalized) &&
      !EXEMPT_MATH_RANDOM_PATH_RE.test(normalized);

    for (const text of entry.texts) {
      if (API_KEY_UUID_RE.test(text)) {
        deny("Blocked by AuraDraw guard: detected a real RANDOM_ORG_API_KEY UUID in file content.");
      }
      if (checkMathRandom && MATH_RANDOM_RE.test(stripComments(text))) {
        deny(
          `Blocked by AuraDraw guard: Math.random() is forbidden in ${normalized}. Use RANDOM.ORG atmospheric API or the controlled system-entropy fallback (ADR-010).`,
        );
      }
    }
  }

  process.stdout.write("{}");
} catch {
  process.stdout.write("{}");
}
