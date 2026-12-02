import { describe, expect, test } from "bun:test"
import path from "path"
import { parse } from "../src/highlights"

describe("highlights", () => {
  const section = async (version: string) => {
    const changelog = await Bun.file(path.resolve(import.meta.dir, "../../../CHANGELOG.md")).text()
    return changelog.split(new RegExp(`^## v${version.replaceAll(".", "\\.")} .*$`, "m"))[1].split(/^## /m)[0]
  }

  test("parses the Loophole v1.2.4 release notes", async () => {
    const result = parse(await section("1.2.4"))

    expect(result.problems).toEqual([])
    expect(result.items.map((item) => item.title)).toEqual([
      "MIT license and README on npm",
      "Working `/changelog`",
      "New `changelog` command",
      "Upgrade shows what's new",
      "Startup banner once per version",
    ])
    expect(result.items[2].body).toBe(
      "Run `loophole-cli changelog [version]` to read release notes in the terminal. Add `--latest` for the newest release or `--json` for scripts.",
    )
  })

  test("every Loophole release with a Highlights section parses cleanly", async () => {
    for (const version of ["1.2.4", "1.2.3", "1.1.9"]) {
      const result = parse(await section(version))
      expect(result.problems).toEqual([])
      expect(result.items.length).toBeGreaterThan(0)
      for (const item of result.items) {
        expect(item.title.length).toBeLessThanOrEqual(60)
        expect(item.body.length).toBeLessThanOrEqual(300)
      }
    }
  })

  test("parses the Loophole bullet format", () => {
    const result = parse(
      "### Highlights\n\n- **`loophole-cli doctor`**: Check the install in one pass. Add `--json` for scripts.\n- **Plain title**: One sentence.\n",
    )
    expect(result).toEqual({
      items: [
        { title: "`loophole-cli doctor`", body: "Check the install in one pass. Add `--json` for scripts." },
        { title: "Plain title", body: "One sentence." },
      ],
      problems: [],
    })
  })

  test("skips a bullet that has only a bold title", () => {
    const result = parse("### Highlights\n\n- **CLI version 1.2.3.**\n- **Good**: Works.\n")
    expect(result.items).toEqual([{ title: "Good", body: "Works." }])
    expect(result.problems).toHaveLength(1)
  })

  test("joins wrapped lines and drops multiple trailing links", () => {
    const result = parse(
      [
        "### Highlights",
        "",
        "- **Reopen Closed Tabs:** Right-click the new-session button to bring back a session you closed by",
        "  mistake. ([#123](https://github.com/anomalyco/opencode/pull/123), [#124](https://github.com/anomalyco/opencode/pull/124))",
        "* **Faster [Search](https://example.com)**: Results now stream in.",
        "",
        "### Core",
        "",
        "- **Not a Highlight**: Ignored.",
      ].join("\n"),
    )

    expect(result).toEqual({
      items: [
        {
          title: "Reopen Closed Tabs",
          body: "Right-click the new-session button to bring back a session you closed by mistake.",
        },
        { title: "Faster Search", body: "Results now stream in." },
      ],
      problems: [],
    })
  })

  test("returns nothing without a Highlights section", () => {
    expect(parse("### Core\n\n- Fixed a bug.")).toEqual({ items: [], problems: [] })
  })

  test("reports malformed highlights instead of failing", () => {
    const result = parse("### Highlights\n\n- Plain bullet without a title.\n")
    expect(result.items).toEqual([])
    expect(result.problems).toHaveLength(2)
  })

  test("limits the number and length of highlights", () => {
    const result = parse(
      [
        "### Highlights",
        ...Array.from({ length: 7 }, (_, index) => `- **Item ${index}**: ${"word ".repeat(100)}`),
      ].join("\n"),
    )

    expect(result.items).toHaveLength(5)
    expect(result.items[0].body.length).toBeLessThanOrEqual(300)
    expect(result.items[0].body.endsWith("…")).toBe(true)
    expect(result.problems).toEqual(["Kept the first 5 of 7 highlights"])
  })
})
