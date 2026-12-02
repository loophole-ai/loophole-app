/**
 * Release notes for the Loophole CLI.
 *
 * Notes come from the GitHub releases of loophole-ai/cli (tag `v<version>`). forge builds those release notes from
 * CHANGELOG.md. Everything here is best effort: a slow network, a missing release or GitHub's unauthenticated rate limit
 * (60 requests per hour) never throws. Release builds embed the notes of their newest versions (CHANGELOG.md), and those
 * are answered without any request at all. Requests to GitHub are authenticated when GITHUB_TOKEN or GH_TOKEN is set (5000 per
 * hour), and a rate-limit pause is saved to disk so separate CLI runs respect it too. The caller always gets a result, and falls back to the highlights embedded in
 * the build, then to a short friendly message.
 */

import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { Global } from "@opencode/util/global"
import { OPENCODE_HIGHLIGHTS, OPENCODE_HISTORY, OPENCODE_VERSION } from "../version"

export const RELEASES_URL = "https://github.com/loophole-ai/cli/releases"
export const FALLBACK_MESSAGE = `Could not load release notes. See ${RELEASES_URL}`

const API = "https://api.github.com/repos/loophole-ai/cli/releases"
const TIMEOUT_MS = 4_000
const VERSION_TTL_MS = 24 * 60 * 60 * 1000
const LATEST_TTL_MS = 10 * 60 * 1000
const MIN_PAUSE_MS = 60 * 1000
const DEFAULT_PAUSE_MS = 10 * 60 * 1000
const MAX_PAUSE_MS = 60 * 60 * 1000
const MAX_LINES = 18
const MAX_CHARS = 1_600

export type FetchFailure = "not-found" | "rate-limited" | "timeout" | "offline" | "error"

export type Fetched =
  | { readonly ok: true; readonly version: string; readonly name: string; readonly body: string; readonly cached: boolean }
  | { readonly ok: false; readonly reason: FetchFailure }

export interface HistoryEntry {
  readonly version: string
  /** Markdown of the CHANGELOG.md section, without its `## v<version>` heading. */
  readonly notes: string
}

export interface Notes {
  /** Version the notes are for; empty when nothing could be loaded. */
  readonly version: string
  /** Plain text, already shortened for the status area. */
  readonly text: string
  readonly source: "github" | "embedded" | "none"
}

export interface Options {
  readonly fetch?: typeof fetch
  readonly timeoutMs?: number
  /** Directory of the disk cache. Pass `null` to disable it (tests). */
  readonly cacheDir?: string | null
  readonly now?: () => number
  /** GitHub token. Defaults to GITHUB_TOKEN or GH_TOKEN. Pass `null` to send requests without one (tests). */
  readonly token?: string | null
  /** Notes embedded in the build, newest first. Defaults to the ones this build carries. */
  readonly history?: readonly HistoryEntry[]
}

type CacheEntry = { readonly version: string; readonly name: string; readonly body: string; readonly savedAt: number }

const memory = new Map<string, CacheEntry>()
let blockedUntil = 0

/** Forgets the in-memory cache and the rate-limit pause. Used by tests. */
export function reset() {
  memory.clear()
  blockedUntil = 0
}

/** Accepts `1.2.3` or `v1.2.3`. Returns undefined for anything that is not a plain version. */
export function normalize(value: string): string | undefined {
  const version = value.trim().replace(/^v/i, "")
  return /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version) ? version : undefined
}

function cacheFile(options: Options, key: string): string | undefined {
  if (options.cacheDir === null) return undefined
  return join(options.cacheDir ?? join(Global.Path.cache, "release-notes"), `${key}.json`)
}

function readCache(options: Options, key: string): CacheEntry | undefined {
  const hit = memory.get(key)
  if (hit) return hit
  const file = cacheFile(options, key)
  if (!file) return undefined
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, "utf8"))
    if (typeof parsed !== "object" || parsed === null) return undefined
    const item = parsed as Record<string, unknown>
    if (
      typeof item.version !== "string" ||
      typeof item.name !== "string" ||
      typeof item.body !== "string" ||
      typeof item.savedAt !== "number"
    )
      return undefined
    const entry = { version: item.version, name: item.name, body: item.body, savedAt: item.savedAt }
    memory.set(key, entry)
    return entry
  } catch {
    return undefined
  }
}

function writeCache(options: Options, key: string, entry: CacheEntry) {
  memory.set(key, entry)
  const file = cacheFile(options, key)
  if (!file) return
  try {
    mkdirSync(dirname(file), { recursive: true })
    const temp = `${file}.tmp`
    writeFileSync(temp, JSON.stringify(entry), "utf8")
    renameSync(temp, file)
  } catch {
    // The cache is a convenience. Never fail because it cannot be saved.
  }
}

function blockFile(options: Options): string | undefined {
  if (options.cacheDir === null) return undefined
  return join(options.cacheDir ?? join(Global.Path.cache, "release-notes"), "rate-limit.json")
}

/** When requests may resume. Looks at memory first, then at the pause saved by an earlier CLI run. */
function readBlockedUntil(options: Options): number {
  if (blockedUntil > 0) return blockedUntil
  const file = blockFile(options)
  if (!file) return 0
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, "utf8"))
    const until = typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>).until : undefined
    if (typeof until === "number" && Number.isFinite(until)) {
      blockedUntil = until
      return until
    }
  } catch {
    // No saved pause, or an unreadable one. Either way there is nothing to respect.
  }
  return 0
}

function writeBlockedUntil(options: Options, until: number) {
  blockedUntil = until
  const file = blockFile(options)
  if (!file) return
  try {
    mkdirSync(dirname(file), { recursive: true })
    const temp = `${file}.tmp`
    writeFileSync(temp, JSON.stringify({ until }), "utf8")
    renameSync(temp, file)
  } catch {
    // Saving the pause is a convenience. Never fail because it cannot be saved.
  }
}

/**
 * How long to stay away from GitHub after this response, or undefined when the response is not a rate limit.
 * Covers the primary limit (429, or 403 with no requests remaining) and the secondary limit (403 or 429 with
 * `retry-after`). The pause is kept between one minute and one hour.
 */
function rateLimitPause(response: Response, now: number): number | undefined {
  const retryAfter = Number(response.headers.get("retry-after"))
  const hasRetryAfter = response.headers.has("retry-after") && Number.isFinite(retryAfter) && retryAfter >= 0
  const remaining = response.headers.get("x-ratelimit-remaining")
  if (response.status !== 429 && remaining !== "0" && !hasRetryAfter) return undefined
  const reset = Number(response.headers.get("x-ratelimit-reset"))
  const wait = hasRetryAfter
    ? retryAfter * 1000
    : Number.isFinite(reset) && reset > 0
      ? reset * 1000 - now
      : DEFAULT_PAUSE_MS
  return Math.min(Math.max(wait, MIN_PAUSE_MS), MAX_PAUSE_MS)
}

/**
 * Fetches the GitHub release for one version, or the newest release when `version` is "latest".
 * Fresh cache entries are used without touching the network. When the network fails, an old cache entry is still better
 * than nothing and is returned.
 */
export async function fetchRelease(version: string | "latest", options: Options = {}): Promise<Fetched> {
  const now = options.now ?? Date.now
  const wanted = version === "latest" ? "latest" : normalize(version)
  if (!wanted) return { ok: false, reason: "not-found" }
  const key = wanted === "latest" ? "latest" : `v${wanted}`
  const cached = readCache(options, key)
  const fresh = cached && now() - cached.savedAt < (wanted === "latest" ? LATEST_TTL_MS : VERSION_TTL_MS)
  if (cached && fresh) return { ok: true, version: cached.version, name: cached.name, body: cached.body, cached: true }

  const stale = (reason: FetchFailure): Fetched =>
    cached
      ? { ok: true, version: cached.version, name: cached.name, body: cached.body, cached: true }
      : { ok: false, reason }

  if (now() < readBlockedUntil(options)) return stale("rate-limited")

  const request = options.fetch ?? fetch
  const url = wanted === "latest" ? `${API}/latest` : `${API}/tags/v${wanted}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? TIMEOUT_MS)
  try {
    const token = options.token === undefined ? process.env.GITHUB_TOKEN || process.env.GH_TOKEN : options.token
    const send = (auth: string | null | undefined) =>
      request(url, {
        signal: controller.signal,
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": `loophole-cli/${OPENCODE_VERSION}`,
          ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
        },
      })
    let response = await send(token)
    // A stale or revoked token must not break the changelog: try again without it.
    if (response.status === 401 && token) response = await send(undefined)
    if (response.status === 404) return { ok: false, reason: "not-found" }
    if (response.status === 403 || response.status === 429) {
      const pause = rateLimitPause(response, now())
      if (pause === undefined) return stale("error")
      // Stay away from GitHub until the limit resets, so we do not hammer it. Saved to disk for the next run.
      writeBlockedUntil(options, now() + pause)
      return stale("rate-limited")
    }
    if (!response.ok) return stale("error")
    const json: unknown = await response.json()
    if (typeof json !== "object" || json === null) return stale("error")
    const release = json as Record<string, unknown>
    const tag = typeof release.tag_name === "string" ? normalize(release.tag_name) : undefined
    const body = typeof release.body === "string" ? release.body : ""
    if (!tag) return stale("error")
    const name = typeof release.name === "string" ? release.name : `Loophole CLI v${tag}`
    const entry = { version: tag, name, body, savedAt: now() }
    writeCache(options, key, entry)
    if (wanted === "latest") writeCache(options, `v${tag}`, entry)
    return { ok: true, version: tag, name, body, cached: false }
  } catch (error) {
    const aborted = error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")
    return stale(aborted ? "timeout" : "offline")
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Turns release notes Markdown into short plain text. The install and platform sections that forge appends to every
 * release are dropped. Output is limited to the status area size.
 */
export function toPlainText(markdown: string, limit: { readonly lines?: number; readonly chars?: number } = {}): string {
  const maxLines = limit.lines ?? MAX_LINES
  const maxChars = limit.chars ?? MAX_CHARS
  const source = markdown.replace(/\r\n/g, "\n")
  const cut = source.search(/^###\s+(Install|Platforms)\b/im)
  const lines = (cut === -1 ? source : source.slice(0, cut))
    .split("\n")
    .map((line) =>
      line
        .replace(/^#{1,6}\s+/, "")
        .replace(/^\s*[-*]\s+/, "• ")
        .replace(/\*\*(.+?)\*\*/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/\s+$/, ""),
    )
  // Drop the "## Loophole CLI v1.x" title that forge adds, then squeeze blank runs.
  const body = lines
    .filter((line, index) => !(index === 0 && /^Loophole CLI v?\d/i.test(line)))
    .reduce<string[]>((result, line) => {
      if (line === "" && (result.length === 0 || result[result.length - 1] === "")) return result
      result.push(line)
      return result
    }, [])
  while (body[body.length - 1] === "") body.pop()
  let text = body.slice(0, maxLines).join("\n")
  let truncated = body.length > maxLines
  if (text.length > maxChars) {
    text = text.slice(0, maxChars - 1).trimEnd()
    truncated = true
  }
  return truncated ? `${text}…\nMore: ${RELEASES_URL}` : text
}

/** Plain text for the highlights embedded in this build. Empty when the build has none. */
export function embeddedText(): string {
  return OPENCODE_HIGHLIGHTS.map((item) => `• ${item.title}: ${item.body}`).join("\n")
}

/**
 * What to show for a version. Order: the notes embedded in this build for that version (no request), then the GitHub
 * release, then, when GitHub cannot be reached, the newest embedded notes or the highlights of this build (only for the
 * version this build is), then a short friendly message. Never throws.
 *
 * "latest" always asks GitHub first, because the newest release can be newer than this build.
 */
export async function load(input: { readonly version: string | "latest"; readonly current?: string }, options: Options = {}): Promise<Notes> {
  const current = input.current ?? OPENCODE_VERSION
  const history = options.history ?? OPENCODE_HISTORY
  const wanted = input.version === "latest" ? undefined : normalize(input.version)

  const known = wanted ? history.find((entry) => normalize(entry.version) === wanted) : undefined
  const embedded = known ? toPlainText(known.notes) : ""
  if (wanted && embedded) return { version: wanted, text: embedded, source: "embedded" }

  const fetched = await fetchRelease(input.version, options).catch((): Fetched => ({ ok: false, reason: "error" }))
  if (fetched.ok) {
    const text = toPlainText(fetched.body)
    if (text) return { version: fetched.version, text, source: "github" }
  }
  if (input.version === "latest" && !fetched.ok) {
    const newest = history.find((entry) => normalize(entry.version) && toPlainText(entry.notes))
    if (newest) return { version: normalize(newest.version) ?? newest.version, text: toPlainText(newest.notes), source: "embedded" }
  }
  if (wanted === normalize(current) || (input.version === "latest" && !fetched.ok)) {
    const text = embeddedText()
    if (text) return { version: normalize(current) ?? current, text: toPlainText(text), source: "embedded" }
  }
  return { version: wanted ?? "", text: FALLBACK_MESSAGE, source: "none" }
}
