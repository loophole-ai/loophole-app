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

  test("the rate-limit pause survives a restart", async () => {
    const dir = mkdtempSync(join(tmpdir(), "loophole-notes-"))
    try {
      let calls = 0
      const fetcher = (async () => {
        calls++
        return new Response("{}", { status: 429, headers: { "retry-after": "300" } })
      }) as unknown as typeof fetch
      expect(await fetchRelease("1.2.4", { cacheDir: dir, fetch: fetcher, token: null })).toEqual({ ok: false, reason: "rate-limited" })
      reset()
      expect(await fetchRelease("1.2.3", { cacheDir: dir, fetch: fetcher, token: null })).toEqual({ ok: false, reason: "rate-limited" })
      expect(calls).toBe(1)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test("a 403 with retry-after is a secondary rate limit", async () => {
    let calls = 0
    const fetcher = (async () => (calls++, new Response("{}", { status: 403, headers: { "retry-after": "120" } }))) as unknown as typeof fetch
    expect(await fetchRelease("1.2.4", { cacheDir: null, fetch: fetcher, token: null })).toEqual({ ok: false, reason: "rate-limited" })
    expect(await fetchRelease("1.2.3", { cacheDir: null, fetch: fetcher, token: null })).toEqual({ ok: false, reason: "rate-limited" })
    expect(calls).toBe(1)
  })

  test("a reset time in the past still pauses for at least a minute", async () => {
    let calls = 0
    const fetcher = (async () =>
      (calls++,
      new Response("{}", { status: 403, headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1" } }))) as unknown as typeof fetch
    await fetchRelease("1.2.4", { cacheDir: null, fetch: fetcher, token: null })
    await fetchRelease("1.2.3", { cacheDir: null, fetch: fetcher, token: null })
    expect(calls).toBe(1)
  })

  test("sends the token when there is one", async () => {
    const seen: Array<Record<string, string>> = []
    const fetcher = (async (_: string, init?: RequestInit) => (seen.push(init?.headers as Record<string, string>), release("v1.2.4", notes))) as unknown as typeof fetch
    await fetchRelease("1.2.4", { cacheDir: null, fetch: fetcher, token: "abc" })
    expect(seen[0].Authorization).toBe("Bearer abc")
  })

  test("sends no Authorization header without a token", async () => {
    const seen: Array<Record<string, string>> = []
    const fetcher = (async (_: string, init?: RequestInit) => (seen.push(init?.headers as Record<string, string>), release("v1.2.4", notes))) as unknown as typeof fetch
    await fetchRelease("1.2.4", { cacheDir: null, fetch: fetcher, token: null })
    expect(seen[0].Authorization).toBeUndefined()
  })

  test("a rejected token falls back to an unauthenticated request", async () => {
    const auth: Array<string | undefined> = []
    const fetcher = (async (_: string, init?: RequestInit) => {
      const header = (init?.headers as Record<string, string>).Authorization
      auth.push(header)
      return header ? new Response("{}", { status: 401 }) : release("v1.2.4", notes)
    }) as unknown as typeof fetch
    const result = await fetchRelease("1.2.4", { cacheDir: null, fetch: fetcher, token: "bad" })
    expect(result.ok).toBe(true)
    expect(auth).toEqual(["Bearer bad", undefined])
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

describe("embedded release notes", () => {
  const history = [
    { version: "1.2.4", notes: "### Highlights\n\n- **Working changelog**: See what changed.\n\n#### Bug fixes\n\n- Fixed it." },
    { version: "1.2.3", notes: "- Older fix." },
  ]
  const never = (async () => {
    throw new Error("the network must not be used")
  }) as unknown as typeof fetch

  test("a version in the build is answered without any request", async () => {
    const result = await load({ version: "1.2.3", current: "1.2.4" }, { cacheDir: null, fetch: never, token: null, history })
    expect(result).toEqual({ version: "1.2.3", text: "• Older fix.", source: "embedded" })
  })

  test("accepts a v prefix and turns the Markdown into plain text", async () => {
    const result = await load({ version: "v1.2.4", current: "1.2.4" }, { cacheDir: null, fetch: never, token: null, history })
    expect(result.source).toBe("embedded")
    expect(result.version).toBe("1.2.4")
    expect(result.text).toContain("• Working changelog: See what changed.")
    expect(result.text).not.toContain("**")
    expect(result.text).not.toContain("###")
  })

  test("a version that is not in the build still comes from GitHub", async () => {
    const urls: string[] = []
    const fetcher = (async (url: string) => (urls.push(url), release("v1.1.0", "- From GitHub."))) as unknown as typeof fetch
    const result = await load({ version: "1.1.0", current: "1.2.4" }, { cacheDir: null, fetch: fetcher, token: null, history })
    expect(urls).toEqual(["https://api.github.com/repos/loophole-ai/cli/releases/tags/v1.1.0"])
    expect(result).toEqual({ version: "1.1.0", text: "• From GitHub.", source: "github" })
  })

  test("a rate-limited GitHub does not matter for a version in the build", async () => {
    const limited = (async () => new Response("{}", { status: 429, headers: { "retry-after": "600" } })) as unknown as typeof fetch
    await fetchRelease("9.9.9", { cacheDir: null, fetch: limited, token: null })
    const result = await load({ version: "1.2.4", current: "1.2.4" }, { cacheDir: null, fetch: limited, token: null, history })
    expect(result.source).toBe("embedded")
  })

  test("latest asks GitHub first, because it can be newer than the build", async () => {
    const fetcher = (async () => release("v1.3.0", "- Brand new.")) as unknown as typeof fetch
    const result = await load({ version: "latest", current: "1.2.4" }, { cacheDir: null, fetch: fetcher, token: null, history })
    expect(result).toEqual({ version: "1.3.0", text: "• Brand new.", source: "github" })
  })

  test("latest falls back to the newest notes in the build when GitHub fails", async () => {
    const offline = (async () => {
      throw new TypeError("fetch failed")
    }) as unknown as typeof fetch
    const result = await load({ version: "latest", current: "1.2.4" }, { cacheDir: null, fetch: offline, token: null, history })
    expect(result.source).toBe("embedded")
    expect(result.version).toBe("1.2.4")
    expect(result.text).toContain("Working changelog")
  })

  test("an unknown version offline still gives the friendly message", async () => {
    const offline = (async () => {
      throw new TypeError("fetch failed")
    }) as unknown as typeof fetch
    const result = await load({ version: "0.0.1", current: "1.2.4" }, { cacheDir: null, fetch: offline, token: null, history })
    expect(result).toEqual({ version: "0.0.1", text: FALLBACK_MESSAGE, source: "none" })
  })

  test("a build without embedded notes behaves as before", async () => {
    const fetcher = (async () => release("v1.2.4", notes)) as unknown as typeof fetch
    const result = await load({ version: "1.2.4", current: "1.2.4" }, { cacheDir: null, fetch: fetcher, token: null, history: [] })
    expect(result.source).toBe("github")
  })
})
