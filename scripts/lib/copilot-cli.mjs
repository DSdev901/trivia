/**
 * Shared AI runner for Tuesday briefing curation and Netflix blurbs.
 *
 * 1. Tries GitHub Models REST API (https://models.github.ai/inference/chat/completions)
 *    first — works for free on GitHub Actions with `permissions: models: read`
 *    and the built-in GITHUB_TOKEN (no Copilot Pro seat required).
 * 2. Falls back to the `@github/copilot` CLI with an automatic model fallback chain.
 */

import { spawnSync } from "node:child_process";

const GH_MODELS_ENDPOINT = "https://models.github.ai/inference/chat/completions";
const GH_MODELS_FALLBACK = [
  "openai/gpt-4.1-mini",
  "openai/gpt-4o-mini",
  "openai/gpt-4.1",
  "openai/gpt-4o",
];

const CLI_FALLBACK_MODELS = [
  "gpt-5-mini",
  "gpt-4.1",
  "claude-sonnet-4.5",
  "", // omit --model so Copilot CLI uses its active default model
];

let resolvedGhModel = null;
let resolvedCliModel = null;

function ghModelCandidates(preferred) {
  const list = [];
  const push = (m) => {
    const val = String(m || "").trim();
    if (val && !list.includes(val)) list.push(val);
  };
  if (resolvedGhModel) push(resolvedGhModel);
  if (preferred && preferred.includes("/")) push(preferred);
  for (const m of GH_MODELS_FALLBACK) push(m);
  return list;
}

async function tryGitHubModels(promptText, { preferredModel, jsonMode = true } = {}) {
  const token = String(
    process.env.GITHUB_TOKEN || process.env.COPILOT_BILLING_TOKEN || ""
  ).trim();
  if (!token) return null;

  for (const model of ghModelCandidates(preferredModel)) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 120000);
    try {
      const body = {
        model,
        messages: [{ role: "user", content: promptText }],
        temperature: 0.2,
        ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      };
      const res = await fetch(GH_MODELS_ENDPOINT, {
        method: "POST",
        signal: ctrl.signal,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        body: JSON.stringify(body),
      });
      const text = await res.text();
      if (!res.ok) {
        console.log(
          `  [models] ${model} HTTP ${res.status}: ${text.replace(/\s+/g, " ").slice(0, 140)}`
        );
        continue;
      }
      let json = null;
      try {
        json = JSON.parse(text);
      } catch {
        console.log(`  [models] ${model} returned non-JSON body — skipping`);
        continue;
      }
      const content = String(json?.choices?.[0]?.message?.content || "").trim();
      if (content) {
        resolvedGhModel = model;
        return { status: 0, stdout: content, stderr: "", model };
      }
    } catch (err) {
      console.log(`  [models] ${model} failed: ${err.message}`);
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

function cliCandidates(preferred) {
  const list = [];
  const push = (m) => {
    const val = m == null ? "" : String(m).trim();
    if (!list.includes(val)) list.push(val);
  };
  if (resolvedCliModel !== null) push(resolvedCliModel);
  if (preferred && !preferred.includes("/")) push(preferred);
  for (const m of CLI_FALLBACK_MODELS) push(m);
  return list;
}

export async function runCopilotWithFallback(
  promptText,
  { cwd, preferredModel, jsonMode = true } = {}
) {
  const viaModels = await tryGitHubModels(promptText, {
    preferredModel,
    jsonMode,
  });
  if (viaModels) return viaModels;

  const models = cliCandidates(preferredModel);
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
      resolvedCliModel = model;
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

  return (
    last || {
      status: 1,
      stdout: "",
      stderr: "AI curation failed",
      model: preferredModel || "default",
    }
  );
}
