/**
 * dsh-desktop-power-menu — Client half.
 *
 * Adds a compact power entry to the lower-left sidebar, directly below the
 * signed-in account row. Opening it shows three actions:
 *
 *   刷新页面 — rebuild the renderer only; the host, sessions and jobs survive
 *   关闭 DSH — end the whole desktop app (graceful host shutdown)
 *   重启 DSH — end it and relaunch the same executable
 *
 * The official `sidebar.footer.action` slot renders above the account row, so
 * this component places a hidden slot anchor there and portals its visible row
 * into the same sidebar's footer, immediately after the account area.
 *
 * Bundle format required by DSH's client module loader.
 */
window.__ModuleLoader__.load({
  id: 'dsh-desktop-power-menu',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports

    const react = require('react')
    const h = react.createElement

    let createPortal = null
    try {
      createPortal = require('react-dom').createPortal
    } catch {
      createPortal = null
    }

    const inject = ['slots']
    const API_BASE = '/api/dsh-desktop-power-menu'
    const CSS_ID = 'dsh-desktop-power-menu-css'

    const CSS = [
      '.dshdpm-host{display:block;flex:none;width:100%;box-sizing:border-box;padding:0 2px 6px}',
      '.dshdpm-host[data-wide="false"]{width:auto;padding:0}',
      '.dshdpm-entry{display:flex;align-items:center;gap:8px;width:100%;height:44px;box-sizing:border-box;margin:0;padding:6px;border:none;border-radius:var(--dsw-radius-md,12px);background:transparent;color:var(--dsw-alias-label-primary,#1b1b20);font-family:inherit;font-size:14px;line-height:1;text-align:left;cursor:pointer;-webkit-app-region:no-drag;transition:background .14s ease,color .14s ease}',
      '.dshdpm-entry:hover,.dshdpm-entry[aria-expanded="true"]{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06))}',
      '.dshdpm-entry:active{background:var(--dsw-alias-interactive-bg-active,rgba(0,0,0,.1))}',
      '.dshdpm-entry:focus-visible{outline:2px solid var(--dsw-alias-state-focus,#4d6bfe);outline-offset:1px}',
      '.dshdpm-entry:disabled{opacity:.55;cursor:default}',
      '.dshdpm-entry-icon{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;flex:none;color:var(--dsw-alias-label-secondary,#5f5f66)}',
      '.dshdpm-entry:hover .dshdpm-entry-icon,.dshdpm-entry[aria-expanded="true"] .dshdpm-entry-icon{color:var(--dsw-alias-label-primary,#1b1b20)}',
      '.dshdpm-entry-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dshdpm-entry-chevron{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;flex:none;color:var(--dsw-alias-label-tertiary,#8a8a93)}',
      '.dshdpm-entry[data-wide="false"]{justify-content:center;width:36px;height:36px;padding:0;gap:0}',
      '.dshdpm-entry[data-wide="false"] .dshdpm-entry-label,.dshdpm-entry[data-wide="false"] .dshdpm-entry-chevron{display:none}',
      '.dshdpm-menu{position:fixed;z-index:2147482000;box-sizing:border-box;width:208px;padding:6px;border-radius:13px;background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.08));box-shadow:0 14px 36px rgba(0,0,0,.18),0 3px 10px rgba(0,0,0,.08);-webkit-app-region:no-drag;animation:dshdpm-pop .12s ease-out}',
      '.dshdpm-menu-title{display:flex;align-items:center;gap:8px;margin:0;padding:6px 12px 8px;color:var(--dsw-alias-label-secondary,#5f5f66);font-size:12px;font-weight:500;line-height:1.2;letter-spacing:.04em}',
      '.dshdpm-item{display:flex;align-items:center;gap:13px;width:100%;height:42px;padding:0 12px;border:none;border-radius:9px;background:transparent;color:var(--dsw-alias-label-primary,#1b1b20);font-family:inherit;font-size:14px;line-height:1;text-align:left;cursor:pointer;outline:none}',
      '.dshdpm-item:hover,.dshdpm-item:focus-visible{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06))}',
      '.dshdpm-item:active{background:var(--dsw-alias-interactive-bg-active,rgba(0,0,0,.1))}',
      '.dshdpm-icon{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;flex:none;color:var(--dsw-alias-label-secondary,#5f5f66)}',
      '.dshdpm-item:hover .dshdpm-icon,.dshdpm-item:focus-visible .dshdpm-icon{color:var(--dsw-alias-label-primary,#1b1b20)}',
      '.dshdpm-label{flex:1;white-space:nowrap}',
      '.dshdpm-overlay{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(10,10,14,.22);backdrop-filter:blur(1.5px);-webkit-backdrop-filter:blur(1.5px);animation:dshdpm-fade .16s ease-out}',
      '.dshdpm-toast{display:flex;align-items:center;gap:12px;padding:16px 22px;border-radius:13px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1b1b20);font-size:14px;box-shadow:0 16px 44px rgba(0,0,0,.24)}',
      '.dshdpm-spinner{width:16px;height:16px;flex:none;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:dshdpm-spin .8s linear infinite}',
      '.dshdpm-error{position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483001;max-width:min(520px,calc(100vw - 32px));box-sizing:border-box;padding:10px 14px;border-radius:10px;background:var(--dsw-alias-state-error-primary,#c62828);color:#fff;font-size:13px;line-height:1.45;box-shadow:0 10px 28px rgba(0,0,0,.24)}',
      '.dshdpm-confirm{position:relative;box-sizing:border-box;display:flex;flex-direction:column;width:min(430px,calc(100vw - 40px));max-height:min(560px,calc(100vh - 80px));padding:20px 20px 16px;border-radius:16px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1b1b20);border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.08));box-shadow:0 26px 70px rgba(0,0,0,.32);animation:dshdpm-pop .14s ease-out}',
      '.dshdpm-confirm-title{margin:0 0 6px;font-size:16px;font-weight:600;line-height:1.4}',
      '.dshdpm-confirm-sub{margin:0 0 14px;font-size:13px;line-height:1.5;color:var(--dsw-alias-label-secondary,#5f5f66)}',
      '.dshdpm-tasklist{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:8px;margin:0 0 16px;padding:0;list-style:none}',
      '.dshdpm-task{display:flex;flex-direction:column;gap:4px;padding:10px 12px;border-radius:10px;background:var(--dsw-alias-bg-layer-2,rgba(0,0,0,.035))}',
      '.dshdpm-task-head{display:flex;align-items:baseline;gap:8px;font-size:13.5px;font-weight:600;line-height:1.35}',
      '.dshdpm-task-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dshdpm-task-badge{flex:none;padding:1px 7px;border-radius:999px;background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06));color:var(--dsw-alias-label-secondary,#5f5f66);font-size:11px;font-weight:500}',
      '.dshdpm-task-job{font-size:12.5px;line-height:1.45;color:var(--dsw-alias-label-secondary,#5f5f66);overflow-wrap:anywhere}',
      '.dshdpm-actions{display:flex;flex:none;justify-content:flex-end;gap:10px}',
      '.dshdpm-btn{height:34px;padding:0 16px;border:1px solid transparent;border-radius:9px;background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06));color:var(--dsw-alias-label-primary,#1b1b20);font-family:inherit;font-size:13.5px;line-height:1;cursor:pointer}',
      '.dshdpm-btn:hover{background:var(--dsw-alias-interactive-bg-active,rgba(0,0,0,.1))}',
      '.dshdpm-btn:focus-visible{outline:2px solid var(--dsw-alias-state-focus,#4d6bfe);outline-offset:1px}',
      '.dshdpm-btn-danger{background:var(--dsw-alias-state-error-primary,#c62828);color:#fff}',
      '.dshdpm-btn-danger:hover{filter:brightness(.94);background:var(--dsw-alias-state-error-primary,#c62828)}',
      '@keyframes dshdpm-pop{from{opacity:0;transform:translateY(4px) scale(.985)}to{opacity:1;transform:none}}',
      '@keyframes dshdpm-fade{from{opacity:0}to{opacity:1}}',
      '@keyframes dshdpm-spin{to{transform:rotate(360deg)}}',
    ].join('')

    function ensureCss() {
      if (typeof document === 'undefined') return
      let tag = document.querySelector(`style[data-plugin-css="${CSS_ID}"]`)
      if (tag === null) {
        tag = document.createElement('style')
        tag.dataset.pluginCss = CSS_ID
        document.head.append(tag)
      }
      if (tag.textContent !== CSS) tag.textContent = CSS
    }

    function PowerIcon({ size = 20 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      },
      h('path', { d: 'M12 3.2v8.4' }),
      h('path', { d: 'M6.15 6.55a8 8 0 1 0 11.7 0' }))
    }

    function RestartIcon({ size = 20 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      },
      h('path', { d: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8' }),
      h('path', { d: 'M3 3v5h5' }))
    }

    function RefreshIcon({ size = 20 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      },
      h('path', { d: 'M20.4 12a8.4 8.4 0 1 1-2.46-5.94' }),
      h('path', { d: 'M20.4 4.2v5h-5' }))
    }

    function ChevronIcon({ size = 14 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      }, h('path', { d: 'm8 10 4-4 4 4' }))
    }

    function MenuItem({ icon, label, onSelect, itemRef }) {
      return h('button', {
        type: 'button',
        role: 'menuitem',
        tabIndex: -1,
        ref: itemRef,
        className: 'dshdpm-item',
        onClick: onSelect,
      },
      h('span', { className: 'dshdpm-icon' }, icon),
      h('span', { className: 'dshdpm-label' }, label))
    }

    /** Compact "how long has this been running" label. */
    function formatElapsed(startedAt) {
      if (!Number.isFinite(startedAt)) return ''
      const seconds = Math.max(0, Math.round((Date.now() - startedAt) / 1000))
      if (seconds < 60) return `${String(seconds)} 秒`
      const minutes = Math.floor(seconds / 60)
      if (minutes < 60) return `${String(minutes)} 分 ${String(seconds % 60)} 秒`
      return `${String(Math.floor(minutes / 60))} 小时 ${String(minutes % 60)} 分`
    }

    function jobLine(job, key) {
      const label = typeof job.label === 'string' && job.label !== '' ? job.label : (job.kind || '后台任务')
      const progress = typeof job.progress === 'string' && job.progress !== '' ? ` · ${job.progress}` : ''
      const elapsed = formatElapsed(job.startedAt)
      const suffix = elapsed === '' ? '' : `（已运行 ${elapsed}）`
      return h('div', { className: 'dshdpm-task-job', key }, label + progress + suffix)
    }

    /** The "what exactly is it doing" lines under one session row. */
    function sessionLines(session) {
      const rows = (Array.isArray(session.jobs) ? session.jobs : [])
        .map((job, index) => jobLine(job, 'j-' + String(session.id) + '-' + String(index)))
      if (rows.length === 0 && session.status === 'running') {
        rows.push(h('div', { className: 'dshdpm-task-job', key: 'gen-' + String(session.id) }, '模型正在生成回复'))
      }
      return rows
    }

    function PowerMenuButton({ placement = 'footer', wide = true } = {}) {
      const [open, setOpen] = react.useState(false)
      const [anchor, setAnchor] = react.useState(null)
      const [phase, setPhase] = react.useState(null)
      const [error, setError] = react.useState(null)
      const [confirming, setConfirming] = react.useState(null)
      /** Bumped once a second while the gate is open so the elapsed clocks keep moving. */
      const [, setClock] = react.useState(0)
      const triggerRef = react.useRef(null)
      const menuRef = react.useRef(null)
      const itemRefs = react.useRef([])
      const phaseRef = react.useRef(null)

      ensureCss()

      const place = react.useCallback(() => {
        const el = triggerRef.current
        if (el === null) return
        const rect = el.getBoundingClientRect()
        const menuWidth = 208
        const menuHeight = 180
        const openUp = window.innerHeight - rect.bottom < menuHeight + 16
        const openLeft = window.innerWidth - rect.right < menuWidth + 16
        setAnchor({
          ...(openUp
            ? { bottom: Math.max(8, Math.round(window.innerHeight - rect.top + 8)) }
            : { top: Math.round(rect.bottom + 8) }),
          ...(openLeft
            ? { right: Math.max(8, Math.round(window.innerWidth - rect.right)) }
            : { left: Math.round(rect.left) }),
        })
      }, [])

      react.useEffect(() => {
        if (!open) return undefined
        place()
        const onResize = () => place()
        window.addEventListener('resize', onResize)
        window.addEventListener('scroll', onResize, true)
        return () => {
          window.removeEventListener('resize', onResize)
          window.removeEventListener('scroll', onResize, true)
        }
      }, [open, place])

      react.useEffect(() => {
        if (!open) return undefined
        const onPointerDown = (event) => {
          if (menuRef.current?.contains(event.target)) return
          if (triggerRef.current?.contains(event.target)) return
          setOpen(false)
        }
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            setOpen(false)
            triggerRef.current?.focus()
          }
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKeyDown, true)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKeyDown, true)
        }
      }, [open])

      react.useEffect(() => {
        if (confirming === null) return undefined
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            setConfirming(null)
          }
        }
        document.addEventListener('keydown', onKeyDown, true)
        return () => document.removeEventListener('keydown', onKeyDown, true)
      }, [confirming])

      react.useEffect(() => {
        if (confirming === null) return undefined
        const timer = window.setInterval(() => {
          setClock((tick) => tick + 1)
        }, 1000)
        return () => {
          window.clearInterval(timer)
        }
      }, [confirming])

      react.useEffect(() => {
        if (!open) return
        const first = itemRefs.current[0]
        if (first !== null && first !== undefined) first.focus()
      }, [open])

      react.useEffect(() => {
        if (phase === null) return undefined
        const timer = window.setTimeout(() => {
          if (phaseRef.current !== phase) return
          phaseRef.current = null
          setPhase(null)
          setError('操作超时，DSH 仍在运行。请稍后重试，或查看 ~/.dsh/dsh-desktop-power-menu 中的日志。')
          window.setTimeout(() => setError(null), 9000)
        }, 30000)
        return () => window.clearTimeout(timer)
      }, [phase])

      const onMenuKeyDown = (event) => {
        const items = itemRefs.current.filter(Boolean)
        if (items.length === 0) return
        const index = items.indexOf(document.activeElement)
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          items[(index + 1 + items.length) % items.length].focus()
        } else if (event.key === 'ArrowUp') {
          event.preventDefault()
          items[(index - 1 + items.length) % items.length].focus()
        } else if (event.key === 'Home') {
          event.preventDefault()
          items[0].focus()
        } else if (event.key === 'End') {
          event.preventDefault()
          items[items.length - 1].focus()
        } else if (event.key === 'Tab') {
          setOpen(false)
        }
      }

      /** Reload the renderer only: the host, its sessions and running jobs survive. */
      const reloadPage = () => {
        setOpen(false)
        try {
          window.location.reload()
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err)
          setError(`刷新失败：${message}`)
          window.setTimeout(() => setError(null), 7000)
        }
      }

      /** Fire the transition after the gate above has been cleared. */
      const execute = async (mode) => {
        if (phaseRef.current !== null) return
        phaseRef.current = mode
        setOpen(false)
        setError(null)
        setPhase(mode)
        try {
          const response = await fetch(`${API_BASE}/${mode}`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: '{}',
          })
          let payload = {}
          try {
            payload = await response.json()
          } catch {
            payload = {}
          }
          if (response.status === 401 || response.status === 403) {
            throw new Error(`被应用的安全检查拒绝（HTTP ${response.status}）`)
          }
          if (!response.ok || payload.ok === false) {
            throw new Error(payload.error || `HTTP ${response.status}`)
          }
        } catch (err) {
          phaseRef.current = null
          setPhase(null)
          const message = err instanceof Error ? err.message : String(err)
          setError(`操作未执行：${message}`)
          window.setTimeout(() => setError(null), 7000)
        }
      }

      /**
       * Gate a transition on live work. The host answers with the same
       * agents+jobs snapshot the desktop build uses for its own quit prompt,
       * so an idle app keeps the one-click behavior and a busy one asks.
       */
      const ask = async (mode) => {
        if (phaseRef.current !== null) return
        setOpen(false)
        setError(null)
        let payload = null
        try {
          const response = await fetch(`${API_BASE}/tasks`, {
            method: 'GET',
            credentials: 'same-origin',
            headers: { accept: 'application/json' },
          })
          if (response.ok) payload = await response.json()
        } catch {
          payload = null
        }
        const sessions = payload !== null && Array.isArray(payload.sessions) ? payload.sessions : []
        const ownerless = payload !== null && Array.isArray(payload.ownerless) ? payload.ownerless : []
        if (payload === null || payload.available !== true || payload.active !== true || sessions.length + ownerless.length === 0) {
          void execute(mode)
          return
        }
        setConfirming({ mode, sessions, ownerless })
      }

      const menu = open && h('div', {
        ref: menuRef,
        className: 'dshdpm-menu',
        role: 'menu',
        'data-dshdpm-menu': '',
        'aria-label': '电源菜单',
        style: anchor === null ? { bottom: 64, left: 12 } : anchor,
        onKeyDown: onMenuKeyDown,
      },
      h('div', { className: 'dshdpm-menu-title' }, '电源'),
      h(MenuItem, {
        icon: h(RefreshIcon, { size: 20 }),
        label: '刷新页面',
        itemRef: (el) => { itemRefs.current[0] = el },
        onSelect: reloadPage,
      }),
      h(MenuItem, {
        icon: h(PowerIcon, { size: 20 }),
        label: '关闭 DSH',
        itemRef: (el) => { itemRefs.current[1] = el },
        onSelect: () => ask('shutdown'),
      }),
      h(MenuItem, {
        icon: h(RestartIcon, { size: 20 }),
        label: '重启 DSH',
        itemRef: (el) => { itemRefs.current[2] = el },
        onSelect: () => ask('restart'),
      }))

      const overlay = phase !== null && h('div', { className: 'dshdpm-overlay' },
        h('div', { className: 'dshdpm-toast', role: 'status', 'aria-live': 'assertive' },
          h('span', { className: 'dshdpm-spinner' }),
          h('span', null, phase === 'restart' ? '正在重启 DSH…' : '正在关闭 DSH…')))

      const errorToast = error !== null && h('div', { className: 'dshdpm-error', role: 'alert' }, error)

      const trigger = h('button', {
        ref: triggerRef,
        type: 'button',
        className: 'dshdpm-entry',
        title: '电源',
        'aria-label': '电源菜单',
        'aria-haspopup': 'menu',
        'aria-expanded': open ? 'true' : 'false',
        'data-wide': wide ? 'true' : 'false',
        'data-dshdpm-slot': placement,
        disabled: phase !== null,
        onClick: () => {
          setError(null)
          setOpen((value) => !value)
        },
      },
        h('span', { className: 'dshdpm-entry-icon' }, h(PowerIcon, { size: 20 })),
      h('span', { className: 'dshdpm-entry-label' }, '电源'),
      h('span', { className: 'dshdpm-entry-chevron' }, h(ChevronIcon, { size: 14 })))

      const confirmLayer = confirming !== null && h('div', {
        className: 'dshdpm-overlay',
        onMouseDown: (event) => {
          if (event.target === event.currentTarget) setConfirming(null)
        },
      },
      h('div', {
        className: 'dshdpm-confirm',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': confirming.mode === 'restart' ? '确认重启 DSH' : '确认关闭 DSH',
      },
      h('h2', { className: 'dshdpm-confirm-title' },
        confirming.mode === 'restart' ? '还有任务在跑，确定重启 DSH？' : '还有任务在跑，确定关闭 DSH？'),
      h('p', { className: 'dshdpm-confirm-sub' },
        `${confirming.mode === 'restart' ? '重启' : '关闭'}会立刻打断下面 ${String(confirming.sessions.length + confirming.ownerless.length)} 项工作，进行中的内容不会保留。`),
      h('ul', { className: 'dshdpm-tasklist' },
        confirming.sessions.map((session) => h('li', { className: 'dshdpm-task', key: 's-' + String(session.id) },
          h('div', { className: 'dshdpm-task-head' },
            h('span', { className: 'dshdpm-task-title', title: typeof session.title === 'string' ? session.title : '' },
              typeof session.title === 'string' && session.title !== '' ? session.title : '未命名会话'),
            session.status === 'running' ? h('span', { className: 'dshdpm-task-badge' }, '生成中') : null),
          sessionLines(session))),
        confirming.ownerless.map((job, index) => h('li', { className: 'dshdpm-task', key: 'o-' + String(index) },
          h('div', { className: 'dshdpm-task-head' },
            h('span', { className: 'dshdpm-task-title' }, '后台任务'),
            h('span', { className: 'dshdpm-task-badge' }, '进行中')),
          jobLine(job, 'oj-' + String(index))))),
      h('div', { className: 'dshdpm-actions' },
        h('button', {
          type: 'button',
          className: 'dshdpm-btn',
          autoFocus: true,
          onClick: () => setConfirming(null),
        }, '取消'),
        h('button', {
          type: 'button',
          className: 'dshdpm-btn dshdpm-btn-danger',
          onClick: () => {
            const mode = confirming.mode
            setConfirming(null)
            void execute(mode)
          },
        }, confirming.mode === 'restart' ? '仍然重启' : '仍然关闭'))))

      const layers = h(react.Fragment, null, menu, overlay, errorToast, confirmLayer)
      const canPortal = createPortal !== null && typeof document !== 'undefined'
      return h(react.Fragment, null,
        trigger,
        canPortal ? createPortal(layers, document.body) : layers)
    }

    function hasClassSuffix(element, suffix) {
      if (element === null || element === undefined || !element.classList) return false
      for (const value of element.classList) {
        if (value.endsWith(suffix)) return true
      }
      return false
    }

    function closestByClassSuffix(element, suffix) {
      let current = element
      while (current !== null && current !== undefined) {
        if (hasClassSuffix(current, suffix)) return current
        current = current.parentElement
      }
      return null
    }

    function childByClassSuffix(parent, suffix) {
      for (const child of parent.children) {
        if (hasClassSuffix(child, suffix)) return child
      }
      return null
    }

    /**
     * The official footer action slot sits above the account row. Keep a
     * hidden anchor there (so the slot follows sidebar lifetime and receives
     * `wide`), and portal the visible entry into the same sidebar footer,
     * immediately after the account area.
     */
    function PowerMenuSlot({ wide = true } = {}) {
      const anchorRef = react.useRef(null)
      const hostRef = react.useRef(null)
      const [mount, setMount] = react.useState(null)

      react.useEffect(() => {
        if (hostRef.current !== null) hostRef.current.dataset.wide = wide ? 'true' : 'false'
      }, [wide])

      react.useLayoutEffect(() => {
        const anchor = anchorRef.current
        if (anchor === null || typeof MutationObserver === 'undefined') return undefined
        let node = null
        let raf = null
        let observer = null

        const ensure = () => {
          const foot = closestByClassSuffix(anchor.parentElement, '_footArea')
          if (foot === null) {
            if (node !== null) {
              node.remove()
              if (hostRef.current === node) hostRef.current = null
              node = null
              setMount(null)
            }
            return
          }
          if (node === null) {
            node = document.createElement('div')
            node.className = 'dshdpm-host'
            node.setAttribute('data-dshdpm-mount', '')
            node.dataset.wide = wide ? 'true' : 'false'
            hostRef.current = node
            setMount(node)
          }
          // Keep the visible entry inside the settings area, after the
          // account/settings trigger row. Appending it directly to footArea
          // can leave it above the account row depending on how the app
          // re-renders its footer children.
          const settings = childByClassSuffix(foot, '_settingsArea')
          const host = settings !== null ? settings : foot
          if (node.parentElement !== host || host.lastElementChild !== node) {
            host.appendChild(node)
          }
        }

        const schedule = () => {
          if (raf !== null) return
          raf = window.requestAnimationFrame(() => {
            raf = null
            ensure()
          })
        }

        ensure()
        observer = new MutationObserver(schedule)
        observer.observe(document.body, { childList: true, subtree: true })
        window.addEventListener('resize', ensure)
        return () => {
          observer.disconnect()
          window.removeEventListener('resize', ensure)
          if (raf !== null) window.cancelAnimationFrame(raf)
          if (node !== null) node.remove()
          if (hostRef.current === node) hostRef.current = null
        }
      }, [])

      const hiddenAnchor = h('span', {
        ref: anchorRef,
        'data-dshdpm-anchor': '',
        style: { display: 'none' },
      })
      if (mount === null) return hiddenAnchor
      if (createPortal === null) return h(react.Fragment, null, hiddenAnchor, h(PowerMenuButton, { placement: 'footer', wide }))
      return h(react.Fragment, null, hiddenAnchor, createPortal(h(PowerMenuButton, { placement: 'footer', wide }), mount))
    }

    function apply(ctx) {
      ensureCss()
      ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
        name: 'sidebar.footer.action',
        id: 'dsh-desktop-power-menu',
        order: 100,
        registrant: 'dsh-desktop-power-menu',
      }, PowerMenuSlot))
    }

    exports.apply = apply
    exports.inject = inject
    return module.exports
  },
})
