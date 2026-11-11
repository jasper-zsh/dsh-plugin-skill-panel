import assert from 'node:assert/strict'
import test from 'node:test'
import { apply } from '../lib/index.js'

for (const sessionId of [undefined, 'cold-session']) {
  for (const endpoint of ['catalog', 'detail', 'file']) {
    test(`${endpoint} holds and releases the rc.2 preset scope (${sessionId ?? 'global'})`, async () => {
      const scope = {}
      let released = false
      let acquired = 0
      const skill = { name: 'example', description: 'Example', content: 'hello', source: 'global-agents', provider: 'test', invocation: { modelInvocable: true, userInvocable: true } }
      const registry = {
        async snapshot(options) {
          assert.equal(options.scope, scope)
          assert.equal(released, false)
          return { skills: [skill], complete: true }
        },
        async get(name, options) {
          assert.equal(options.scope, scope)
          assert.equal(released, false)
          return skill
        },
      }
      const routes = new Map()
      const ctx = {
        effect: (fn) => fn(),
        webServer: { register: (route) => { routes.set(route.path, route); return () => {} } },
        skills: registry,
        sessions: { get: () => ({ header: { agentPreset: 'custom' }, snapshotEvents: () => [] }) },
        agents: { get: () => undefined },
        agentPresets: {
          async acquireScope(id) {
            assert.equal(id, sessionId ? 'custom' : undefined)
            acquired++
            return { key: scope, async [Symbol.asyncDispose]() { released = true } }
          },
        },
        logger: { warn: () => {} },
      }
      apply(ctx)
      const params = new URLSearchParams({ name: 'example', path: 'SKILL.md' })
      if (sessionId) params.set('sessionId', sessionId)
      let body
      const res = { statusCode: 0, setHeader() {}, end(text) { body = JSON.parse(text) } }
      await routes.get(`/skill-panel/${endpoint}.json`).handler({ method: 'GET', url: `/?${params}` }, res)
      assert.equal(res.statusCode, 200, JSON.stringify(body))
      assert.equal(acquired, 1)
      assert.equal(released, true)
    })
  }
}
