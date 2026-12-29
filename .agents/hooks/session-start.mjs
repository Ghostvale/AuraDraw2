#!/usr/bin/env node
// SessionStart hook: injects trimmed .memory/active.md so new sessions skip an extra read turn.
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_CHARS = 3000;

try {
  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const activePath = resolve(repoRoot, ".memory/active.md");
  if (!existsSync(activePath)) {
    process.stdout.write("{}");
    process.exit(0);
  }
  const raw = readFileSync(activePath, "utf8").trim();
  if (!raw) {
    process.stdout.write("{}");
    process.exit(0);
  }
  const text =
    raw.length > MAX_CHARS ? `${raw.slice(0, MAX_CHARS)}\n...(truncated)` : raw;
  process.stdout.write(
    JSON.stringify({
      injectSteps: [
        {
          systemMessage: {
            systemMessage: `[AuraDraw .memory/active.md]\n${text}`,
          },
        },
      ],
    }),
  );
} catch {
  process.stdout.write("{}");
}
