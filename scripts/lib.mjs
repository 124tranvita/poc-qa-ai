// Shared helpers for the AI-driving scripts.
import { spawnSync } from 'node:child_process';

// Drive Claude Code headlessly. Uses the local `claude` CLI (subscription auth) — no API key.
// The full prompt is piped on stdin; tools are disabled so this is pure text generation.
export function runClaude(prompt, { timeoutMs = 180_000 } = {}) {
  const res = spawnSync(
    'claude',
    ['-p', '--output-format', 'text', '--tools', ''],
    { input: prompt, encoding: 'utf8', timeout: timeoutMs, maxBuffer: 20 * 1024 * 1024 },
  );
  if (res.error) throw new Error(`claude CLI failed to launch: ${res.error.message}`);
  if (res.status !== 0) {
    throw new Error(`claude exited ${res.status}\nstderr: ${res.stderr?.slice(0, 2000)}`);
  }
  return res.stdout.trim();
}

// Pull the first fenced code block of a given language out of a model response.
export function extractFenced(text, lang) {
  const fence = new RegExp('```' + lang + '\\s*\\n([\\s\\S]*?)```', 'i');
  const m = text.match(fence);
  if (m) return m[1].trim();
  // Fallback: any fenced block.
  const any = text.match(/```[a-z]*\s*\n([\s\S]*?)```/i);
  if (any) return any[1].trim();
  throw new Error(`No fenced \`\`\`${lang} block found in model output:\n${text.slice(0, 1500)}`);
}
