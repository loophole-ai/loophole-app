import { readFileSync } from "node:fs"

export type HistoryEntry = { version: string; notes: string }

const LIMIT = { versions: 20, chars: 3_000 }

/**
 * Splits CHANGELOG.md into one entry per `## v<version>` section, newest first as written in the file. The heading
 * itself is dropped; `notes` is the Markdown below it, trimmed. Headings inside code fences are ignored, and a version
 * that appears twice keeps only its first section.
 */
export function parse(markdown: string): HistoryEntry[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n")
  const state = lines.reduce(
    (state, line) => {
      if (line.trim().startsWith("```")) return { ...state, fenced: !state.fenced, current: add(state, line) }
      const heading = state.fenced ? undefined : line.match(/^##\s+v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)(?:\s|$)/)
      if (heading) return { ...state, current: { version: heading[1], lines: [] as string[] }, done: finish(state) }
      // Any other h2 ends the section, so text under e.g. `## Unreleased` never leaks into the version above it.
      if (!state.fenced && /^##\s/.test(line)) return { ...state, current: undefined, done: finish(state) }
      return { ...state, current: add(state, line) }
    },
    {
      fenced: false,
      current: undefined as { version: string; lines: string[] } | undefined,
      done: [] as { version: string; lines: string[] }[],
    },
  )
  const all = [...finish(state)].filter(
    (entry, index, list) => list.findIndex((e) => e.version === entry.version) === index,
  )
  return all
    .map((entry) => ({ version: entry.version, notes: entry.lines.join("\n").trim() }))
    .filter((entry) => entry.notes)
}

function add(state: { current?: { version: string; lines: string[] } }, line: string) {
  return state.current && { ...state.current, lines: [...state.current.lines, line] }
}

function finish(state: {
  current?: { version: string; lines: string[] }
  done: { version: string; lines: string[] }[]
}) {
  return state.current ? [...state.done, state.current] : state.done
}

function shorten(notes: string) {
  if (notes.length <= LIMIT.chars) return notes
  const cut = notes.slice(0, LIMIT.chars)
  const newline = cut.lastIndexOf("\n")
  return (newline > LIMIT.chars / 2 ? cut.slice(0, newline) : cut).trimEnd()
}

/**
 * Returns the JSON a release build embeds as `OPENCODE_RELEASE_HISTORY`: the newest versions of CHANGELOG.md with their
 * notes, so `/changelog` works offline and without calling GitHub. Never throws; a missing or malformed file just means
 * the build embeds nothing and the CLI keeps fetching notes from GitHub.
 */
export function embed(markdown: string | undefined) {
  if (!markdown?.trim()) return
  const entries = parse(markdown)
    .slice(0, LIMIT.versions)
    .map((entry) => ({ version: entry.version, notes: shorten(entry.notes) }))
  if (!entries.length) {
    console.warn("release history: CHANGELOG.md has no `## v<version>` sections")
    return
  }
  return JSON.stringify(entries)
}

/** Reads CHANGELOG.md from `file` and embeds it. Warns and returns undefined when the file cannot be read. */
export function embedFile(file: string) {
  try {
    return embed(readFileSync(file, "utf8"))
  } catch (error) {
    console.warn(`release history: could not read ${file}: ${error instanceof Error ? error.message : String(error)}`)
    return
  }
}
