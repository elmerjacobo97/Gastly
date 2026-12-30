import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { migrateLegacyConfig } from "../config.js"

describe("migrateLegacyConfig", () => {
  let home: string
  let legacyDir: string
  let configDir: string

  beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), "eskala-cash-"))
    legacyDir = join(home, ".gastly")
    configDir = join(home, ".eskala-cash")
  })

  afterEach(() => rm(home, { recursive: true, force: true }))

  it("moves the old settings to the new directory", async () => {
    await mkdir(legacyDir)
    await writeFile(join(legacyDir, "session.json"), "old")

    expect(await migrateLegacyConfig(legacyDir, configDir)).toBe(true)
    expect(await readFile(join(configDir, "session.json"), "utf8")).toBe("old")
  })

  it("never replaces settings that already exist", async () => {
    await mkdir(legacyDir)
    await mkdir(configDir)
    await writeFile(join(legacyDir, "session.json"), "old")
    await writeFile(join(configDir, "session.json"), "new")

    expect(await migrateLegacyConfig(legacyDir, configDir)).toBe(false)
    expect(await readFile(join(configDir, "session.json"), "utf8")).toBe("new")
    expect(await readFile(join(legacyDir, "session.json"), "utf8")).toBe("old")
  })

  it("does nothing on a clean machine", async () => {
    expect(await migrateLegacyConfig(legacyDir, configDir)).toBe(false)
  })
})
