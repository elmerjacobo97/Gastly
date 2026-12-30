import { createInterface } from "node:readline"
import type { CurrencyCode } from "./types.js"

export const CURRENCIES = ["PEN", "USD", "MXN"] as const
export const DEFAULT_CURRENCY: CurrencyCode = "PEN"
export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const DEFAULT_BOOLEAN_FLAGS = new Set([
  "--json",
  "--yes",
  "-y",
  "-h",
  "--help",
])

export function isCurrency(value: string): value is CurrencyCode {
  return (CURRENCIES as readonly string[]).includes(value)
}

export function normalizeText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
}

export function joinField(join: unknown, field: string): string | null {
  if (!join) return null
  if (Array.isArray(join)) {
    return ((join[0] as Record<string, unknown>)?.[field] as string) ?? null
  }
  return ((join as Record<string, unknown>)[field] as string) ?? null
}

export function isValidIsoDate(value: string): boolean {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1) return false
  const lastDay = new Date(year, month, 0).getDate()
  return day <= lastDay
}

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100
}

export function getFlagValue(args: string[], flag: string): string | undefined {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === flag) {
      return args[i + 1]
    }
  }
  return undefined
}

export function hasFlag(args: string[], flag: string): boolean {
  return args.includes(flag)
}

export function getPositionalArg(
  args: string[],
  extraBooleanFlags: readonly string[] = [],
): string | undefined {
  const boolFlags =
    extraBooleanFlags.length > 0
      ? new Set([...DEFAULT_BOOLEAN_FLAGS, ...extraBooleanFlags])
      : DEFAULT_BOOLEAN_FLAGS
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg.startsWith("-")) {
      if (!boolFlags.has(arg)) {
        i++
      }
      continue
    }
    return arg
  }
  return undefined
}

export function parseMonth(value: string | undefined): Date | undefined {
  if (!value) return undefined
  const match = value.match(/^(\d{4})-(\d{2})$/)
  if (!match) return undefined
  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12) return undefined
  const d = new Date(`${value}-01T00:00:00`)
  return isNaN(d.getTime()) ? undefined : d
}

export function todayString(): string {
  const now = new Date()
  return formatIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

export async function promptText(label: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stderr })
  return new Promise<string>((resolve) => {
    rl.question(label, (answer: string) => {
      rl.close()
      resolve(answer.trim())
    })
  })
}

export async function promptSecret(label: string): Promise<string> {
  process.stderr.write(label)
  const rl = createInterface({
    input: process.stdin,
    output: process.stderr,
    terminal: true,
  })
  return new Promise<string>((resolve) => {
    rl.on("line", (line: string) => {
      process.stderr.write("\n")
      rl.close()
      resolve(line.trim())
    })
  })
}

export async function promptConfirm(label: string): Promise<boolean> {
  const answer = await promptText(`${label} (y/N) `)
  return answer.toLowerCase() === "y" || answer.toLowerCase() === "yes"
}
