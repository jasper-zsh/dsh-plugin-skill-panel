export type SkillScope = 'global' | 'project'

export type SkillStatus =
  | 'available'
  | 'loaded'
  | 'loading'
  | 'error'
  | 'user-only'
  | 'disabled'

export interface SkillItem {
  name: string
  description: string
  whenToUse?: string
  source: string
  provider: string
  scope: SkillScope
  status: SkillStatus
  modelInvocable: boolean
  userInvocable: boolean
}

export interface SkillCatalogView {
  mode: 'global' | 'session'
  sessionId?: string
  complete: boolean
  fetchedAt: string
  skills: SkillItem[]
}

export type SkillFileKind = 'file' | 'directory' | 'symlink' | 'other'

export interface SkillFileNode {
  name: string
  path: string
  kind: SkillFileKind
  size?: number
  readable: boolean
  children?: SkillFileNode[]
}

export interface SkillDetailView {
  name: string
  content: string
  entryPath: string
  files: SkillFileNode[]
  directoryAvailable: boolean
  treeTruncated: boolean
  fetchedAt: string
}

export interface SkillFileContentView {
  name: string
  path: string
  content: string
  size: number
  fetchedAt: string
}

export interface SkillPanelError {
  error: string
  fetchedAt: string
}
