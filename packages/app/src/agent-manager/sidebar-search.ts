import type { SectionState } from "./types"
import type { Activity } from "./utils/session-activity"

export type SidebarSearchState = Activity

type SearchItem = {
  key: string
  projectId?: string
  title: string
  meta: string[]
  search: string
  updatedAt: string
  state: SidebarSearchState
  busy?: boolean
  visible: boolean
  section?: SectionState
}

export type SidebarSearchItem =
  | (SearchItem & {
      kind: "local"
      group: "contexts"
      count: number
    })
  | (SearchItem & {
      kind: "worktree"
      group: "contexts"
      worktreeId: string
      count: number
    })
  | (SearchItem & {
      kind: "session"
      group: "sessions"
      sessionId: string
      location: "local" | "worktree"
      worktreeId?: string
    })
