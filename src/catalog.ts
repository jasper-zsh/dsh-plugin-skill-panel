import { constants } from 'node:fs'
import { lstat, open, realpath } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import type {
  SessionEventLike,
  SessionLike,
  SkillDefinitionLike,
  SkillRegistryLike,
  SkillSummaryLike,
} from './services'
import type {
  SkillCatalogView,
  SkillDetailView,
  SkillFileContentView,
  SkillFileNode,
  SkillItem,
  SkillStatus,
} from './types'

export class CatalogRequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

type AttemptState = 'loading' | 'error' | 'loaded'

interface SkillHistory {
  readonly loaded: ReadonlySet<string>
  readonly attempts: ReadonlyMap<string, AttemptState>
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function stringField(value: unknown, key: string): string | undefined {
  const record = asRecord(value)
  return record !== null && typeof record[key] === 'string' ? record[key] : undefined
}

function skillNameFromArguments(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  try {
    const parsed = asRecord(JSON.parse(raw))
    return parsed !== null && typeof parsed.name === 'string' ? parsed.name : undefined
  } catch {
    return undefined
  }
}

function toolResultCallId(data: Record<string, unknown>): string | undefined {
  const message = asRecord(data.message)
  const source = asRecord(message?.source)
  if (typeof source?.callId === 'string') return source.callId

  const content = Array.isArray(message?.content) ? message.content : []
  for (const item of content) {
    const block = asRecord(item)
    if (block?.type === 'tool-result' && typeof block.toolCallId === 'string') return block.toolCallId
  }
  return undefined
}

function toolResultFailed(data: Record<string, unknown>): boolean {
  if (data.error !== undefined) return true
  const message = asRecord(data.message)
  const content = Array.isArray(message?.content) ? message.content : []
  return content.some((item) => {
    const block = asRecord(item)
    return block?.type === 'tool-result' && block.isError === true
  })
}

function collectSkillHistory(events: readonly SessionEventLike[]): SkillHistory {
  const calls = new Map<string, string>()
  const attempts = new Map<string, AttemptState>()
  const loaded = new Set<string>()

  for (const event of events) {
    const data = asRecord(event.data)
    if (data === null) continue

    if (event.type === 'tool/call' && data.name === 'skill' && typeof data.callId === 'string') {
      const name = skillNameFromArguments(data.arguments)
      if (name !== undefined) {
        calls.set(data.callId, name)
        if (!loaded.has(name)) attempts.set(name, 'loading')
      }
      continue
    }

    if (event.type === 'tool/result') {
      const callId = toolResultCallId(data)
      const name = callId === undefined ? undefined : calls.get(callId)
      if (name !== undefined) {
        if (toolResultFailed(data)) {
          if (!loaded.has(name)) attempts.set(name, 'error')
        } else {
          loaded.add(name)
          attempts.set(name, 'loaded')
        }
      }
      continue
    }

    if (event.type === 'user/message') {
      const source = asRecord(data.source)
      if (source?.kind === 'skill-invocation' && typeof source.name === 'string') {
        loaded.add(source.name)
        attempts.set(source.name, 'loaded')
      }
    }
  }

  return { loaded, attempts }
}

function scopeOf(source: string): SkillItem['scope'] {
  return source === 'project-dsh' || source === 'project-agents' ? 'project' : 'global'
}

function baseStatus(skill: SkillSummaryLike): SkillStatus {
  if (skill.invocation.modelInvocable) return 'available'
  if (skill.invocation.userInvocable) return 'user-only'
  return 'disabled'
}

function statusFor(skill: SkillSummaryLike, history?: SkillHistory): SkillStatus {
  if (history?.loaded.has(skill.name)) return 'loaded'
  const attempt = history?.attempts.get(skill.name)
  if (attempt === 'loading' || attempt === 'error') return attempt
  return baseStatus(skill)
}

function projectSkill(skill: SkillSummaryLike, history?: SkillHistory): SkillItem {
  return {
    name: skill.name,
    description: skill.description,
    ...(skill.whenToUse === undefined ? {} : { whenToUse: skill.whenToUse }),
    source: skill.source,
    provider: skill.provider,
    scope: scopeOf(skill.source),
    status: statusFor(skill, history),
    modelInvocable: skill.invocation.modelInvocable,
    userInvocable: skill.invocation.userInvocable,
  }
}

function resolveSessionPreset(session: SessionLike): string | undefined {
  let preset = session.header.agentPreset
  for (const event of session.snapshotEvents()) {
    if (event.type !== 'agent-preset/selected') continue
    const selected = stringField(event.data, 'agentPreset')
    if (selected !== undefined) preset = selected
  }
  return preset
}

async function standingScope(ctx: Context, preset?: string): Promise<({ readonly key: unknown } & AsyncDisposable) | undefined> {
  try {
    return await ctx.agentPresets.acquireScope(preset)
  } catch {
    return undefined
  }
}

async function registryForSession(ctx: Context, sessionId: string): Promise<{
  session: SessionLike
  registry: SkillRegistryLike
  scope: unknown
  lease?: AsyncDisposable
}> {
  const session = ctx.sessions.get(sessionId)
  if (session === undefined) throw new CatalogRequestError(404, `session "${sessionId}" not found`)

  const agent = ctx.agents.get(sessionId)
  const scopedRegistry = agent === undefined ? undefined : ctx.agentPresets.serviceFor(agent, 'skills')
  const lease = agent === undefined ? await standingScope(ctx, resolveSessionPreset(session)) : undefined
  const scope = agent ?? lease?.key
  return {
    session,
    registry: scopedRegistry ?? ctx.skills,
    scope,
    lease,
  }
}

export async function createCatalogView(ctx: Context, sessionId?: string): Promise<SkillCatalogView> {
  const fetchedAt = new Date().toISOString()
  if (sessionId === undefined) {
    await using lease = await standingScope(ctx)
    const scope = lease?.key
    const snapshot = await ctx.skills.snapshot({ scope })
    return {
      mode: 'global',
      complete: snapshot.complete,
      fetchedAt,
      skills: snapshot.skills
        .filter((skill) => scopeOf(skill.source) === 'global')
        .map((skill) => projectSkill(skill)),
    }
  }

  const { session, registry, scope, lease } = await registryForSession(ctx, sessionId)
  await using scopeLease = lease
  const snapshot = await registry.snapshot({
    ...(session.header.cwd === undefined ? {} : { cwd: session.header.cwd }),
    ...(scope === undefined ? {} : { scope }),
  })
  const history = collectSkillHistory(session.snapshotEvents())

  return {
    mode: 'session',
    sessionId,
    complete: snapshot.complete,
    fetchedAt,
    skills: snapshot.skills.map((skill) => projectSkill(skill, history)),
  }
}

const MAX_TREE_DEPTH = 16
const MAX_TREE_ENTRIES = 1_000
const MAX_DECLARED_REFERENCES = MAX_TREE_ENTRIES
const MAX_FILE_BYTES = 1_048_576
const MAX_READ_BYTES = MAX_FILE_BYTES + 1
const MAX_RELATIVE_PATH_LENGTH = 2_048
const VIRTUAL_ENTRY_PATH = 'SKILL.md'

type SkillFileAccess =
  | { kind: 'directory'; root: string; entryPath: string }
  | { kind: 'single'; file: string; entryPath: string }
  | { kind: 'virtual'; entryPath: string }

function assertSkillName(name: string): void {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
    throw new CatalogRequestError(400, 'invalid skill name')
  }
}

async function resolveSkillDefinition(
  ctx: Context,
  name: string,
  sessionId?: string,
): Promise<SkillDefinitionLike> {
  assertSkillName(name)

  if (sessionId === undefined) {
    await using lease = await standingScope(ctx)
    const scope = lease?.key
    const skill = await ctx.skills.get(name, { scope })
    if (skill === undefined || scopeOf(skill.source) !== 'global') {
      throw new CatalogRequestError(404, `skill "${name}" not found`)
    }
    return skill
  }

  const { session, registry, scope, lease } = await registryForSession(ctx, sessionId)
  await using scopeLease = lease
  const skill = await registry.get(name, {
    ...(session.header.cwd === undefined ? {} : { cwd: session.header.cwd }),
    ...(scope === undefined ? {} : { scope }),
  })
  if (skill === undefined) throw new CatalogRequestError(404, `skill "${name}" not found`)
  return skill
}

function isContainedPath(root: string, target: string): boolean {
  const child = relative(root, target)
  return child === '' || (child !== '..' && !child.startsWith(`..${sep}`) && !isAbsolute(child))
}

function toApiPath(path: string): string {
  return path.split(sep).join('/')
}

async function canonicalPath(path: string): Promise<string | undefined> {
  try {
    return await realpath(path)
  } catch {
    return undefined
  }
}

function skillFileAccess(skill: SkillDefinitionLike): SkillFileAccess {
  if (
    skill.resourceBase?.kind !== 'directory'
    || skill.path === undefined
    || !isAbsolute(skill.resourceBase.path)
  ) {
    return { kind: 'virtual', entryPath: VIRTUAL_ENTRY_PATH }
  }

  const root = resolve(skill.resourceBase.path)
  const entry = isAbsolute(skill.path) ? resolve(skill.path) : resolve(root, skill.path)
  if (!isContainedPath(root, entry)) return { kind: 'virtual', entryPath: VIRTUAL_ENTRY_PATH }

  const entryPath = toApiPath(relative(root, entry))
  if (dirname(entry) === root && basename(entry).toUpperCase() === 'SKILL.MD') {
    return { kind: 'directory', root, entryPath }
  }
  return { kind: 'single', file: entry, entryPath: basename(entry) }
}

interface DeclaredSkillTree {
  files: SkillFileNode[]
  listedPaths: Set<string>
  truncated: boolean
}

function normalizedReference(value: string): string | undefined {
  let path = value.trim()
  if (path.length === 0 || path.startsWith('#') || path.startsWith('/') || path.startsWith('//')) return undefined
  if (/^[a-z][a-z0-9+.-]*:/i.test(path)) return undefined
  path = path.split(/[?#]/, 1)[0]
  try {
    path = decodeURIComponent(path)
  } catch {
    return undefined
  }
  while (path.startsWith('./')) path = path.slice(2)
  if (path.length === 0 || path.endsWith('/')) return undefined
  try {
    return relativePathSegments(path).join('/')
  } catch {
    return undefined
  }
}

function declaredReferences(content: string): { paths: string[]; truncated: boolean } {
  const paths = new Set<string>()
  let truncated = false
  const add = (value: string | undefined) => {
    if (value === undefined) return
    const path = normalizedReference(value)
    if (path === undefined || paths.has(path)) return
    if (paths.size >= MAX_DECLARED_REFERENCES) {
      truncated = true
      return
    }
    paths.add(path)
  }

  const markdownLinks = /!?\[[^\]\r\n]*\]\(\s*(?:<([^>\r\n]+)>|([^\s)\r\n]+))(?:\s+["'][^)\r\n]*["'])?\s*\)/g
  for (const match of content.matchAll(markdownLinks)) add(match[1] ?? match[2])

  const htmlResources = /(?:href|src)\s*=\s*["']([^"']+)["']/gi
  for (const match of content.matchAll(htmlResources)) add(match[1])

  const codeResources = /`((?:references|scripts|assets)\/[^`\r\n]+)`/g
  for (const match of content.matchAll(codeResources)) add(match[1])

  return { paths: [...paths], truncated }
}

function declaredSkillTree(skill: SkillDefinitionLike, entryPath: string): DeclaredSkillTree {
  const files: SkillFileNode[] = []
  const listedPaths = new Set<string>()
  const body = displayableSkillContent(skill)
  const references = declaredReferences(body)
  let count = 0
  let truncated = references.truncated

  const add = (path: string, size?: number) => {
    const segments = relativePathSegments(path)
    if (segments.length > MAX_TREE_DEPTH) {
      truncated = true
      return
    }

    let nodes = files
    const consumed: string[] = []
    for (let index = 0; index < segments.length; index += 1) {
      const segment = segments[index]
      consumed.push(segment)
      const nodePath = consumed.join('/')
      const final = index === segments.length - 1
      const existing = nodes.find((node) => node.name === segment)
      if (existing !== undefined) {
        if (final) {
          if (existing.kind === 'file') listedPaths.add(path)
          return
        }
        if (existing.kind !== 'directory' || existing.children === undefined) return
        nodes = existing.children
        continue
      }
      if (count >= MAX_TREE_ENTRIES) {
        truncated = true
        return
      }
      count += 1
      if (final) {
        const readable = size === undefined || size <= MAX_FILE_BYTES
        nodes.push({
          name: segment,
          path: nodePath,
          kind: 'file',
          ...(size === undefined ? {} : { size }),
          readable,
        })
        listedPaths.add(path)
      } else {
        const children: SkillFileNode[] = []
        nodes.push({ name: segment, path: nodePath, kind: 'directory', readable: false, children })
        nodes = children
      }
    }
  }

  add(entryPath, Buffer.byteLength(skill.content, 'utf8'))
  for (const path of references.paths) {
    if (path !== entryPath) add(path)
  }

  const sort = (nodes: SkillFileNode[]) => {
    nodes.sort((left, right) => {
      const leftDirectory = left.kind === 'directory' ? 0 : 1
      const rightDirectory = right.kind === 'directory' ? 0 : 1
      return leftDirectory - rightDirectory || left.name.localeCompare(right.name)
    })
    for (const node of nodes) {
      if (node.children !== undefined) sort(node.children)
    }
  }
  sort(files)
  return { files, listedPaths, truncated }
}

function displayableSkillContent(skill: SkillDefinitionLike): string {
  return Buffer.byteLength(skill.content, 'utf8') <= MAX_FILE_BYTES ? skill.content : ''
}

function virtualFile(skill: SkillDefinitionLike): SkillFileNode {
  const size = Buffer.byteLength(skill.content, 'utf8')
  return {
    name: VIRTUAL_ENTRY_PATH,
    path: VIRTUAL_ENTRY_PATH,
    kind: 'file',
    size,
    readable: size <= MAX_FILE_BYTES,
  }
}

async function detailFiles(skill: SkillDefinitionLike): Promise<{
  files: SkillFileNode[]
  entryPath: string
  directoryAvailable: boolean
  treeTruncated: boolean
}> {
  const access = skillFileAccess(skill)
  if (access.kind === 'virtual') {
    return {
      files: [virtualFile(skill)],
      entryPath: access.entryPath,
      directoryAvailable: false,
      treeTruncated: false,
    }
  }

  if (access.kind === 'single') {
    const size = Buffer.byteLength(skill.content, 'utf8')
    return {
      files: [{
        name: access.entryPath,
        path: access.entryPath,
        kind: 'file',
        size,
        readable: size <= MAX_FILE_BYTES && (sep !== '\\' || !access.entryPath.includes('\\')),
      }],
      entryPath: access.entryPath,
      directoryAvailable: false,
      treeTruncated: false,
    }
  }

  const tree = declaredSkillTree(skill, access.entryPath)
  return {
    files: tree.files,
    entryPath: access.entryPath,
    directoryAvailable: true,
    treeTruncated: tree.truncated,
  }
}

function relativePathSegments(path: string): string[] {
  const unsafeWindowsPath = sep === '\\' && (path.includes('\\') || /^[a-z]:/i.test(path))
  if (path.length === 0 || path.length > MAX_RELATIVE_PATH_LENGTH || isAbsolute(path) || unsafeWindowsPath) {
    throw new CatalogRequestError(400, 'invalid skill file path')
  }
  const segments = path.split('/')
  if (segments.some((segment) => segment.length === 0 || segment === '.' || segment === '..')) {
    throw new CatalogRequestError(400, 'invalid skill file path')
  }
  return segments
}

function unstableFile(): CatalogRequestError {
  return new CatalogRequestError(409, 'skill file could not be resolved safely')
}

async function readUtf8File(root: string, path: string): Promise<{ content: string; size: number }> {
  let observed
  try {
    observed = await lstat(path)
  } catch {
    throw unstableFile()
  }
  if (observed.isSymbolicLink()) throw unstableFile()

  const canonical = await canonicalPath(path)
  if (canonical === undefined || !isContainedPath(root, canonical)) throw unstableFile()

  let expected
  try {
    expected = await lstat(canonical)
  } catch {
    throw unstableFile()
  }
  if (expected.dev !== observed.dev || expected.ino !== observed.ino) throw unstableFile()

  let handle
  try {
    handle = await open(canonical, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
  } catch {
    throw unstableFile()
  }

  try {
    const opened = await handle.stat()
    const confirmed = await canonicalPath(canonical)
    if (confirmed === undefined || !isContainedPath(root, confirmed)) throw unstableFile()

    let current
    try {
      current = await lstat(confirmed)
    } catch {
      throw unstableFile()
    }
    if (
      current.dev !== opened.dev
      || current.ino !== opened.ino
      || expected.dev !== opened.dev
      || expected.ino !== opened.ino
    ) {
      throw unstableFile()
    }
    if (!opened.isFile() || !current.isFile()) {
      throw new CatalogRequestError(400, 'skill file path is not a file')
    }
    if (opened.size > MAX_FILE_BYTES) throw new CatalogRequestError(413, 'skill file is too large to display')

    const allocation = Buffer.allocUnsafe(MAX_READ_BYTES)
    let length = 0
    while (length < allocation.length) {
      const { bytesRead } = await handle.read(allocation, length, allocation.length - length, length)
      if (bytesRead === 0) break
      length += bytesRead
    }
    if (length > MAX_FILE_BYTES) throw new CatalogRequestError(413, 'skill file is too large to display')
    const buffer = allocation.subarray(0, length)
    if (buffer.includes(0)) throw new CatalogRequestError(415, 'skill file is not UTF-8 text')
    try {
      return {
        content: new TextDecoder('utf-8', { fatal: true }).decode(buffer),
        size: buffer.length,
      }
    } catch {
      throw new CatalogRequestError(415, 'skill file is not UTF-8 text')
    }
  } finally {
    await handle.close()
  }
}

export async function createSkillDetailView(
  ctx: Context,
  name: string,
  sessionId?: string,
): Promise<SkillDetailView> {
  const skill = await resolveSkillDefinition(ctx, name, sessionId)
  const files = await detailFiles(skill)
  return {
    name: skill.name,
    content: displayableSkillContent(skill),
    ...files,
    fetchedAt: new Date().toISOString(),
  }
}

export async function createSkillFileView(
  ctx: Context,
  name: string,
  path: string,
  sessionId?: string,
): Promise<SkillFileContentView> {
  const skill = await resolveSkillDefinition(ctx, name, sessionId)
  const access = skillFileAccess(skill)
  const segments = relativePathSegments(path)

  if (access.kind === 'virtual') {
    if (path !== access.entryPath) throw new CatalogRequestError(404, 'skill file not found')
    const size = Buffer.byteLength(skill.content, 'utf8')
    if (size > MAX_FILE_BYTES) throw new CatalogRequestError(413, 'skill file is too large to display')
    return {
      name: basename(path),
      path,
      content: skill.content,
      size,
      fetchedAt: new Date().toISOString(),
    }
  }

  let filePath: string
  let root: string
  if (access.kind === 'single') {
    if (path !== access.entryPath) throw new CatalogRequestError(404, 'skill file not found')
    filePath = access.file
    root = dirname(access.file)
  } else {
    const tree = declaredSkillTree(skill, access.entryPath)
    if (!tree.listedPaths.has(path)) throw new CatalogRequestError(404, 'skill file is not declared by this skill')
    filePath = join(access.root, ...segments)
    root = access.root
  }
  const file = await readUtf8File(root, filePath)

  return {
    name: basename(path),
    path,
    content: file.content,
    size: file.size,
    fetchedAt: new Date().toISOString(),
  }
}
