import { existsSync } from "fs";
import os from "os";
import path from "path";
import { spawn } from "child_process";

const getMkcertCaPath = () => {
  const candidates = [];

  if (process.env.NODE_EXTRA_CA_CERTS) {
    candidates.push(process.env.NODE_EXTRA_CA_CERTS);
  }

  if (process.env.MKCERT_CAROOT) {
    candidates.push(path.join(process.env.MKCERT_CAROOT, "rootCA.pem"));
  }

  if (process.platform === "win32" && process.env.LOCALAPPDATA) {
    candidates.push(path.join(process.env.LOCALAPPDATA, "mkcert", "rootCA.pem"));
  }

  const homeDir = os.homedir();
  if (process.platform === "darwin") {
    candidates.push(path.join(homeDir, "Library", "Application Support", "mkcert", "rootCA.pem"));
  }

  if (process.platform !== "win32" && process.platform !== "darwin") {
    candidates.push(path.join(homeDir, ".local", "share", "mkcert", "rootCA.pem"));
  }

  return candidates.find((candidate) => candidate && existsSync(candidate)) || null;
};

const [, , command, ...args] = process.argv;

if (!command) {
  console.error("Usage: node scripts/with-mkcert-ca.js <command> [...args]");
  process.exit(1);
}

const env = { ...process.env };
const mkcertCaPath = getMkcertCaPath();

if (mkcertCaPath) {
  env.NODE_EXTRA_CA_CERTS = mkcertCaPath;
  console.log(`[mkcert] trusting CA at ${mkcertCaPath}`);
} else {
  console.warn("[mkcert] rootCA.pem not found, continuing without NODE_EXTRA_CA_CERTS");
}

const child = spawn(command, args, {
  stdio: "inherit",
  shell: true,
  env,
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 0);
});

