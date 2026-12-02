import { afterEach, describe, expect, test } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { FALLBACK_MESSAGE, fetchRelease, load, normalize, reset, toPlainText } from "./release-notes"

const release = (tag: string, body: string) =>
  new Response(JSON.stringify({ tag_name: tag, name: `Loophole CLI ${tag}`, body }), { status: 200 })

const notes = ["## Loophole CLI v1.2.4", "", "### Highlights", "", "- **Working changelog**: See what changed.", "", "### Install", "", "npm i -g x"].join("\n")

afterEach(() => reset())

describe("release notes", () => {
  test("normalizes versions", () => {
    expect(normalize("v1.2.3")).toBe("1.2.3")
    expect(normalize("1.2.3-beta.1")).toBe("1.2.3-beta.1")
    expect(normalize("latest")).toBeUndefined()
    expect(normalize("../etc")).toBeUndefined()
  })

  test("fetches a release and hides install sections", async () => {
    const urls: string[] = []
    const result = await load(
      { version: "1.2.4", current: "1.2.4" },
      { cacheDir: null, fetch: (async (url: string) => (urls.push(url), release("v1.2.4", notes))) as unknown as typeof fetch },
    )
    expect(urls).toEqual(["https://api.github.com/repos/loophole-ai/cli/releases/tags/v1.2.4"])
    expect(result.source).toBe("github")
    expect(result.version).toBe("1.2.4")
    expect(result.text).toContain("Highlights")
    expect(result.text).toContain("• Working changelog: See what changed.")
    expect(result.text).not.toContain("npm i -g")
  })

  test("uses the memory cache for the second call", async () => {
    let calls = 0
    const fetcher = (async () => (calls++, release("v1.2.4", notes))) as unknown as typeof fetch
    await fetchRelease("1.2.4", { cacheDir: null, fetch: fetcher })
    const again = await fetchRelease("1.2.4", { cacheDir: null, fetch: fetcher })
    expect(calls).toBe(1)
    expect(again.ok && again.cached).toBe(true)
  })

  test("uses the disk cache across restarts", async () => {
    const dir = mkdtempSync(join(tmpdir(), "loophole-notes-"))
    try {
      let calls = 0
      const fetcher = (async () => (calls++, release("v1.2.4", notes))) as unknown as typeof fetch
      await fetchRelease("1.2.4", { cacheDir: dir, fetch: fetcher })
      reset()
      const again = await fetchRelease("1.2.4", { cacheDir: dir, fetch: fetcher })
      expect(calls).toBe(1)
      expect(again.ok).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test("404 gives not-found and the friendly message", async () => {
    const fetcher = (async () => new Response("{}", { status: 404 })) as unknown as typeof fetch
    expect(await fetchRelease("9.9.9", { cacheDir: null, fetch: fetcher })).toEqual({ ok: false, reason: "not-found" })
    const result = await load({ version: "9.9.9", current: "1.2.4" }, { cacheDir: null, fetch: fetcher })
    expect(result).toEqual({ version: "9.9.9", text: FALLBACK_MESSAGE, source: "none" })
  })

  test("times out without throwing", async () => {
    const fetcher = ((_: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })))
      })) as unknown as typeof fetch
    const result = await fetchRelease("1.2.4", { cacheDir: null, fetch: fetcher, timeoutMs: 20 })
    expect(result).toEqual({ ok: false, reason: "timeout" })
  })

  test("offline gives offline", async () => {
    const fetcher = (async () => {
      throw new TypeError("fetch failed")
    }) as unknown as typeof fetch
    expect(await fetchRelease("1.2.4", { cacheDir: null, fetch: fetcher })).toEqual({ ok: false, reason: "offline" })
  })

  test("rate limit pauses further requests", async () => {
    let calls = 0
    const fetcher = (async () => {
      calls++
      return new Response("{}", { status: 403, headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 600) } })
    }) as unknown as typeof fetch
    expect(await fetchRelease("1.2.4", { cacheDir: null, fetch: fetcher })).toEqual({ ok: false, reason: "rate-limited" })
    expect(await fetchRelease("1.2.3", { cacheDir: null, fetch: fetcher })).toEqual({ ok: false, reason: "rate-limited" })
    expect(calls).toBe(1)
  })

  test("a plain 403 is an error, not a rate limit", async () => {
    const fetcher = (async () => new Response("{}", { status: 403 })) as unknown as typeof fetch
    expect(await fetchRelease("1.2.4", { cacheDir: null, fetch: fetcher })).toEqual({ ok: false, reason: "error" })
  })

  test("rejects bad versions without a request", async () => {
    let calls = 0
    const fetcher = (async () => (calls++, release("v1.0.0", ""))) as unknown as typeof fetch
    expect(await fetchRelease("../../x", { cacheDir: null, fetch: fetcher })).toEqual({ ok: false, reason: "not-found" })
    expect(calls).toBe(0)
  })

  test("shortens long notes", () => {
    const long = Array.from({ length: 60 }, (_, i) => `- line ${i}`).join("\n")
    const text = toPlainText(long)
    expect(text.split("\n").length).toBeLessThanOrEqual(20)
    expect(text).toContain("More: https://github.com/loophole-ai/cli/releases")
  })
})
