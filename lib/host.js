/**
 * dsh-desktop-power-menu — Host half.
 *
 * Exposes a tiny owner-only HTTP API to the DSH desktop renderer:
 *   GET  /api/dsh-desktop-power-menu/health
 *   GET  /api/dsh-desktop-power-menu/plan
 *   GET  /api/dsh-desktop-power-menu/tasks
 *   POST /api/dsh-desktop-power-menu/shutdown
 *   POST /api/dsh-desktop-power-menu/restart
 *
 * The destructive actions are handed to a detached helper that closes the
 * Electron main window gracefully, waits for the process tree to exit, and
 * (for a restart) relaunches the same executable with its original arguments.
 */

import { spawn } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const name = 'dsh-desktop-power-menu'
export const inject = ['connection']

const BASE = '/api/dsh-desktop-power-menu'
const HELPER = fileURLToPath(new URL('./helper.cjs', import.meta.url))
const STATE_DIR = join(homedir(), '.dsh', 'dsh-desktop-power-menu')
const LOG_PATH = join(STATE_DIR, 'power-menu.log')

/** At-most-once latch: restart and shutdown both end this process. */
let pending = null

function note(line) {
  try {
    mkdirSync(STATE_DIR, { recursive: true })
    appendFileSync(LOG_PATH, `${new Date().toISOString()} ${line}\n`, 'utf8')
  } catch {
    /* diagnostics must never break the action */
  }
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

function lookup(ctx, service) {
  try {
    if (typeof ctx.get === 'function') {
      const direct = ctx.get(service)
      if (direct !== undefined && direct !== null) return direct
    }
  } catch {
    /* fall through to the root lookup */
  }
  try {
    const root = ctx.root
    return typeof root?.get === 'function' ? root.get(service) : undefined
  } catch {
    return undefined
  }
}

/** Whether this host is the desktop build's child (Electron main as parent). */
function desktopTarget() {
  if (process.env.ELECTRON_RUN_AS_NODE !== '1') return null
  const mainPid = process.ppid
  if (!Number.isInteger(mainPid) || mainPid <= 1) return null
  const exe = process.execPath
  if (typeof exe !== 'string' || exe === '') return null
  const base = basename(exe).toLowerCase()
  // A plugin-spawned node.exe inherits ELECTRON_RUN_AS_NODE=1. Never mistake
  // it for the desktop executable: killing it would be a silent misfire.
  if (base === 'node.exe' || base === 'node') return null
  return { mainPid, exe, hostPid: process.pid }
}

function resolvePort(ctx) {
  const web = lookup(ctx, 'webServer')
  try {
    const origin = typeof web?.getOrigin === 'function' ? web.getOrigin() : null
    if (typeof origin === 'string') {
      const port = Number(new URL(origin).port)
      if (Number.isInteger(port) && port > 0) return port
    }
  } catch {
    /* fall through */
  }
  try {
    const port = web?.port
    if (Number.isInteger(port) && port > 0) return port
  } catch {
    /* fall through */
  }
  try {
    const address = web?.server?.address?.()
    if (address !== null && typeof address === 'object' && Number.isInteger(address.port) && address.port > 0) {
      return address.port
    }
  } catch {
    /* fall through */
  }
  return null
}

function jobRow(job) {
  return {
    id: String(job.id ?? ''),
    kind: String(job.kind ?? ''),
    label: String(job.label ?? job.kind ?? ''),
    status: String(job.status ?? ''),
    progress: typeof job.progress === 'string' ? job.progress : '',
    startedAt: Number.isFinite(job.startedAt) ? job.startedAt : null,
  }
}

function isLiveJob(job) {
  return job !== null && typeof job === 'object' && (job.status === 'running' || job.status === 'stopping')
}

/**
 * Snapshot of the work a power transition would interrupt.
 *
 * Mirrors the desktop build's own quit inspection: a session counts as busy
 * when its agent is running, when its inbox still holds queued or steering
 * messages, or when it owns a live job. Every service is optional so an older
 * or non-desktop host simply reports no known tasks.
 */
function collectTasks(ctx) {
  const agents = lookup(ctx, 'agents')
  if (agents === null || typeof agents !== 'object' || typeof agents.list !== 'function') {
    return { available: false, active: false, total: 0, sessions: [], ownerless: [] }
  }
  const jobs = lookup(ctx, 'jobs')
  const titles = lookup(ctx, 'sessionTitle')

  const listJobs = (owner) => {
    try {
      const rows = typeof jobs?.list === 'function' ? jobs.list(owner) : undefined
      return Array.isArray(rows) ? rows : []
    } catch {
      return []
    }
  }

  const titleOf = (agent) => {
    try {
      const snapshot = typeof titles?.get === 'function' ? titles.get(agent.session) : undefined
      return typeof snapshot?.title === 'string' ? snapshot.title : ''
    } catch {
      return ''
    }
  }

  let live = []
  try {
    const rows = agents.list()
    if (Array.isArray(rows)) live = rows
  } catch {
    live = []
  }

  const sessions = []
  for (const agent of live) {
    if (agent === null || typeof agent !== 'object') continue
    const running = agent.status === 'running'
    const queuedTurn = Array.isArray(agent.inbox?.nextTurn) ? agent.inbox.nextTurn.length : 0
    const queuedStep = Array.isArray(agent.inbox?.nextStep) ? agent.inbox.nextStep.length : 0
    // jobs.list(caller) also returns every unowned job; keep only this
    // session's own so an ownerless job is listed once, under `ownerless`.
    const owned = listJobs(agent.id)
      .filter((job) => job.owner !== undefined && job.owner !== null && String(job.owner) === String(agent.id))
      .filter(isLiveJob)
      .map(jobRow)
    const queued = queuedTurn + queuedStep
    if (!running && queued === 0 && owned.length === 0) continue
    sessions.push({
      id: String(agent.id ?? ''),
      title: titleOf(agent),
      status: running ? 'running' : 'idle',
      queued,
      jobs: owned,
    })
  }

  // A live job without a live owner would still be terminated by the transition.
  const ownerless = listJobs(undefined)
    .filter((job) => isLiveJob(job) && (job.owner === undefined || job.owner === null))
    .map(jobRow)

  return {
    available: true,
    active: sessions.length > 0 || ownerless.length > 0,
    total: sessions.length + ownerless.length,
    sessions,
    ownerless,
  }
}

/**
 * Write the handoff file and start the detached helper.
 * @param {'shutdown'|'restart'} mode
 * @param {object} ctx
 */
function schedule(mode, ctx) {
  if (pending !== null) {
    return { ok: false, status: 409, error: `已有电源操作正在进行：${pending}` }
  }
  const target = desktopTarget()
  if (target === null) {
    return {
      ok: false,
      status: 409,
      error: '仅支持 DeepSeek Harness 桌面版（当前是 dsh web，请在终端中使用系统命令）',
    }
  }
  if (!existsSync(HELPER)) return { ok: false, status: 500, error: `helper missing: ${HELPER}` }

  pending = mode
  try {
    mkdirSync(STATE_DIR, { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/gu, '-').slice(0, 23)
    const handoffPath = join(STATE_DIR, `handoff-${mode}-${stamp}.json`)
    const logPath = join(STATE_DIR, `helper-${mode}-${stamp}.log`)
    const handoff = {
      mode,
      mainPid: target.mainPid,
      hostPid: target.hostPid,
      exe: target.exe,
      port: resolvePort(ctx),
      delayMs: 1200,
      logPath,
      handoffPath,
      startedAt: new Date().toISOString(),
    }
    writeFileSync(handoffPath, JSON.stringify(handoff, null, 2), 'utf8')
    note(`${mode}: scheduled main=${String(target.mainPid)} host=${String(target.hostPid)} exe=${target.exe} port=${String(handoff.port)} log=${logPath}`)

    const helper = spawn(process.execPath, [HELPER, handoffPath], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
      cwd: dirname(HELPER),
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    })
    helper.on('error', (error) => {
      note(`${mode}: helper spawn error: ${String(error?.message ?? error)}`)
      pending = null
    })
    helper.unref()
    note(`${mode}: helper pid=${String(helper.pid)}`)
    return { ok: true, status: 202, mode }
  } catch (error) {
    pending = null
    const message = error instanceof Error ? error.message : String(error)
    note(`${mode}: failed to schedule: ${message}`)
    return { ok: false, status: 500, error: message }
  }
}

function healthPayload() {
  return { ok: true, desktop: desktopTarget() !== null, pending }
}

function planPayload() {
  const target = desktopTarget()
  const reasons = []
  if (target === null) reasons.push('not a desktop host, or the executable looks like node')
  if (!existsSync(HELPER)) reasons.push(`helper missing: ${HELPER}`)
  if (target !== null && !existsSync(target.exe)) reasons.push(`executable missing: ${target.exe}`)
  return {
    ok: reasons.length === 0,
    desktop: target !== null,
    target,
    helper: HELPER,
    logPath: LOG_PATH,
    pending,
    reasons,
  }
}

export function apply(ctx) {
  const connection = ctx.connection
  if (connection === null || typeof connection !== 'object' || typeof connection.fetch?.register !== 'function') {
    note('connection.fetch.register is unavailable; plugin routes were not installed')
    return
  }

  const route = (path, methods, handler) => {
    ctx.effect(() => connection.fetch.register({
      path: `${BASE}/${path}`,
      methods,
      ...(methods.includes('POST') ? { requestBody: 'buffered' } : {}),
      fetch: async (request) => handler(request),
    }), `dsh-desktop-power-menu: ${path} route`)
  }

  route('health', ['GET'], async () => jsonResponse(healthPayload()))
  route('plan', ['GET'], async () => jsonResponse(planPayload()))
  route('tasks', ['GET'], async () => jsonResponse({ ok: true, ...collectTasks(ctx) }))

  for (const action of ['shutdown', 'restart']) {
    route(action, ['POST'], async () => {
      const result = schedule(action, ctx)
      return jsonResponse(result, result.status ?? 500)
    })
  }

  try {
    const web = lookup(ctx, 'webServer')
    note(`routes ready on ${baseOrigin(web)}; desktop=${desktopTarget() !== null} helper=${existsSync(HELPER)}`)
  } catch {
    /* diagnostics only */
  }
}

function baseOrigin(web) {
  try {
    const origin = typeof web?.getOrigin === 'function' ? web.getOrigin() : null
    if (typeof origin === 'string') return origin
  } catch {
    /* ignore */
  }
  return `port ${String(web?.port ?? 'unknown')}`
}

// Some installers/loaders unwrap ESM imports through `default`; keep both
// shapes so a Git install behaves like the locally linked package.
export default { name, inject, apply }
