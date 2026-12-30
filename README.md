# dsh-desktop-power-menu

[![npm](https://img.shields.io/npm/v/dsh-desktop-power-menu.svg)](https://www.npmjs.com/package/dsh-desktop-power-menu)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

适用于 DeepSeek Harness Desktop 的电源菜单插件。入口位于侧边栏左下角、账号名下方，提供：

- **刷新页面**：重新加载 DSH 界面（仅刷新窗口页面，不会重启进程）。
- **关闭 DSH**：优雅关闭 DSH 桌面端。
- **重启 DSH**：关闭当前桌面端并自动重新启动同一个可执行文件（沿用启动参数）。

![电源菜单展开效果](assets/power-menu.png)

## 环境要求

- Windows 10/11（关闭/重启使用 Windows 窗口消息与进程管理）。
- DeepSeek Harness Desktop `0.3.0-rc.1` 及以上。
- 仅桌面端 Host 支持关闭/重启；通过 `dsh web` 或普通浏览器访问时，刷新仍可用，关闭/重启会返回 409 并说明原因。

## 安装

- 在 DSH 中：打开插件页 → 点击`添加插件` → 键入 `dsh-desktop-power-menu` → 点击"安装"。
- 在 PowerShell 安装
```powershell
dsh plugin --profile desktop add dsh-desktop-power-menu
```
- npm 包页面：https://www.npmjs.com/package/dsh-desktop-power-menu
- 安装后插件会作为 profile bundle 生效，无需手工修改 profile 的 `package.json` 或 `cordis.yml`。插件首页图标见 `icon.svg`，包名即插件 ID：`dsh-desktop-power-menu`。

## 使用

- 打开 DSH Desktop，在左侧栏最下方找到账号行。
- 账号行下方的「电源菜单」按钮会向上展开菜单。
- 选择「刷新页面」「关闭 DSH」或「重启 DSH」。
- 如果当前有正在运行的会话、排队消息或后台任务，菜单会先弹出确认框并列出可能被中断的任务；确认后才会执行。

## 工作方式

- **客户端**（`lib/client.js`）：通过官方 `sidebar.footer.action` 插槽保留一个隐藏锚点以跟随侧边栏生命周期，再使用 React Portal 将可见按钮挂载到 `sidebar.settings` 区域、账号/设置触发行之后。入口使用 `dshdpm-` 前缀的独立样式，不修改 DSH 源码。
- **Host**（`lib/host.js`）：通过 `connection.fetch.register` 注册仅所有者可访问的接口：
  - `GET /api/dsh-desktop-power-menu/health`
  - `GET /api/dsh-desktop-power-menu/plan`
  - `GET /api/dsh-desktop-power-menu/tasks`
  - `POST /api/dsh-desktop-power-menu/shutdown`
  - `POST /api/dsh-desktop-power-menu/restart`
- **Helper**（`lib/helper.cjs`）：由 Host 以分离进程方式启动，默认等待 1.2 秒后向 DSH 主窗口发送会话结束/关闭消息，等待旧进程树退出；重启模式随后用原可执行文件和原启动参数拉起新实例。若主窗口未响应，会按进程树快照做兜底清理。
- 状态与日志目录：`%USERPROFILE%\.dsh\dsh-desktop-power-menu\`
  - `power-menu.log`：Host 调度日志和 helper 启动/执行日志。
  - `handoff-*.json`：一次电源操作的交接文件（执行完成后删除）。
  - `helper-*.log`：单次电源操作的 helper 日志。

## 安全说明

- 插件接口通过 DSH 的 Host `connection.fetch` 注册，沿用 DSH 的所有者认证，不额外暴露 HTTP 服务。
- 只有运行在 DSH 桌面端 Host（Electron 子进程且可执行文件不是 `node.exe`）时才会执行关闭/重启，避免在终端或普通 Web 环境中误操作。
- 确认框是客户端的安全提示；如直接调用 API 并绕过界面，Host 不会再次弹出确认。

## 开发与测试

```powershell
npm run check
npm test
node lib/helper.cjs --selftest
node lib/helper.cjs --pathtest
```

在已运行的 DSH 桌面端上验证窗口定位（PID 换成实际的 DSH 主进程 PID）：

```powershell
node lib/helper.cjs --windowtest <PID> 3000
node lib/helper.cjs --querytest <PID>
```

测试使用 Node.js 22 及以上；当前机器验证环境为 Node.js 26.12.1。

## 已知限制

- 仅支持 DeepSeek Harness 的桌面版。
- 「刷新页面」只重新加载渲染器页面，不重启 Host；运行中的会话和后台任务仍由 Host 继续执行，但界面在重新加载期间会短暂断开连接。
- 关闭/重启若在会话生成过程中确认，会中断当前任务；客户端会在执行前列出活跃任务。
- 若 DSH 处于系统关机/会话结束流程，helper 会复用同一套窗口消息路径；插件不负责恢复未保存的任务状态。

## 许可证

MIT
