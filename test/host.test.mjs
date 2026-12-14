import assert from 'node:assert/strict'
import test from 'node:test'

import plugin, { apply, inject, name } from '../lib/host.js'

const BASE = '/api/dsh-desktop-power-menu'

function setup(services = {}) {
  const routes = new Map()
  const ctx = {
    effect(fn) {
      const dispose = fn()
      return typeof dispose === 'function' ? dispose : () => {}
    },
    connection: {
      fetch: {
        register(route) {
          routes.set(route.path, route)
          return () => {}
        },
      },
    },
    get(service) {
      return services[service]
    },
    root: { get() {} },
  }
  apply(ctx)
  return { ctx, routes }
}

test('manifest exports the desktop power plugin', () => {
  assert.equal(name, 'dsh-desktop-power-menu')
  assert.deepEqual(inject, ['connection'])
  assert.equal(plugin.name, name)
  assert.equal(plugin.apply, apply)
})

test('registers the five owner API routes', () => {
  const { routes } = setup()
  assert.deepEqual([...routes.keys()].sort(), [
    `${BASE}/health`,
    `${BASE}/plan`,
    `${BASE}/restart`,
    `${BASE}/shutdown`,
    `${BASE}/tasks`,
  ])
  assert.deepEqual(routes.get(`${BASE}/health`).methods, ['GET'])
  assert.deepEqual(routes.get(`${BASE}/shutdown`).methods, ['POST'])
  assert.equal(routes.get(`${BASE}/shutdown`).requestBody, 'buffered')
  assert.equal(routes.get(`${BASE}/health`).requestBody, undefined)
})

test('health and plan report a non-desktop Node host safely', async () => {
  const { routes } = setup()
  const health = await routes.get(`${BASE}/health`).fetch(new Request(`http://127.0.0.1${BASE}/health`))
  assert.equal(health.status, 200)
  assert.equal((await health.json()).desktop, false)

  const plan = await routes.get(`${BASE}/plan`).fetch(new Request(`http://127.0.0.1${BASE}/plan`))
  assert.equal(plan.status, 200)
  const body = await plan.json()
  assert.equal(body.ok, false)
  assert.equal(body.desktop, false)
  assert.ok(Array.isArray(body.reasons))
})

test('tasks mirrors running agents, queued turns and owned jobs', async () => {
  const agents = {
    list: () => [
      {
        id: 'a1',
        session: 's1',
        status: 'running',
        inbox: { nextTurn: [{}], nextStep: [] },
      },
      { id: 'a2', session: 's2', status: 'idle', inbox: { nextTurn: [], nextStep: [] } },
    ],
  }
  const jobs = {
    list: (owner) => {
      if (owner === 'a1') return [{ id: 'j1', owner: 'a1', kind: 'shell', label: 'build', status: 'running' }]
      return [{ id: 'j2', kind: 'shell', label: 'orphan', status: 'stopping' }]
    },
  }
  const titles = { get: (id) => ({ title: id === 's1' ? 'Main task' : 'Other' }) }
  const { routes } = setup({ agents, jobs, sessionTitle: titles })
  const response = await routes.get(`${BASE}/tasks`).fetch(new Request(`http://127.0.0.1${BASE}/tasks`))
  assert.equal(response.status, 200)
  const body = await response.json()
  assert.equal(body.available, true)
  assert.equal(body.active, true)
  assert.equal(body.total, 2)
  assert.equal(body.sessions.length, 1)
  assert.equal(body.sessions[0].title, 'Main task')
  assert.equal(body.sessions[0].queued, 1)
  assert.equal(body.sessions[0].jobs[0].label, 'build')
  assert.equal(body.ownerless.length, 1)
  assert.equal(body.ownerless[0].label, 'orphan')
})

test('shutdown refuses to run outside the Electron desktop host', async () => {
  const { routes } = setup()
  const response = await routes.get(`${BASE}/shutdown`).fetch(new Request(`http://127.0.0.1${BASE}/shutdown`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  }))
  assert.equal(response.status, 409)
  const body = await response.json()
  assert.equal(body.ok, false)
  assert.match(body.error, /桌面版/u)
})
