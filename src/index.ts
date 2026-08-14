import type { Context } from '@deepseek-ai/cordis'
import {
  CatalogRequestError,
  createCatalogView,
  createSkillDetailView,
  createSkillFileView,
} from './catalog'
import type {
  SkillCatalogView,
  SkillDetailView,
  SkillFileContentView,
  SkillPanelError,
} from './types'
import './services'

export const name = 'skill-panel'
export const inject = ['webServer', 'skills', 'sessions', 'agents', 'agentPresets']

const CATALOG_PATH = '/skill-panel/catalog.json'
const DETAIL_PATH = '/skill-panel/detail.json'
const FILE_PATH = '/skill-panel/file.json'

export function apply(ctx: Context) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: CATALOG_PATH,
    async handler(req, res) {
      const json = (status: number, data: SkillCatalogView | SkillPanelError) => {
        res.statusCode = status
        res.setHeader('content-type', 'application/json; charset=utf-8')
        res.setHeader('cache-control', 'no-store')
        res.end(JSON.stringify(data))
      }

      if (req.method !== 'GET') {
        json(405, { error: 'method not allowed', fetchedAt: new Date().toISOString() })
        return
      }

      try {
        const url = new URL(req.url || '/', 'http://127.0.0.1')
        const value = url.searchParams.get('sessionId')
        const sessionId = value === null || value.trim() === '' ? undefined : value.trim()
        json(200, await createCatalogView(ctx, sessionId))
      } catch (error) {
        const status = error instanceof CatalogRequestError ? error.status : 500
        const message = error instanceof CatalogRequestError ? error.message : 'skill catalog query failed'
        if (status >= 500) ctx.logger.warn(`skill-panel: ${String(error)}`)
        json(status, { error: message, fetchedAt: new Date().toISOString() })
      }
    },
  }))

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: DETAIL_PATH,
    async handler(req, res) {
      const json = (status: number, data: SkillDetailView | SkillPanelError) => {
        res.statusCode = status
        res.setHeader('content-type', 'application/json; charset=utf-8')
        res.setHeader('cache-control', 'no-store')
        res.end(JSON.stringify(data))
      }

      if (req.method !== 'GET') {
        json(405, { error: 'method not allowed', fetchedAt: new Date().toISOString() })
        return
      }

      try {
        const url = new URL(req.url || '/', 'http://127.0.0.1')
        const name = url.searchParams.get('name')?.trim()
        if (!name) throw new CatalogRequestError(400, 'skill name is required')
        const value = url.searchParams.get('sessionId')
        const sessionId = value === null || value.trim() === '' ? undefined : value.trim()
        json(200, await createSkillDetailView(ctx, name, sessionId))
      } catch (error) {
        const status = error instanceof CatalogRequestError ? error.status : 500
        const message = error instanceof CatalogRequestError ? error.message : 'skill detail query failed'
        if (status >= 500) ctx.logger.warn(`skill-panel: ${String(error)}`)
        json(status, { error: message, fetchedAt: new Date().toISOString() })
      }
    },
  }))

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: FILE_PATH,
    async handler(req, res) {
      const json = (status: number, data: SkillFileContentView | SkillPanelError) => {
        res.statusCode = status
        res.setHeader('content-type', 'application/json; charset=utf-8')
        res.setHeader('cache-control', 'no-store')
        res.end(JSON.stringify(data))
      }

      if (req.method !== 'GET') {
        json(405, { error: 'method not allowed', fetchedAt: new Date().toISOString() })
        return
      }

      try {
        const url = new URL(req.url || '/', 'http://127.0.0.1')
        const name = url.searchParams.get('name')?.trim()
        const path = url.searchParams.get('path')
        if (!name) throw new CatalogRequestError(400, 'skill name is required')
        if (path === null || path.length === 0) throw new CatalogRequestError(400, 'skill file path is required')
        const value = url.searchParams.get('sessionId')
        const sessionId = value === null || value.trim() === '' ? undefined : value.trim()
        json(200, await createSkillFileView(ctx, name, path, sessionId))
      } catch (error) {
        const status = error instanceof CatalogRequestError ? error.status : 500
        const message = error instanceof CatalogRequestError ? error.message : 'skill file query failed'
        if (status >= 500) ctx.logger.warn(`skill-panel: ${String(error)}`)
        json(status, { error: message, fetchedAt: new Date().toISOString() })
      }
    },
  }))
}
