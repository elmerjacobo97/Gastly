import { access, chmod, mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"
import type { CashConfig } from "./types.js"

const CONFIG_DIR = join(homedir(), ".eskala-cash")
/** Directory used while the CLI was published as gastly-cli. */
const LEGACY_CONFIG_DIR = join(homedir(), ".gastly")
const CONFIG_PATH = join(CONFIG_DIR, "config.json")

export function getConfigDir(): string {
  return CONFIG_DIR
}

/** Moves the old settings once, so existing users stay signed in. */
export async function migrateLegacyConfig(
  legacyDir = LEGACY_CONFIG_DIR,
  configDir = CONFIG_DIR,
): Promise<boolean> {
  const exists = (path: string) =>
    access(path).then(
      () => true,
      () => false,
    )
  if ((await exists(configDir)) || !(await exists(legacyDir))) return false
  await rename(legacyDir, configDir)
  return true
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

export function parseConfig(value: unknown): CashConfig {
  if (typeof value !== "object" || value === null) {
    throw new Error("Invalid config: expected an object.")
  }
  const record = value as Record<string, unknown>
  const url = record.url
  const publishableKey = record.publishableKey

  if (!isNonEmptyString(url) || !isNonEmptyString(publishableKey)) {
    throw new Error(
      "Invalid config: url and publishableKey are required. " +
        "Run: eskala-cash init --from-env <path/to/.env.local>",
    )
  }

  return {
    url: url.trim().replace(/\/+$/, ""),
    publishableKey: publishableKey.trim(),
  }
}

export async function ensureConfigDir(): Promise<string> {
  await mkdir(CONFIG_DIR, { recursive: true, mode: 0o700 })
  return CONFIG_DIR
}

export async function readConfig(): Promise<CashConfig | null> {
  try {
    const raw = await readFile(CONFIG_PATH, "utf8")
    return parseConfig(JSON.parse(raw) as unknown)
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code: unknown }).code === "ENOENT"
    ) {
      return null
    }
    throw error
  }
}

export async function writeConfig(config: CashConfig): Promise<string> {
  const parsed = parseConfig(config)
  await ensureConfigDir()
  await writeFile(CONFIG_PATH, `${JSON.stringify(parsed, null, 2)}\n`, {
    encoding: "utf8",
    mode: 0o600,
  })
  await chmod(CONFIG_PATH, 0o600)
  return CONFIG_PATH
}
