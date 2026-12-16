# Changelog

## 0.8.3 — 2026-12-16

- **降低宿主版本下限。** `engines.dsh` 从 `>=0.3.0-rc.1` 放宽到 `>=0.2.0-rc.1`（仍不设最高版本）：0.2.0-rc.1 及之后的 DSH 都能安装加载。同步更新 README / DETAIL 中英文兼容性说明与契约测试；版本升到 0.8.3。

**English summary:** Lower the host version floor. `engines.dsh` relaxes from `>=0.3.0-rc.1` to `>=0.2.0-rc.1` while still having no upper bound, so DSH 0.2.0-rc.1 and later can install and load the plugin. README/DETAIL (zh/en) compatibility notes and the convention test are updated. Version 0.8.3.

## 0.8.2 — 2026-12-15

- **放宽宿主版本约束。** `engines.dsh` 从 `^0.3.0-rc.1`（仅 0.3.x）改为 `>=0.3.0-rc.1`，保留 0.2.x 不支持的下界，但不再限制最高版本，后续 DSH 0.4.0 及更高版本也可安装加载。同步更新 README / DETAIL 中英文兼容性说明与契约测试；版本升到 0.8.2。

**English summary:** Relax the host version constraint. `engines.dsh` changes from `^0.3.0-rc.1` (0.3.x only) to `>=0.3.0-rc.1`: the lower bound still excludes 0.2.x, but the upper bound is gone so later DSH releases, including 0.4.0 and beyond, can install and load the plugin. README/DETAIL (zh/en) compatibility notes and the convention test are updated. Version 0.8.2.

## 0.8.1 — 2026-12-14

- **调试胶囊改名「档位日志」。** 收起后的胶囊文字与悬停提示从「档位调试」改为「档位日志」（英文 `Effort log`），与窗口标题「思考档位 · 实时切换日志」一致；行为不变。
- **默认值改为开箱即用的配置。** 子代理默认固定 `low`（原 `inherit`）；自动难度 `adaptiveEnabled`、并行工作 `parallelEnabled` 与调试日志 `debugOverlay` 默认开启；并行写任务扇出上限 `parallelWriteFanout` 从 4 提到 8。`cordis.patch.yml`、内置默认值（`DEFAULT_CONFIG` / `Config`）、设置页提示与文档的默认值表格同步更新；profile 里显式写下的 `think-effort` 行仍然覆盖这些默认值，升级不会改动已有配置。
- 测试补上改名断言（中英 `debugPill` / `debugPillDrag`）与新的 `Config` 默认值断言，并按新默认调整既有用例（子代理固定档、关闭状态下的自动难度），离线 82 项全绿；`npm run build:check`、`npm pack --dry-run` 通过。实测：桌面应用热更后胶囊显示「档位日志」，拖动与点击行为不变。
- 文档（README / DETAIL，中英）同步默认值与文案。版本升到 0.8.1。

**English summary:** The collapsed debug pill is relabelled `Effort log` (from `Effort debug`), matching the window title. Shipped defaults become self-tuning: subagents are pinned to `low` (was `inherit`), automatic difficulty, the parallel-work policy and the debug log are on by default, and the parallel write fan-out cap rises from 4 to 8; an explicit `think-effort` row in a profile still overrides every one of them, so an upgrade never rewrites a user's configuration. The built-in `DEFAULT_CONFIG`, the bundle patch, the settings hints and the default tables in README/DETAIL were updated together, and the offline tests now pin the new labels (zh `档位日志`, en `Effort log`) and defaults (82 tests pass). Verified live in the desktop app: the pill shows `档位日志` after the client hot-swap, and its drag/click behavior is unchanged. Version 0.8.1.

## 0.8.0 — 2026-12-14

- **适配 DSH 0.3.0-rc.1。** `engines.dsh` 从 `>=0.2.0-rc.1 <0.3.0-0` 收紧为 `^0.3.0-rc.1`：0.8.0 起只支持 0.3.x 线，0.2.x 不再加载。
- **调试路由迁移到 WebServer 认证。** 0.3.0 的路由默认要求认证，`ctx.connection.requestRejection` 已在 DSH 0.2.2-rc.2 移除；两条调试路由改为注册时声明 `auth: 'required'`，由 WebServer 的准现在 handler 之前完成 Host/Origin 与签名会话 Cookie 校验。匿名请求 401、跨站 403，handler 只处理已认证请求。
- **`Auto` 改到档位列表末尾。** 0.3.0 的会话标题提供方把 `reasoning.efforts[0]` 当作最便宜的真实档位；此前把 `auto` 插在最前面，标题请求会拿到掩码，关闭廉价降档后甚至会把它发给不支持 `auto` 的适配器。现在保持在 DSH 文档定义的“由低到高”顺序内，`Auto` 只是可选项，不再影响宿主选择最低档。
- **廉价调用重新真正降档。** 0.3.0 在适配器之前就把模型默认档写进 `preparedCall` 的 options，压缩与自动复审因此带着一个具体档位到达 facade，被当成用户显式选择而原样透传。`resolveCallEffort` 现在让 aux 规则先于显式档位判定（与文档里“廉价调用在任何情况下都生效”一致），压缩/自动复审恢复为 `auxLevel`，显式会话档位在普通步骤上仍然原样透传。
- **逐项核对 0.3.0 的 Host 表面**：适配器 facade 仍然可用（`LlmRuntime.prepareCall` 的 `INVALID_PREPARED_CALL` 校验发生在 facade 之外，`auto` 仍在本插件声明后被接受）；`session/event`、`agent/created`、`agents.list/get`、`agent.model.current/select`、`session.snapshotEvents()/seq`、`sessionTitle.get`、`agentDefaultModel.currentSelection`、`agentPresets.serviceFor(agent, 'planMode')`、`systemPrompt.section`、`tools.register` 与 `settings.describe/update` 的签名均未变。
- **客户端表面**：`window.__ModuleLoader__.load`、`plugins.row.config`、`settings.section` / `settings.section.icon`、`shell.overlay`、`configForms.whileServed/get` 与注入的 `useConfig` / `mutate` 在 0.3.0 中保持兼容；React 19 下仍只用 `createElement` 与标准 Hooks，无需改渲染代码。
- **调试窗收起后也能拖动。** 此前只有展开的卡片能拖标题栏，右下角收起后的胶囊固定在原地。现在胶囊自己就是拖动手柄：指针位移超过 4px 才视为拖动，纯点击仍然展开窗口；拖动后浏览器不再把尾随的 `click` 当成“展开”。胶囊位置单独存在 `dte.debug.pill`，与展开窗的 `dte.debug.pos` 互不影响——收起时挪动胶囊不会改变下次展开的位置。两个位置都按当前视口自动收回屏幕内（保存的位置来自更大的窗口、或之后把窗口缩小，都不会拖丢），并在绘制前用 `useLayoutEffect` 校正，不会先闪一帧。触屏上 `touch-action: none` 保证拖动手势被页面接管。实测（桌面应用）：拖动胶囊 306×208px 后窗口坐标与指针位移一致、单击仍展开、展开窗停在自己上次的位置而没有被胶囊带走，再次收起时胶囊回到拖动后的位置；展开窗标题栏拖动同样仍然可用。
- 测试更新为 0.3.0 契约（路由声明 `auth: 'required'`、不再模拟 `requestRejection`、`Auto` 顺序与 aux 优先级），并新增 4 项胶囊拖动断言（真实拖动落盘、点击仍展开、拖动后的 click 不展开、旧视口位置被收回），离线 82 项全绿。实测：在临时 web profile 中挂载成功，能力声明同步正常，调试路由匿名 401、带认证 Cookie 200、清空路由仍要求自定义头；模型选择器出现 `Auto`，一次真实请求记录 `auto → high`，会话标题记录 `auto → low`。
- 文档（README / DETAIL，中英）同步版本要求与认证说明。版本升到 0.8.0。

**English summary:** Adapt to DSH 0.3.0-rc.1. `engines.dsh` becomes `^0.3.0-rc.1`, so 0.2.x is no longer supported. The debug routes move to the 0.3.0 WebServer authentication model: they register with `auth: 'required'`, letting the Host's admission apply the same Host/Origin fence and signed browser-session cookie as `/api` before the handler runs, replacing the removed `ctx.connection.requestRejection` seam (dropped in DSH 0.2.2-rc.2). Two ordering fixes come with the port: `auto` is now appended after the real depths, because DSH documents `reasoning.efforts` least-to-greatest and the session-title providers read `efforts[0]` as the cheapest real level; and the aux-downgrade rule now runs before the explicit-level pass-through, because 0.3.0 materializes the adapter default into compaction/auto-review options before the adapter sees them, which had silently disabled those downgrades. The adapter facade, session/agent events, model-selection API, plan-mode lookup, system-prompt section, tool registration, settings describe/update, and the client slot/configForms surfaces were checked against 0.3.0-rc.1 and need no changes. The collapsed debug pill is now draggable as well: it was pinned to the corner before, while only the expanded card's header could be moved. The pill itself is the handle, travel past 4px counts as a drag while a plain click still opens the window, a drag's trailing `click` no longer opens it, and its spot lives in its own `dte.debug.pill` key so relocating the collapsed pill never moves where the expanded window opens (`dte.debug.pos`). Both placements are re-clamped into the current viewport before paint, so a position saved on a wider screen never strands the surface off screen. Tests now assert the `auth: 'required'` contract, the effort ordering, the aux precedence, and four pill-drag behaviors (82 offline tests pass); a temporary web profile verified mounting, capability sync, the 401/200/header behavior of both routes, `Auto` in the selector, and a real request recording `auto → high` with its title recording `auto → low`. Version 0.8.0.

## 0.7.6 — 2026-12-09

- **重新发布以对齐 tag 与 main。** 0.7.5 的 npm 包是在 CI 修正前从 `6796ffb` 发布的，随后 main 上的 `ad7bf20` 只删掉了一个未使用的内部方法，因此 `v0.7.5` tag 与 main 差一个提交。0.7.6 的包内容与当前 main 完全一致；运行时行为与 0.7.5 相同。
- **CI 幂等修正**：release 工作流把 npm 的 `409 / previously staged version` 视为“已由更早的 run 发布”，轮询 registry 等版本可见后以成功结束（`published=false`），不再在发布后的短暂异步窗口里重跑/re-push 时变红，也不会重复创建 GitHub Release。
- 版本升到 0.7.6。

**English summary:** Republish so the release tag and `main` match. The 0.7.5 tarball was published from `6796ffb` before the CI fix was pushed; the only difference on `main` (`ad7bf20`) was the removal of one unused internal method. 0.7.6 is content-identical to the current `main` and behaviorally identical to 0.7.5. The release workflow now treats npm's `409 / previously staged version` as an idempotent outcome: it polls the registry until the version is visible and exits successfully without publishing or creating a second GitHub Release. Version 0.7.6.

## 0.7.5 — 2026-12-09

- **升级插件不再丢掉 Auto。** 卸载/更新本插件时，旧实现会把每个 live 会话的 `auto` 档位改写成语义上的“提供方默认”，否则 DSH 会用不再存在的档位拒绝请求；代价是重启后所有人都得手动切回 Auto。现在在退休前先把会话的 `provider` / `model`、退休事件将占用的 `seq` 与时间写进 `$DSH_HOME/data/dsh-think-effort/auto-sessions.<profile>.json`，下一次挂载（HMR 或重启后恢复会话）会在该会话首个请求之前把 `auto` 放回去。
- **只恢复“仍是那次退休结果”的会话。** 恢复前比对会话日志里最后一条 `model/selection`：只有它正是退休事件、且会话当前仍是同一条 route 的“未选档位”状态时才恢复。用户在插件缺席期间改过模型或档位时，以用户的最新选择为准，不会被回滚；恢复成功后条目立即消费，未恢复的条目 7 天后过期。
- **存储失败是降级而非故障。** 目录只读、磁盘满、文件损坏或来自别的 profile 时，插件只是没有可恢复的记录；卸载、恢复与请求都不受影响。
- 测试新增 `test/auto-memory.test.mjs`（6 项：读写、profile 隔离、过期、损坏文件、forget、路径）与 `test/apply.test.mjs` 中的卸载→重载恢复、HMR 恢复、用户后改档位优先、不可写目录四项断言；离线 80 项全绿。
- 文档（README / DETAIL，中英）补充升级说明。版本升到 0.7.5。
- 注意：本版本之前已经丢掉的 Auto 不能追溯恢复；升级到 0.7.5 后手动切回一次，之后每次更新都会保留。

**English summary:** Stop losing `auto` across a plugin update. Unload must retire the mask from live Sessions (DSH validates a Session's selection against the model vocabulary on every request), so the old code rewrote `auto` to the provider default and nothing put it back after the restart. Unload now records each Session's route, the sequence its retirement will occupy, and the time under `$DSH_HOME/data/dsh-think-effort/auto-sessions.<profile>.json`; the next mount (HMR or a resume after a restart) restores `auto` before that Session's first request. A restore only happens while the retirement is still the Session's latest `model/selection`, so a user's later model/depth pick wins; entries expire after seven days and a missing, corrupt, or unwritable file only disables the restore. Six storage unit tests and four plugin-lifecycle assertions were added; 80 offline tests pass. An Auto already lost to an older version is not recoverable retrospectively; re-pick it once after upgrading to 0.7.5 and later updates keep it. Version 0.7.5.

## 0.7.4 — 2026-12-03

- **修复调试日志接口未接入宿主认证**：`GET /think-effort/debug` 与 `POST /think-effort/debug/clear` 此前只检查 `Sec-Fetch-Site`，而记录里带有会话标题与 Session 标识；在 Host 绑定 loopback 的部署里，本机其它进程可以直接读取这些数据。现在两条路由在返回任何内容或清空之前，都先调用 `ctx.connection.requestRejection`——与 `/api` 相同的 Host/Origin 栅栏和签名浏览器会话 Cookie：未认证返回 401，跨站或不可信来源返回 403。
- **缺少认证服务时拒绝**：组合中没有 `connection` 服务（或其 `requestRejection` 不可用、抛错）时，两条路由一律返回 401，不再回落到弱校验。
- 清空路由仍要求 `x-think-effort-debug: 1`；认证先于该头校验，被拒绝的请求不改动缓冲区。
- 测试新增认证缺失、认证拒绝、认证抛错与请求委派断言；离线测试 70 项全绿。
- 文档（README / DETAIL，中英）补充认证说明。版本升到 0.7.4。

**English summary:** Wire the debug routes into Host authentication. `GET /think-effort/debug` and `POST /think-effort/debug/clear` now call `ctx.connection.requestRejection` (the same Host/Origin fence and signed browser-session cookie as `/api`) before serving records that contain Session titles and ids; an unauthenticated request gets 401, a cross-site or untrusted one 403, and a composition without the authentication service fails closed with 401. The clear route keeps its `x-think-effort-debug` header check, evaluated after authentication. Offline tests: 70 passing. Version 0.7.4.

## 0.7.3 — 2026-12-01

- **工程结构对齐 DSH bundle 规范（纯重构，运行行为不变）。** 包根只保留 loaders 需要的入口：`index.js`（Host）与 `client.js`（客户端产物）；Host 实现拆到 `src/host/`（`plugin` / `policy` / `adaptive` / `parallel` / `debug` / `config` / `facade` / `sessions`），`index.js` 只做装配与再导出。
- **客户端源码拆成 10 个语义化模块。** `src/client/` 按职责分为 `entry` / `constants` / `locale` / `form-model` / `styles` / `ui` / `page` / `debug` / `section` / `apply`；`scripts/build-client.mjs` 用 `MODULES` 清单组装 `client.js`，生成物带 `//#region` 标记，支持 `npm run build` / `dev` / `build:check`，并拒绝清单遗漏、重复、首尾顺序错误与跨模块重名。
- **npm 只发布运行时文件。** `files` 从 `src/**` 收紧为 `src/host/**`；README 截图改用 raw 绝对 URL，不再随包发布；详情页文档改名为 `docs/DETAIL.md`（英文）并更新 `meta.detail`。
- **补齐工程约定测试。** 新增 `test/conventions.test.mjs`：产物与源码一致、清单覆盖、退役布局不得复活、`exports` / `files` / `dsh` 契约、`meta.detail` 文件存在、真实 tarball 只含发布文件。
- 版本升到 0.7.3。

**English summary:** Structure-only refactor to match the DSH bundle convention: the Host implementation moves to `src/host/` with `index.js` as the assembly entry, the client sources move to `src/client/` as 10 responsibility-named modules assembled by an explicit `MODULES` manifest in `scripts/build-client.mjs` (build / watch / check with manifest validation), the npm package publishes runtime files only, the English detail document becomes `docs/DETAIL.md`, and a new conventions test pins the layout, manifests and packed payload. Version 0.7.3; runtime behavior is unchanged.

## 0.7.2 — 2026-11-27

- **修复并行工作开关不生效**：`systemPrompt` 是 Cordis 的 scoped 服务，插件在 apply 阶段用 `ctx.get('systemPrompt')` 拿到的是 `undefined`，导致 section 从未注册、开关看起来无效。改为 `ctx.inject(['systemPrompt'], scope => scope.systemPrompt.section(...))`，服务就绪后注册；没有 prompt registry 的组合仍然只跳过这一段，不影响档位策略。
- 实测（临时 web profile，trace on）：开关开 → `parallel-policy: enabled=true chars=773`；开关关 → `enabled=false chars=0`。
- 无配置变化。

## 0.7.1 — 2026-11-27

- **设置页兼容旧 Host**：并行工作的两个扇出输入在快照缺少字段时按默认值（4 / 8）校验，避免 HMR 只更新了客户端、Host 还是旧版时，保存任何其他设置都被 `parallelFanoutInvalid` 拦住。无行为变化。

## 0.7.0 — 2026-11-27

- **并行工作策略（实验，默认关闭）**：新增 `parallelEnabled` 开关。打开后通过 `ctx.systemPrompt.section()` 注入一段策略（order 700），提示模型在合适时把任务拆成互不阻塞的单元：
  - 1–2 个独立单元 → 同一步多个 `subagent` 调用（并发执行）；
  - 3 个以上 → `workflow` 的 `parallel()` / `pipeline()`，每个 child 写清目标、允许修改的文件、验证命令和返回 JSON；
  - 写路径不重叠、共享文件单写者、有依赖走顺序阶段；
  - 写任务扇出上限 `parallelWriteFanout`（默认 4）、只读 `parallelReadFanout`（默认 8）；
  - 父代理负责集成与验证后才汇报；长全量测试用 `run_in_background`；
  - 明确不用 subagent/workflow 跑测试；子代理只完成自己的单元，不再递归拆分。
- **独立于档位策略**：不改写任何模型请求、不增加工具权限、不额外发请求；`text` 读取 volatile 配置并在关闭时返回空串，所以开关在**下一次请求装配**生效，不需要重启/重挂。
- 设置页新增「并行工作（实验）」区块（总开关、写扇出、只读扇出）；README / DETAIL（中英）与 `cordis.patch.yml` 同步。
- 测试：`node --test` **61 项全绿**（新增并行策略文本/开关/扇出 clamp、Host 注入与客户端双语文案测试）。
- 说明：上一轮验证用的用户全局 `~/.dsh/AGENTS.md` 策略已迁移进插件开关，不再全局常开。

## 0.6.0 — 2026-11-26

- **自动难度（实验，默认关闭）**：新增 `adaptiveEnabled` 总开关。打开后只对模型选择器里的 `Auto` 生效：
  - **探索阶段降档**（镜像 Reasonix v1.38.1 的 reasoning governor）：先按默认档跑一轮；触发条件成立且本轮还没出现写文件/本地执行时，后续请求降到 `adaptiveExplorationLevel`（默认 `low`）；第一次写/执行即退出探索、恢复默认档。状态按会话隔离、每轮重置。
  - **触发方式**：`adaptiveTrigger` 默认 `auto`——供应商上报 reasoning tokens 时用阈值（`adaptiveReasoningThreshold`，默认 1500），否则退回轮次（`adaptiveMinRounds`，默认 1）。实测当前网关的 `assistant/message.usage` 不返回 reasoning tokens，若只按阈值会完全失效，因此加入轮次回退；也可强制 `rounds` / `reasoning`。
  - **计划模式映射**：`planMode` 激活时 Auto 落到 `adaptivePlanLevel`（默认 `high`），可关。
  - **优先级写死**：廉价调用 → 固定 `subagentLevel` → 自动策略 → Auto 默认；用户显式选的档位永远原样透传，自动策略不介入；所有自动档位 clamp 到模型已声明词表。
  - **可观测**：调试悬浮窗新增「探索 / 计划」原因徽标，journal 记录 `reason`/`phase`；设置页新增「自动难度（实验）」区块（6 个字段，全部 volatile）。
  - **未做**（按 P1 范围）：失败升档、按深度/preset 的多层映射；不按提示词/工具名猜难度。
- 文档：README / DETAIL（中英）新增自动难度说明与「为什么默认关闭」；`cordis.patch.yml` 与配置表补 6 个字段。
- 测试：`node --test` **54 项全绿**（新增 8 项自适应状态机、3 项策略/配置归一化、3 项 Host 集成（含 agent 作用域 planMode）、客户端双语文案守卫）。

## 0.5.1 — 2026-11-25

- **修复 Desktop 上悬浮窗一直「读取调试日志失败：Failed to fetch」**：DSH Desktop 的页面从 `dsh-app://app/` 加载，`__DSH_TRANSPORT__.streamBaseUrl` 指向 `http://127.0.0.1:<port>`。上一版把调试路由拼成这个绝对地址，浏览器把它当成跨源请求，而插件路由没有 CORS 响应头，于是被浏览器拒绝（`TypeError: Failed to fetch`），只有浏览器里打开的 Web GUI 能用。
- 现在改用**文档相对路径**：Web GUI 本来就是同源；Desktop 的 `dsh-app://app/...` 协议处理器会把所有未知路径连同认证 cookie 转发给 Host，因此 `/think-effort/debug` 也能同源到达。只有在没有这种载体的页面（`file://` 外壳或 worker 预览）才回退到 `streamBaseUrl` 的绝对 origin。
- 无配置/行为变化；打开调试开关后刷新页面（或等 HMR 自动重载）即可看到历史记录。

## 0.5.0 — 2026-11-24

- **实时调试悬浮窗**：设置页新增「调试」区块与 `debugOverlay` 开关（默认关）。打开后，会话右下角出现可拖动的悬浮窗（`shell.overlay` 槽位），实时显示每次模型请求的档位决策：时间、用途、请求档位 → 实际发送档位、模型，以及子代理会话（带「子」标记）和 `设置更新` / `能力声明` 事件；支持「当前会话 / 全部会话 / 仅切换」筛选、一键复制、清空，窗口位置与展开状态在浏览器本地保存。
- **只记录、不改变请求**：Host 半边在适配器边界把每条决策写入内存环形缓冲（最多 300 条，不写会话日志、不落盘），经两条 `webServer` 路由（`GET /think-effort/debug?since=N`、`POST /think-effort/debug/clear`）提供增量读取与清空；开关关闭时路由返回 `enabled: false` 且不记录。
- 设置页原来的「高级」disclosure 改为「调试」区块，`trace`（stderr 诊断）移入其中。
- 测试：40 项全绿（新增调试日志 ring buffer/路由/清空契约、Host 决策记录、开关热更新、客户端悬浮窗注册与双语文案）。
- 文档：README / DETAIL（中英）新增悬浮窗说明与截图（`docs/debug-settings.png`、`docs/debug-overlay.png`）；`cordis.patch.yml` 与配置表补 `debugOverlay`。

## 0.4.0 — 2026-11-24

- **设置里多一个入口**：同一条配置现在注册进 DSH 设置面板的 `settings.section`（导航项「自动思考档位」，紧跟「内置插件」），并带一个仪表盘图标的 `settings.section.icon`。以前只能从「插件 → 自动思考档位 → 行 → 配置」进入，入口太深；两处共用同一份表单与同一次写入。
- **按需出现**：设置页入口通过 `configForms.whileServed(['think-effort'])` 注册，只在 Host 正在提供该行的设置命名空间时存在——没装这一行、或行里没有 volatile 字段的部署不会留下空页面。
- 浏览器半边的客户端模块 `inject` 增加 `configForms`，与插件管理器页面读取行配置的方式一致。
- 文档：README/DETAIL 更新两处入口与截图（`docs/settings-section.png`）；新增 `test/client.test.mjs` 静态守卫（设置的 slot、行键、命名空间、图标配对不得漂移）。
- 验证：一次性 web profile 里实测——设置导航出现「自动思考档位」，页面完整渲染，改「普通步骤 · Auto 落到」为 `max` 保存后 profile 的 `cordis.patch.yml` 出现对应覆盖；「插件 → 行 → 配置」入口保持可用。

## 0.3.0 — 2026-11-24

- **可视化设置页**：插件 → 自动思考档位 → 配置。覆盖全部字段（启用、Auto 落点、模型默认档、子代理强度、Auto 适用范围、廉价调用、能力声明、高级诊断），保存后即时生效。
- **子代理 effort**：新增 `subagentLevel`（`inherit` / `auto` / 固定档）。`inherit` 保持 DSH 原生继承；固定档覆盖子代理自身或从父代理继承的选择；廉价调用的降档仍然优先。`reasoning_effort_status` 同步报告子代理解析结果。
- **实时配置**：`export const Config` 声明全部字段为 `volatile`；设置写入经 `loader/volatile-update` 热更新策略，无需重启、无需手改 `cordis.patch.yml`。新增运行时依赖 `@deepseek-ai/schemastery`。
- **浏览器半边**：新增 `client.js`（`plugins.row.config` 键 `dsh-think-effort#think-effort`），中英双语文案，跟随 DSH 主题变量。
- 文档：明确**新安装免重启**（DSH base bundle 的 HMR 直接激活新 bundle）；升级已安装版本才需要重启 Host。
- 测试：26 项（新增子代理策略、volatile 配置热更新、子代理会话识别）。
- CI：提交 `package-lock.json`（从 npm registry 解析，不含本机路径），`test` 与 `release` 的 verify 任务先 `npm ci` 再跑语法检查与离线测试。此前的构建失败是 `index.js` 新增运行时依赖后 CI 未安装依赖（`ERR_MODULE_NOT_FOUND: @deepseek-ai/schemastery`）。

## 0.2.1 — 2026-11-24

- `package.json` 增加有界宿主声明 `engines.dsh: ">=0.2.0-rc.1 <0.3.0-0"`，插件市场与插件管理器可据此判断兼容性。
- 发布链路切换到 npm Trusted Publishing（OIDC + provenance），仓库不再保存 npm token。

## 0.2.0 — 2026-11-24

更名：包名与目录改为 **`dsh-think-effort`**，插件行 id 改为 `think-effort`，日志前缀与内部符号同步改名。行为与配置字段不变。
安装迁移：旧 bundle 先移除再安装新包；`llm-pi-ai` 里已写入的档位声明无需重做。

## 0.1.0 — 2026-11-24

首个版本：声明式思考档位（Auto / 默认档 / 廉价调用降档）。

- 按 endpoint / 模型 ID 自动为 `llm-pi-ai` 的 DeepSeek 模型声明 `reasoningEfforts`（`low / high / max`）与路由默认档 `high`；已有声明（包括 `false`）不覆盖。
- 模型选择器新增 `Auto`（适配器 `resolveModel` facade 注入）。
- 适配器边界逐请求解析：`auto` → 声明默认档；`session-title` / `compaction` / `auto-review` → `low`（仅当模型声明）；显式档位透传。
- 卸载时还原适配器注册表，并把仍为 `auto` 的活动会话选择退回默认档。
- 新增只读诊断工具 `reasoning_effort_status`。
- 能力声明幂等（第二次启动零写入），并提供 boot 重试、配置冲突重规划与 `trace` 诊断开关。
