import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { embed, embedFile, parse } from "../src/changelog"

const sample = [
  "# Changelog",
  "",
  "Intro text.",
  "",
  "## v1.2.4 — 2026-12-02",
  "",
  "### Highlights",
  "",
  "- **One**: First thing.",
  "",
  "## v1.2.3",
  "",
  "- Older fix.",
  "",
].join("\n")

describe("changelog parse", () => {
  test("splits sections by version and drops the heading and the intro", () => {
    expect(parse(sample)).toEqual([
      { version: "1.2.4", notes: "### Highlights\n\n- **One**: First thing." },
      { version: "1.2.3", notes: "- Older fix." },
    ])
  })

  test("ignores headings inside code fences", () => {
    const text = ["## v1.0.0", "", "```md", "## v9.9.9", "```", "", "done"].join("\n")
    expect(parse(text).map((entry) => entry.version)).toEqual(["1.0.0"])
    expect(parse(text)[0].notes).toContain("## v9.9.9")
  })

  test("another h2 ends a section", () => {
    const text = ["## v1.0.0", "", "- a", "", "## Unreleased", "", "- not shipped"].join("\n")
    expect(parse(text)).toEqual([{ version: "1.0.0", notes: "- a" }])
  })

  test("keeps the first of a duplicated version and skips empty sections", () => {
    const text = ["## v1.0.0", "- first", "## v1.0.0", "- second", "## v0.9.0", "## v0.8.0", "- x"].join("\n")
    expect(parse(text)).toEqual([
      { version: "1.0.0", notes: "- first" },
      { version: "0.8.0", notes: "- x" },
    ])
  })

  test("accepts pre-release versions and CRLF", () => {
    expect(parse("## v1.3.0-beta.1\r\n\r\n- b\r\n").map((entry) => entry.version)).toEqual(["1.3.0-beta.1"])
  })

  test("h3 headings are not versions", () => {
    expect(parse("### v1.0.0\n- a")).toEqual([])
  })
})

describe("changelog embed", () => {
  test("embeds the newest versions as JSON", () => {
    const entries = JSON.parse(embed(sample)!)
    expect(entries.map((entry: { version: string }) => entry.version)).toEqual(["1.2.4", "1.2.3"])
  })

  test("keeps only the newest 20 versions and shortens long notes at a line", () => {
    const long = Array.from({ length: 400 }, (_, i) => `- item ${i}`).join("\n")
    const text = Array.from({ length: 30 }, (_, i) => `## v1.0.${30 - i}\n\n${long}`).join("\n\n")
    const entries = JSON.parse(embed(text)!)
    expect(entries).toHaveLength(20)
    expect(entries[0].version).toBe("1.0.30")
    expect(entries[0].notes.length).toBeLessThanOrEqual(3_000)
    expect(entries[0].notes.endsWith("\n")).toBe(false)
    expect(/- item \d+$/.test(entries[0].notes)).toBe(true)
  })

  test("returns nothing for empty or version-less input", () => {
    expect(embed(undefined)).toBeUndefined()
    expect(embed("  ")).toBeUndefined()
    expect(embed("# Changelog\n\nNothing yet.")).toBeUndefined()
  })

  test("a missing file never throws", () => {
    expect(embedFile("/definitely/not/here/CHANGELOG.md")).toBeUndefined()
  })

  test("the repository CHANGELOG.md embeds and starts with the newest release", () => {
    const file = join(import.meta.dir, "..", "..", "..", "CHANGELOG.md")
    const markdown = readFileSync(file, "utf8")
    const entries = JSON.parse(embedFile(file)!)
    const newest = markdown.match(/^##\s+v(\d+\.\d+\.\d+)/m)![1]
    expect(entries[0].version).toBe(newest)
    expect(entries[0].notes).toContain("Highlights")
  })
})
