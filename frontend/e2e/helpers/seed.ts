import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(here, "../../../backend");
const databasePath = path.resolve(backendDir, "e2e.db").replace(/\\/g, "/");
const python = process.env.E2E_PYTHON ?? (process.platform === "win32" ? "python.exe" : "python");

export const E2E_DATABASE_URL = `sqlite:///${databasePath}`;

export const API_URL = process.env.E2E_API_URL ?? "http://localhost:8010";
export const TOKEN_STORAGE_KEY = "encore.token";

export const USER = {
  email: "e2e-reader@encore.dev",
  password: "e2e-user-pass",
  name: "E2E Reader",
};

export const ADMIN = {
  email: "e2e-admin@encore.dev",
  password: "e2e-admin-pass",
  name: "E2E Admin",
};

/** Wipe and rebuild the deterministic fixtures via the backend seed script. */
export function resetData(): void {
  execFileSync(python, ["-m", "scripts.seed_e2e"], {
    cwd: backendDir,
    env: { ...process.env, E2E_DATABASE_URL },
    stdio: "pipe",
  });
}
