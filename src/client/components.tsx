import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { fetchCatalog, fetchSkillDetail, fetchSkillFile } from './api'
import type {
  SkillCatalogView,
  SkillDetailView,
  SkillFileNode,
  SkillItem,
  SkillStatus,
} from '../types'

/**
 * DSH 2.x 会话快照（`conversation.view` 槽位标准 prop `useSession` 的源）。
 * 字段对齐 dsh-cordis-client-runner 的 `SessionSnapshot`：`nodes`/`runningCalls`
 * 已在 DSH 槽位系统重写中移除，读取不存在的字段会让视图条目被错误边界退位。
 */
interface ConversationSnapshotLike {
  readonly running?: boolean
  readonly removed?: boolean
  readonly queue?: readonly unknown[]
  readonly pendingSubmissions?: readonly unknown[]
}

export interface ConversationViewProps {
  readonly sessionId: string
  readonly useSession: <S>(
    selector: (snapshot: ConversationSnapshotLike) => S,
    equal?: (left: S, right: S) => boolean,
  ) => S
}

interface CatalogState {
  readonly data: SkillCatalogView | null
  readonly loading: boolean
  readonly error: string | null
}

interface FileViewState {
  readonly path: string
  readonly content: string | null
  readonly size?: number
  readonly loading: boolean
  readonly error: string | null
  readonly fallback: boolean
}

const STATUS_LABELS: Record<SkillStatus, string> = {
  available: '可用',
  loaded: '已加载',
  loading: '加载中',
  error: '加载失败',
  'user-only': '仅手动',
  disabled: '已禁用',
}

const SOURCE_LABELS: Record<string, string> = {
  'project-dsh': '项目 .dsh',
  'project-agents': '项目 .agents',
  'user-dsh': '全局 .dsh',
  'user-agents': '全局 .agents',
  bundled: '内置',
  runtime: '运行时',
  custom: '自定义',
}

function useCatalog(sessionId: string | undefined, revision: string): CatalogState {
  const [state, setState] = useState<CatalogState>({ data: null, loading: true, error: null })

  useEffect(() => {
    let active = true
    let controller: AbortController | null = null

    const load = async () => {
      controller?.abort()
      controller = new AbortController()
      setState((previous) => ({
        data: previous.data,
        loading: previous.data === null,
        error: null,
      }))
      try {
        const data = await fetchCatalog(sessionId, controller.signal)
        if (active) setState({ data, loading: false, error: null })
      } catch (error) {
        if (!active || (error instanceof DOMException && error.name === 'AbortError')) return
        setState((previous) => ({
          data: previous.data,
          loading: false,
          error: error instanceof Error ? error.message : String(error),
        }))
      }
    }

    void load()
    const interval = window.setInterval(() => void load(), 15_000)
    return () => {
      active = false
      controller?.abort()
      window.clearInterval(interval)
    }
  }, [sessionId, revision])

  return state
}

function sourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? source
}

function customSkillsLast(skills: readonly SkillItem[]): SkillItem[] {
  return [
    ...skills.filter((skill) => skill.source !== 'custom'),
    ...skills.filter((skill) => skill.source === 'custom'),
  ]
}

function formatSize(size: number | undefined): string {
  if (size === undefined) return ''
  if (size < 1_024) return `${size} B`
  if (size < 1_048_576) return `${(size / 1_024).toFixed(size < 10_240 ? 1 : 0)} KB`
  return `${(size / 1_048_576).toFixed(1)} MB`
}

function findFileNode(nodes: readonly SkillFileNode[], path: string): SkillFileNode | undefined {
  for (const node of nodes) {
    if (node.path === path) return node
    const nested = node.children === undefined ? undefined : findFileNode(node.children, path)
    if (nested !== undefined) return nested
  }
  return undefined
}

function SkillFileTreeNode({
  node,
  selectedPath,
  onSelect,
}: {
  node: SkillFileNode
  selectedPath: string | null
  onSelect: (path: string) => void
}) {
  if (node.kind === 'directory') {
    return (
      <li className="dshsp-tree-item is-directory">
        <details open>
          <summary title={node.path}>
            <span className="dshsp-file-icon" aria-hidden="true">▾</span>
            <span>{node.name}</span>
          </summary>
          {node.children && node.children.length > 0 ? (
            <ul>{node.children.map((child) => (
              <SkillFileTreeNode
                key={child.path}
                node={child}
                selectedPath={selectedPath}
                onSelect={onSelect}
              />
            ))}</ul>
          ) : <div className="dshsp-tree-empty">空目录</div>}
        </details>
      </li>
    )
  }

  const icon = node.kind === 'file' ? '◇' : node.kind === 'symlink' ? '↗' : '·'
  const disabledReason = node.kind === 'symlink'
    ? '为安全起见不读取符号链接'
    : node.kind !== 'file'
      ? '不支持查看此类条目'
      : '文件过大或文件名不受支持，无法查看'
  return (
    <li className={`dshsp-tree-item is-${node.kind}`}>
      <button
        type="button"
        className={`dshsp-file-button${selectedPath === node.path ? ' is-selected' : ''}`}
        disabled={!node.readable}
        title={node.readable ? node.path : disabledReason}
        onClick={() => onSelect(node.path)}
      >
        <span className="dshsp-file-icon" aria-hidden="true">{icon}</span>
        <span className="dshsp-file-name">{node.name}</span>
        {node.size === undefined ? null : <span className="dshsp-file-size">{formatSize(node.size)}</span>}
      </button>
    </li>
  )
}

function SkillFileTree({
  files,
  selectedPath,
  onSelect,
}: {
  files: readonly SkillFileNode[]
  selectedPath: string | null
  onSelect: (path: string) => void
}) {
  return (
    <ul className="dshsp-tree">
      {files.map((node) => (
        <SkillFileTreeNode
          key={node.path}
          node={node}
          selectedPath={selectedPath}
          onSelect={onSelect}
        />
      ))}
    </ul>
  )
}

function SkillDialog({
  skill,
  sessionId,
  onClose,
}: {
  skill: SkillItem
  sessionId?: string
  onClose: () => void
}) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const detailRequestRef = useRef<AbortController | null>(null)
  const fileRequestRef = useRef<AbortController | null>(null)
  const [detail, setDetail] = useState<SkillDetailView | null>(null)
  const [detailLoading, setDetailLoading] = useState(true)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  const [fileView, setFileView] = useState<FileViewState | null>(null)

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = dialogRef.current
    if (dialog !== null && !dialog.open) dialog.showModal()
    closeRef.current?.focus()
    return () => {
      detailRequestRef.current?.abort()
      fileRequestRef.current?.abort()
      if (dialog?.open) dialog.close()
      previousFocus?.focus()
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    detailRequestRef.current?.abort()
    detailRequestRef.current = controller
    setDetail(null)
    setDetailLoading(true)
    setDetailError(null)
    setSelectedPath(null)
    setFileView(null)

    void fetchSkillDetail(skill.name, sessionId, controller.signal).then((data) => {
      if (detailRequestRef.current !== controller) return
      detailRequestRef.current = null
      setDetail(data)
      setSelectedPath(findFileNode(data.files, data.entryPath)?.readable ? data.entryPath : null)
      setDetailLoading(false)
    }).catch((reason: unknown) => {
      if (detailRequestRef.current !== controller || controller.signal.aborted) return
      detailRequestRef.current = null
      setDetailError(reason instanceof Error ? reason.message : String(reason))
      setDetailLoading(false)
    })
    return () => controller.abort()
  }, [sessionId, skill.name])

  useEffect(() => {
    if (detail === null || selectedPath === null) return
    const controller = new AbortController()
    fileRequestRef.current?.abort()
    fileRequestRef.current = controller
    setFileView({
      path: selectedPath,
      content: null,
      loading: true,
      error: null,
      fallback: false,
    })

    void fetchSkillFile(skill.name, selectedPath, sessionId, controller.signal).then((data) => {
      if (fileRequestRef.current !== controller) return
      fileRequestRef.current = null
      setFileView({
        path: selectedPath,
        content: data.content,
        size: data.size,
        loading: false,
        error: null,
        fallback: false,
      })
    }).catch((reason: unknown) => {
      if (fileRequestRef.current !== controller || controller.signal.aborted) return
      fileRequestRef.current = null
      const fallback = selectedPath === detail.entryPath
      setFileView({
        path: selectedPath,
        content: fallback ? detail.content : null,
        loading: false,
        error: reason instanceof Error ? reason.message : String(reason),
        fallback,
      })
    })
    return () => controller.abort()
  }, [detail, selectedPath, sessionId, skill.name])

  const selectedNode = detail === null || selectedPath === null
    ? undefined
    : findFileNode(detail.files, selectedPath)
  const displayedSize = fileView?.size ?? selectedNode?.size

  return (
    <dialog
      ref={dialogRef}
      className="dshsp-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="dshsp-dialog-shell">
        <header className="dshsp-dialog-head">
          <div className="dshsp-dialog-heading">
            <h3 id={titleId}>{skill.name}</h3>
            <div className="dshsp-dialog-meta">
              <span>{skill.provider}</span>
              <span>{sourceLabel(skill.source)}</span>
              <span className={`dshsp-status is-${skill.status}`}>{STATUS_LABELS[skill.status]}</span>
            </div>
          </div>
          <button ref={closeRef} type="button" className="dshsp-dialog-close" onClick={onClose} aria-label="关闭技能详情">×</button>
        </header>

        <div className="dshsp-dialog-summary">
          <div>{skill.description}</div>
          {skill.whenToUse ? <div className="dshsp-dialog-when">{skill.whenToUse}</div> : null}
        </div>

        {detailLoading ? <div className="dshsp-dialog-message">正在读取技能详情…</div> : null}
        {detailError ? <div className="dshsp-dialog-message is-error">读取失败：{detailError}</div> : null}
        {detail !== null ? (
          <div className="dshsp-browser">
            <aside className="dshsp-tree-pane" aria-label="技能文件树">
              <div className="dshsp-pane-head">
                <span>技能文件</span>
                {detail.treeTruncated ? <span className="dshsp-pane-note">已截断</span> : null}
              </div>
              <div className="dshsp-directory-note">
                {detail.directoryAvailable
                  ? '安全模式：仅显示入口正文明确引用的本地文件。'
                  : '该技能没有独立的本地目录，仅显示入口文件。'}
              </div>
              <SkillFileTree files={detail.files} selectedPath={selectedPath} onSelect={setSelectedPath} />
            </aside>

            <section className="dshsp-viewer" aria-busy={fileView?.loading === true}>
              <div className="dshsp-pane-head dshsp-viewer-head">
                <span className="dshsp-viewer-path" title={selectedPath ?? undefined}>{selectedPath ?? '选择文件'}</span>
                {displayedSize === undefined ? null : <span className="dshsp-pane-note">{formatSize(displayedSize)}</span>}
              </div>
              {fileView?.loading ? <div className="dshsp-file-message" role="status" aria-live="polite">正在读取文件…</div> : null}
              {fileView?.error ? (
                <div role="alert" className={`dshsp-file-message${fileView.fallback ? ' is-warning' : ' is-error'}`}>
                  {fileView.fallback ? `原始文件读取失败，当前显示技能正文：${fileView.error}` : `读取失败：${fileView.error}`}
                </div>
              ) : null}
              {fileView?.content !== null && fileView?.content !== undefined
                ? <pre className="dshsp-content">{fileView.content || '（文件为空）'}</pre>
                : !fileView?.loading && !fileView?.error
                  ? <div className="dshsp-file-placeholder">请从左侧选择文件</div>
                  : null}
            </section>
          </div>
        ) : null}
      </div>
    </dialog>
  )
}

function SkillRow({ skill, onOpen }: { skill: SkillItem; onOpen: () => void }) {
  return (
    <div className="dshsp-item">
      <button
        type="button"
        className="dshsp-row"
        aria-haspopup="dialog"
        onClick={onOpen}
      >
        <span className="dshsp-name">
          {skill.name}
          <span className="dshsp-provider">{skill.provider}</span>
        </span>
        <span className="dshsp-description">
          {skill.description}
          {skill.whenToUse ? <span className="dshsp-when">{skill.whenToUse}</span> : null}
        </span>
        <span className="dshsp-source">{sourceLabel(skill.source)}</span>
        <span className="dshsp-status-cell">
          <span className={`dshsp-status is-${skill.status}`}>{STATUS_LABELS[skill.status]}</span>
          <span className="dshsp-chevron" aria-hidden="true">›</span>
        </span>
      </button>
    </div>
  )
}

function SkillGroup({
  title,
  skills,
  onSelect,
}: {
  title: string
  skills: readonly SkillItem[]
  onSelect: (skill: SkillItem) => void
}) {
  return (
    <section className="dshsp-group">
      <div className="dshsp-group-head">
        <span className="dshsp-group-title">{title}</span>
        <span className="dshsp-count">{skills.length}</span>
      </div>
      {skills.length === 0
        ? <div className="dshsp-empty">暂无技能</div>
        : (
          <div className="dshsp-list">
            {skills.map((skill) => (
              <SkillRow key={skill.name} skill={skill} onOpen={() => onSelect(skill)} />
            ))}
          </div>
        )}
    </section>
  )
}

function CatalogPage({ state, global }: { state: CatalogState; global: boolean }) {
  const [selectedSkill, setSelectedSkill] = useState<SkillItem | null>(null)

  useEffect(() => setSelectedSkill(null), [global, state.data?.sessionId])

  if (state.data === null) {
    return (
      <div className={`dshsp-page${global ? ' is-settings' : ''}`}>
        <div className={`dshsp-message${state.error ? ' is-error' : ''}`}>
          {state.error ? `技能清单读取失败：${state.error}` : '正在读取技能清单…'}
        </div>
      </div>
    )
  }

  const skills = state.data.skills
  const loaded = skills.filter((skill) => skill.status === 'loaded').length
  const project = customSkillsLast(skills.filter((skill) => skill.scope === 'project'))
  const shared = customSkillsLast(skills.filter((skill) => skill.scope === 'global'))
  const sessionId = state.data.sessionId

  return (
    <div className={`dshsp-page${global ? ' is-settings' : ''}`}>
      <header className="dshsp-head">
        <div>
          <h2 className="dshsp-title">{global ? '全局技能' : '会话技能'}</h2>
          <p className="dshsp-subtitle">
            {global
              ? 'Host 全局层中的技能；项目技能只在对应会话页显示。'
              : '当前会话可见的技能目录；加载状态来自该会话的持久日志。'}
            {' 点击技能行可在对话框中浏览正文、声明资源文件树和文件内容。'}
            {state.error ? ` 最近一次更新失败：${state.error}` : ''}
          </p>
        </div>
        <div className="dshsp-summary">
          {global ? `${skills.length} 项` : `${skills.length} 项 · 已加载 ${loaded}`}
        </div>
      </header>
      {!state.data.complete ? <p className="dshsp-incomplete">技能来源仍在更新，当前清单可能不完整。</p> : null}
      {global
        ? <SkillGroup title="全局技能" skills={skills} onSelect={setSelectedSkill} />
        : (
          <>
            <SkillGroup title="项目技能" skills={project} onSelect={setSelectedSkill} />
            <SkillGroup title="全局技能" skills={shared} onSelect={setSelectedSkill} />
          </>
        )}
      {selectedSkill ? (
        <SkillDialog
          key={`${sessionId ?? 'global'}:${selectedSkill.name}`}
          skill={selectedSkill}
          {...(sessionId === undefined ? {} : { sessionId })}
          onClose={() => setSelectedSkill(null)}
        />
      ) : null}
    </div>
  )
}

export function SessionSkillView({ sessionId, useSession }: ConversationViewProps) {
  // 全字段可选访问：将来 DSH 再改快照形状时，这里退化为「仅 15 秒轮询」而不是崩溃。
  const revision = useSession((session) => [
    session.running ? '1' : '0',
    session.removed ? '1' : '0',
    String(session.queue?.length ?? 0),
    String(session.pendingSubmissions?.length ?? 0),
  ].join(':'))
  const state = useCatalog(sessionId, revision)
  return <CatalogPage state={state} global={false} />
}

export function GlobalSkillView() {
  const revision = useMemo(() => 'global', [])
  const state = useCatalog(undefined, revision)
  return <CatalogPage state={state} global />
}
