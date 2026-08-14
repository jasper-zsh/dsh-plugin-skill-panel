import type {
  SkillCatalogView,
  SkillDetailView,
  SkillFileContentView,
  SkillFileNode,
} from '../types'

function isCatalog(value: unknown): value is SkillCatalogView {
  if (value === null || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return (record.mode === 'global' || record.mode === 'session')
    && typeof record.complete === 'boolean'
    && typeof record.fetchedAt === 'string'
    && Array.isArray(record.skills)
}

function responseError(data: unknown, status: number): Error {
  const message = data !== null && typeof data === 'object' && typeof (data as { error?: unknown }).error === 'string'
    ? (data as { error: string }).error
    : `HTTP ${status}`
  return new Error(message)
}

export async function fetchCatalog(sessionId: string | undefined, signal: AbortSignal): Promise<SkillCatalogView> {
  const query = sessionId === undefined ? '' : `?sessionId=${encodeURIComponent(sessionId)}`
  const response = await fetch(`/skill-panel/catalog.json${query}`, {
    method: 'GET',
    cache: 'no-store',
    signal,
  })
  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) throw responseError(data, response.status)
  if (!isCatalog(data)) throw new Error('技能清单响应格式无效')
  return data
}

function isSkillFileNode(value: unknown): value is SkillFileNode {
  if (value === null || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  const validKind = record.kind === 'file'
    || record.kind === 'directory'
    || record.kind === 'symlink'
    || record.kind === 'other'
  return typeof record.name === 'string'
    && typeof record.path === 'string'
    && validKind
    && typeof record.readable === 'boolean'
    && (record.size === undefined || typeof record.size === 'number')
    && (record.children === undefined
      || (Array.isArray(record.children) && record.children.every(isSkillFileNode)))
}

function isSkillDetail(value: unknown): value is SkillDetailView {
  if (value === null || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return typeof record.name === 'string'
    && typeof record.content === 'string'
    && typeof record.entryPath === 'string'
    && Array.isArray(record.files)
    && record.files.every(isSkillFileNode)
    && typeof record.directoryAvailable === 'boolean'
    && typeof record.treeTruncated === 'boolean'
    && typeof record.fetchedAt === 'string'
}

function isSkillFileContent(value: unknown): value is SkillFileContentView {
  if (value === null || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return typeof record.name === 'string'
    && typeof record.path === 'string'
    && typeof record.content === 'string'
    && typeof record.size === 'number'
    && typeof record.fetchedAt === 'string'
}

const DETAIL_TIMEOUT_MS = 15_000

async function timedFetchJson(path: string, signal: AbortSignal, timeoutMessage: string): Promise<{
  response: Response
  data: unknown
}> {
  const timeoutSignal = AbortSignal.timeout(DETAIL_TIMEOUT_MS)
  let response: Response
  try {
    response = await fetch(path, {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.any([signal, timeoutSignal]),
    })
  } catch (error) {
    if (timeoutSignal.aborted && !signal.aborted) throw new Error(timeoutMessage)
    throw error
  }
  return { response, data: await response.json().catch(() => null) }
}

export async function fetchSkillDetail(
  name: string,
  sessionId: string | undefined,
  signal: AbortSignal,
): Promise<SkillDetailView> {
  const query = new URLSearchParams({ name })
  if (sessionId !== undefined) query.set('sessionId', sessionId)
  const { response, data } = await timedFetchJson(
    `/skill-panel/detail.json?${query.toString()}`,
    signal,
    '技能详情读取超时',
  )
  if (!response.ok) throw responseError(data, response.status)
  if (!isSkillDetail(data) || data.name !== name) throw new Error('技能详情响应格式无效')
  return data
}

export async function fetchSkillFile(
  name: string,
  path: string,
  sessionId: string | undefined,
  signal: AbortSignal,
): Promise<SkillFileContentView> {
  const query = new URLSearchParams({ name, path })
  if (sessionId !== undefined) query.set('sessionId', sessionId)
  const { response, data } = await timedFetchJson(
    `/skill-panel/file.json?${query.toString()}`,
    signal,
    '技能文件读取超时',
  )
  if (!response.ok) throw responseError(data, response.status)
  if (!isSkillFileContent(data) || data.path !== path) throw new Error('技能文件响应格式无效')
  return data
}
