export type WorktreeErrorCode =
  | "git_not_found"
  | "not_git_repo"
  | "lfs_missing"
  | "no_commits"
  | "worktree_missing"
  | "worktree_unregistered"
  | "git_timeout"

export interface BaseUpdateRequest {
  type: "agentManager.updateFromBase"
  projectId?: string
  worktreeId: string
  sessionId?: string
  model?: { providerID: string; modelID: string }
  variant?: string
  agent?: string
}

export interface TerminalFont {
  fontFamily: string
  fontSize: number
}

/** Where the terminal button / Focus Terminal shortcut opens a terminal. */
export type TerminalDestination = "external" | "agentManager"

/** Where a terminal lives: main tab strip or right-side inspector panel. */
export type TerminalPlacement = "tab" | "side"

// Worktree state types
export interface WorktreeState {
  id: string
  branch: string
  path: string
  /** Bare branch name (e.g. "main"), without remote prefix. */
  parentBranch: string
  /** Remote name (e.g. "origin"). */
  remote?: string
  createdAt: string
  /** Shared identifier for worktrees created together via multi-version mode. */
  groupId?: string
  /** User-provided display name for the worktree. */
  label?: string
  /** Cached PR number for instant badge display on reload. */
  prNumber?: number
  /** Cached PR URL for instant badge display on reload. */
  prUrl?: string
  /** Cached PR state for correct badge color on reload (open/merged/closed/draft). */
  prState?: string
  /** Section this worktree belongs to, or undefined for ungrouped. */
  sectionId?: string
  /** Pinned worktrees show at the top of the sidebar, above sections. */
  pinned?: boolean
}

export interface SectionState {
  id: string
  name: string
  /** Color label (e.g. "Red", "Blue") or null for default. */
  color: string | null
  order: number
  collapsed: boolean
}

// ---------------------------------------------------------------------------
// PR status types — sub-types live in agent-manager/pr/pr-types.ts
// ---------------------------------------------------------------------------

import type {
  PRState,
  ReviewDecision,
  AggregateCheckStatus,
  PRCheck,
  PRComment,
  PRReviewer,
  PRTimelineItem,
  PRMergeStatus,
} from "./pr/pr-types"
export type {
  PRState,
  ReviewDecision,
  CheckStatus,
  AggregateCheckStatus,
  PRCheck,
  PRComment,
  PRCommentReply,
  PRReviewer,
  PRStatus,
  PRConversationComment,
  PRCommitItem,
  PREventItem,
  PREventKind,
  PRTimelineItem,
  PRReaction,
  PRReactionContent,
  PRMergeMethod,
  PRMergeability,
  PRMergeState,
  PRMergeStatus,
} from "./pr/pr-types"

export type RunState = "idle" | "running" | "stopping"

export interface RunStatus {
  worktreeId: string
  state: RunState
  exitCode?: number
  signal?: string
  startedAt?: string
  finishedAt?: string
  error?: string
}

export interface CaffeinationState {
  enabled: boolean
  active: boolean
  available: boolean
  error?: string
}

export interface AgentManagerCaffeinationMessage extends CaffeinationState {
  type: "agentManager.caffeination"
}

export interface ManagedSessionState {
  id: string
  worktreeId: string | null
  createdAt: string
}

export interface BranchInfo {
  name: string
  isLocal: boolean
  isRemote: boolean
  isDefault: boolean
  lastCommitDate?: string
  isCheckedOut?: boolean
}

export type DiffImageError = "too-large" | "unreadable"

export interface DiffImageSide {
  mime: string
  bytes: number
  data?: string
  error?: DiffImageError
}

export interface DiffImage {
  before?: DiffImageSide
  after?: DiffImageSide
}

// Shared FileDiff shape
export interface WorktreeFileDiff {
  file: string
  before: string
  after: string
  /** Hunk-bounded unified patch used by Pierre to avoid re-diffing full files. */
  patch?: string
  additions: number
  deletions: number
  status?: "added" | "deleted" | "modified"
  tracked?: boolean
  generatedLike?: boolean
  summarized?: boolean
  failed?: boolean
  stamp?: string
  kind?: "image"
  image?: DiffImage
}

export type AgentManagerApplyWorktreeDiffStatus = "checking" | "applying" | "success" | "conflict" | "error"

export interface AgentManagerApplyWorktreeDiffConflict {
  file?: string
  reason: string
}

// Per-worktree git stats: diff additions/deletions and ahead/behind counts
export interface WorktreeGitStats {
  worktreeId: string
  files: number
  additions: number
  deletions: number
  ahead: number
  behind: number
}

// Per-local-workspace git stats: branch name, diff additions/deletions, ahead/behind counts
export interface LocalGitStats {
  branch: string
  files: number
  additions: number
  deletions: number
  ahead: number
  behind: number
}

/**
 * Maximum number of parallel worktree versions for multi-version mode.
 * 
 */
export const MAX_MULTI_VERSIONS = 4

// Per-version model allocation for multi-model comparison mode
export interface ModelAllocation {
  providerID: string
  modelID: string
  count: number
  variant?: string
}

export type ContinueInWorktreeStatus =
  | "capturing"
  | "creating"
  | "setup"
  | "transferring"
  | "forking"
  | "done"
  | "error"

// ---------------------------------------------------------------------------
// Sidebar and state view models
// ---------------------------------------------------------------------------

export type AgentManagerSidebarTarget =
  | { projectId: string; kind: "local" }
  | { projectId: string; kind: "worktree"; worktreeId: string }
  | { projectId: string; kind: "session"; sessionId: string }

export interface AgentManagerStateMessage {
  type: "agentManager.state"
  worktrees: WorktreeState[]
  sessions: ManagedSessionState[]
  sections?: SectionState[]
  staleWorktreeIds?: string[]
  /** Why each unhealthy worktree is unhealthy; healthy worktrees are omitted. */
  worktreeHealth?: Record<string, "absent-restorable" | "absent-gone" | "unregistered" | "unavailable">
  /**
   * Directories under the worktrees folder that no worktree claims.
   *
   * `broken` still holds a git checkout, so it can contain work that exists nowhere else; `leftover`
   * is a bare directory. The notice says which, because the two do not deserve the same warning.
   *
   * `sized` is set once the size pass is done with a folder; without `bytes` it means the folder
   * could not be measured, which is how the UI knows to stop saying it is still calculating.
   */
  orphanDirectories?: { path: string; kind: "broken" | "leftover"; bytes?: number; sized?: boolean }[]
  tabOrder?: Record<string, string[]>
  pinnedTabs?: Record<string, string[]>
  worktreeOrder?: string[]
  sessionsCollapsed?: boolean
  sidebarCollapsed?: boolean
  reviewDiffStyle?: "unified" | "split"
  reviewMarkdownRender?: boolean
  isGitRepo?: boolean
  defaultBaseBranch?: string
  runStatuses?: RunStatus[]
  runScriptConfigured?: boolean
  runScriptPath?: string
  /** Owning project for this state payload. Absent in legacy single-project payloads. */
  projectId?: string
  /** Last selected sidebar target for seamless project-switch restore. */
  activeTarget?: AgentManagerSidebarTarget
  terminalDestination?: TerminalDestination
  terminalFont?: TerminalFont
  browserAutomation?: boolean
  restricted?: boolean
}

export interface AgentProjectSnapshot {
  id: string
  root: string
  label: string
  pinned: boolean
  active: boolean
  expanded: boolean
  initialized: boolean
  missing: boolean
  avatar?: string
}

export interface AgentManagerRevertWorktreeFileResultMessage {
  type: "agentManager.revertWorktreeFileResult"
  projectId?: string
  sessionId: string
  file: string
  status: "success" | "error"
  message: string
}
