import { chmod, readFile, unlink, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { ensureConfigDir, getConfigDir } from "./config.js"
import type { CashSession } from "./types.js"

const SESSION_PATH = join(getConfigDir(), "session.json")

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

export function parseSession(value: unknown): CashSession {
  if (typeof value !== "object" || value === null) {
    throw new Error("Invalid session: expected an object.")
  }
  const record = value as Record<string, unknown>
  const userId = record.userId
  const accessToken = record.accessToken
  const refreshToken = record.refreshToken

  if (
    !isNonEmptyString(userId) ||
    !isNonEmptyString(accessToken) ||
    !isNonEmptyString(refreshToken)
  ) {
    throw new Error(
      "Invalid session: userId, accessToken, and refreshToken are required.",
    )
  }

  return {
    userId: userId.trim(),
    accessToken: accessToken.trim(),
    refreshToken: refreshToken.trim(),
  }
}

export async function readSession(): Promise<CashSession | null> {
  try {
    const raw = await readFile(SESSION_PATH, "utf8")
    return parseSession(JSON.parse(raw) as unknown)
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

export async function writeSession(session: CashSession): Promise<string> {
  const parsed = parseSession(session)
  await ensureConfigDir()
  await writeFile(SESSION_PATH, `${JSON.stringify(parsed, null, 2)}\n`, {
    encoding: "utf8",
    mode: 0o600,
  })
  await chmod(SESSION_PATH, 0o600)
  return SESSION_PATH
}

export async function clearSession(): Promise<void> {
  try {
    await unlink(SESSION_PATH)
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code: unknown }).code === "ENOENT"
    ) {
      return
    }
    throw error
  }
}
