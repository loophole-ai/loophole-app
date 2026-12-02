import { Effect, Option } from "effect"
import { EOL } from "node:os"
import { Commands } from "../commands"
import { Runtime } from "../../framework/runtime"
import * as ReleaseNotes from "../../services/release-notes"
import { OPENCODE_VERSION } from "../../version"

export default Runtime.handler(
  Commands.commands.changelog,
  Effect.fn("cli.changelog")(function* (input) {
    const given = Option.getOrUndefined(input.version)
    const wanted = input.latest ? "latest" : given === undefined ? OPENCODE_VERSION : ReleaseNotes.normalize(given)
    if (!wanted) {
      process.stderr.write(`Invalid version: ${given}. Use for example 1.2.3 or --latest.${EOL}`)
      process.exitCode = 1
      return
    }
    // load never throws; a failed fetch falls back to embedded highlights or a friendly message.
    const notes = yield* Effect.promise(() => ReleaseNotes.load({ version: wanted }))
    if (input.json) {
      process.stdout.write(JSON.stringify(notes, null, 2) + EOL)
      return
    }
    process.stdout.write(`Loophole ${notes.version || wanted}${EOL}${EOL}${notes.text}${EOL}`)
  }),
)
