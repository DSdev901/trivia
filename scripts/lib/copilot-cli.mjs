/**
 * Shared Copilot CLI runner with automatic model fallback.
 * Prevents a retired or renamed model slug (e.g. "claude-haiku-4.5") from
 * silently breaking Tuesday briefings or Netflix blurbs.
 */

import { spawnSync } from "node:child_process";

const DEFAULT_FALLBACK_MODELS = [
  "gpt-5-mini",
  "gpt-4.1",
  "claude-sonnet-4.5",
  "", // omit --model so Copilot CLI uses its active default model
];

let resolvedModel = null;

function candidateModels(preferred) {
  const list = [];
  const push = (m) => {
    const val = m == null ? "" : String(m).trim();
    if (!list.includes(val)) list.push(val);
  };
  if (resolvedModel !== null) push(resolvedModel);
  if (preferred) push(preferred);
  for (const m of DEFAULT_FALLBACK_MODELS) push(m);
  return list;
}

export function runCopilotWithFallback(promptText, { cwd, preferredModel } = {}) {
  const models = candidateModels(preferredModel);
  let last = null;

  for (const model of models) {
    const args = [
      ...(model ? [`--model=${model}`] : []),
      "-s",
      "--no-ask-user",
      "--available-tools=view",
      "--excluded-tools=create,edit,apply_patch,bash,powershell",
      "--deny-tool=write",
      "--deny-tool=shell",
    ];
    const res = spawnSync("copilot", args, {
      cwd,
      input: promptText,
      encoding: "utf8",
      maxBuffer: 32 * 1024 * 1024,
      stdio: ["pipe", "pipe", "pipe"],
    });
    last = { ...res, model: model || "default" };
    const stderr = String(res.stderr || "");
    const stdout = String(res.stdout || "").trim();
    const unavailable =
      /model .* is not available|unknown model|invalid model/i.test(
        `${stderr}\n${stdout}`
      );
    if (res.status === 0 && stdout && !unavailable) {
      resolvedModel = model;
      return last;
    }
    if (unavailable) {
      console.log(
        `  [copilot] model "${model || "default"}" unavailable — trying next fallback`
      );
      continue;
    }
    if (stderr.trim()) {
      process.stderr.write(stderr);
    }
    if (stdout) return last;
  }

  return last || { status: 1, stdout: "", stderr: "copilot failed", model: preferredModel || "default" };
}
