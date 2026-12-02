import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { test } from "node:test";

import { z } from "zod";

// Runs the real guide window off screen (GUIDE_AUDIT swaps in src/audit/AuditApp.svelte), has it
// audit its own visual tree and print the findings. The app must have none.

const TIMEOUT_MS = 180_000;
const root = path.join(import.meta.dirname, "..");
const reportSchema = z.object({
  findings: z.array(z.object({ ruleId: z.string(), path: z.string(), message: z.string() }))
});

function runAudit() {
  return new Promise<string>((resolve, reject) => {
    const child = spawn(process.execPath, ["main.ts"], {
      cwd: root,
      env: { ...process.env, GUIDE_AUDIT: "1" },
      stdio: ["ignore", "pipe", "inherit"]
    });
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.on("error", reject);
    child.on("exit", () => resolve(output));
  });
}

test("the guide window has no accessibility findings", { timeout: TIMEOUT_MS }, async () => {
  const line = (await runAudit()).split("\n").find(text => text.startsWith("{"));
  assert.ok(line, "the audit printed no report");
  const { findings } = reportSchema.parse(JSON.parse(line));
  assert.deepEqual(findings, []);
});
