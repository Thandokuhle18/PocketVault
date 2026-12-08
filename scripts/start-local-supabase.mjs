import { spawn } from "node:child_process";

function safeOutput(output) {
  return output
    .replace(/\u001b\[[0-9;]*m/g, "")
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[redacted]")
    .replace(/sb_(?:secret|publishable)_[A-Za-z0-9_-]+/g, "[redacted]")
    .split(/\r?\n/)
    .filter((line) => !/(?:key|secret|password|jwt|\bDB_URL\s*=|\bDATABASE_URL\s*=)/i.test(line))
    .join("\n");
}

const onWindows = process.platform === "win32";
const child = spawn(onWindows ? "cmd.exe" : "npx", onWindows
  ? ["/d", "/s", "/c", "npx supabase start"]
  : ["supabase", "start"], {
  cwd: process.cwd(),
  env: process.env,
  shell: false,
  stdio: ["ignore", "pipe", "pipe"],
});

let stdout = "";
let stderr = "";
child.stdout.setEncoding("utf8").on("data", (chunk) => { stdout += chunk; });
child.stderr.setEncoding("utf8").on("data", (chunk) => { stderr += chunk; });

child.on("error", () => {
  process.stderr.write("Could not start the local Supabase CLI.\n");
  process.exitCode = 1;
});

child.on("close", (code) => {
  const output = safeOutput(`${stdout}${stderr}`);
  if (output.trim()) process.stdout.write(output);
  if (code !== 0) {
    process.stderr.write("Local Supabase did not start. Check Docker and the sanitized CLI output above.\n");
    process.exitCode = code ?? 1;
  }
});
