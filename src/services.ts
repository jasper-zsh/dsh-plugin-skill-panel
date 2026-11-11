interface SkillInvocationPolicyLike {
  readonly modelInvocable: boolean
  readonly userInvocable: boolean
}

export interface SkillSummaryLike {
  readonly name: string
  readonly description: string
  readonly whenToUse?: string
  readonly invocation: SkillInvocationPolicyLike
  readonly source: string
  readonly provider: string
}

type SkillResourceBaseLike =
  | { readonly kind: 'directory'; readonly path: string }
  | { readonly kind: 'url'; readonly url: string }
  | { readonly kind: 'opaque'; readonly description: string }

export interface SkillDefinitionLike extends SkillSummaryLike {
  readonly content: string
  readonly path?: string
  readonly resourceBase?: SkillResourceBaseLike
}

export interface SkillSnapshotLike {
  readonly skills: readonly SkillSummaryLike[]
  readonly complete: boolean
}

export interface SkillRegistryLike {
  snapshot(options?: { cwd?: string; scope?: unknown; signal?: AbortSignal }): Promise<SkillSnapshotLike>
  get(
    name: string,
    options?: { cwd?: string; scope?: unknown; signal?: AbortSignal },
  ): Promise<SkillDefinitionLike | undefined>
}

export interface SessionEventLike {
  readonly type: string
  readonly data: unknown
}

export interface SessionLike {
  readonly id: string
  readonly header: { readonly cwd?: string; readonly agentPreset?: string }
  /**
   * DSH 2.x：Session 事件日志已私有化，公开读取面是 `snapshotEvents(from?, to?)`
   * （返回冻结数组）。旧的可迭代 `session.events` 属性已移除，直接访问得到
   * undefined，for-of 时抛 "events is not iterable"。
   */
  snapshotEvents(from?: number, to?: number): readonly SessionEventLike[]
}

interface SessionStoreLike {
  get(id: string): SessionLike | undefined
}

interface AgentLike {
  readonly ctx: unknown
  readonly session: SessionLike
}

interface AgentStoreLike {
  get(id: string): AgentLike | undefined
}

interface AgentPresetRegistryLike {
  serviceFor(agent: AgentLike, name: 'skills'): SkillRegistryLike | undefined
  acquireScope(id?: string): Promise<{ readonly key: unknown } & AsyncDisposable>
}

interface WebResponseLike {
  statusCode: number
  setHeader(name: string, value: string): void
  end(data?: string): void
}

interface WebRequestLike {
  method?: string
  url?: string
}

interface WebServerLike {
  register(route: {
    kind: 'exact'
    path: string
    handler(req: WebRequestLike, res: WebResponseLike): void | Promise<void>
  }): () => void
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    webServer: WebServerLike
    skills: SkillRegistryLike
    sessions: SessionStoreLike
    agents: AgentStoreLike
    agentPresets: AgentPresetRegistryLike
  }
}
