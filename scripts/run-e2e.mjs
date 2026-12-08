import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";

const secretValues = new Set();

function redact(output) {
  let safe = output.replace(/\u001b\[[0-9;]*m/g, "");
  for (const value of secretValues) {
    if (value) safe = safe.replaceAll(value, "[redacted]");
  }
  safe = safe
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[redacted]")
    .replace(/sb_(?:secret|publishable)_[A-Za-z0-9_-]+/g, "[redacted]");
  return safe
    .split(/\r?\n/)
    .filter((line) => !/(?:ANON_KEY|PUBLISHABLE_KEY|SERVICE_ROLE_KEY|SECRET_KEY|SEED_PASSWORD|JWT_SECRET|DB_URL|DATABASE_URL)\s*=/i.test(line))
    .join("\n");
}

function run(command, args, { env = process.env, label } = {}) {
  return new Promise((resolve, reject) => {
    const windowsNpx = process.platform === "win32" && command === "npx";
    const executable = windowsNpx ? "cmd.exe" : command;
    const commandArgs = windowsNpx ? ["/d", "/s", "/c", `npx ${args.join(" ")}`] : args;
    const child = spawn(executable, commandArgs, {
      cwd: process.cwd(),
      env,
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => { stdout += chunk; });
    child.stderr.setEncoding("utf8").on("data", (chunk) => { stderr += chunk; });
    child.on("error", () => reject(new Error(`${label} could not be started.`)));
    child.on("close", (code) => {
      const output = redact(`${stdout}${stderr}`);
      if (output.trim()) process.stdout.write(output);
      if (code === 0) resolve(stdout);
      else reject(new Error(`${label} failed with exit code ${code ?? 1}.`));
    });
  });
}

function parseStatusEnv(output) {
  const values = {};
  for (const line of output.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)=(.*)\s*$/);
    if (match) values[match[1]] = match[2].trim().replace(/^(['"])(.*)\1$/, "$2");
  }
  return values;
}

function passwordFromEnvFile(contents) {
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?SEED_PASSWORD\s*=\s*(.*)$/);
    if (!match) continue;
    const value = match[1].trim().replace(/^(['"])(.*)\1$/, "$2");
    return value.replace(/\s+#.*$/, "").trim();
  }
  return "";
}

async function getSeedPassword() {
  if (process.env.SEED_PASSWORD) return process.env.SEED_PASSWORD;
  try {
    const password = passwordFromEnvFile(await readFile(path.resolve(".env.local"), "utf8"));
    if (password) return password;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  return `${randomBytes(24).toString("base64url")}a1A`;
}

async function main() {
  const statusOutput = await run("npx", ["supabase", "status", "-o", "env"], { label: "Supabase status" });
  const status = parseStatusEnv(statusOutput);
  const apiUrl = status.API_URL;
  const publicKey = status.PUBLISHABLE_KEY || status.ANON_KEY;
  const serviceRoleKey = status.SERVICE_ROLE_KEY || status.SECRET_KEY;

  if (!apiUrl || !publicKey || !serviceRoleKey) {
    throw new Error("Supabase status did not return the local API URL and required local keys.");
  }

  let host;
  try {
    host = new URL(apiUrl).hostname;
  } catch {
    throw new Error("Supabase status returned an invalid API URL.");
  }
  if (!["127.0.0.1", "localhost"].includes(host)) {
    throw new Error("End-to-end tests only run against a local Supabase API.");
  }

  const password = await getSeedPassword();
  secretValues.add(publicKey);
  secretValues.add(serviceRoleKey);
  secretValues.add(password);

  const localEnv = {
    ...process.env,
    VITE_SUPABASE_URL: apiUrl,
    VITE_SUPABASE_PUBLISHABLE_KEY: publicKey,
    SEED_PASSWORD: password,
  };
  delete localEnv.SUPABASE_SERVICE_ROLE_KEY;
  const seedEnv = { ...localEnv, SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey };

  await run(process.execPath, ["scripts/seed.mjs"], { env: seedEnv, label: "Local test data seed" });
  await run("npx", ["playwright", "test"], { env: localEnv, label: "Playwright end-to-end tests" });
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
