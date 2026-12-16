# 自动思考档位

给 DeepSeek 等推理模型补上一套声明式的思考档位控制：模型选择器里出现 `Auto`，`Auto` 在每次请求落到模型声明的默认档（DeepSeek V4 = `high`），而会话标题、压缩、自动复审这类 Harness 自己发起的廉价调用自动用 `low`。

## 它做什么

1. **声明能力（默认开启）**：手工在 `llm-pi-ai` 里声明的 DeepSeek 网关模型通常没有推理元数据——选择器里没有任何档位，任何档位也会被拒绝。插件按 endpoint 与模型 ID 识别 DeepSeek 模型，把 `reasoningEfforts`（默认 `low / high / max`）与路由默认档（`high`）写进 `llm-pi-ai` 的设置面。已经有 `reasoningEfforts`（包括显式 `false`）的模型不会被改动。
2. **提供 `Auto`**：在模型声明的档位之后追加一个 `Auto`。DSH 把这些档位定义为“由低到高”，会话标题的提供方会把 `efforts[0]` 当作最便宜的真实档位，因此 `Auto` 不能占用这个位置。
3. **逐请求解析**：在适配器边界把 `auto` 换成声明默认档；`purpose` 属于廉价调用时换成 `low`（仅当模型声明了它，且**与会话选了什么都无关**——会话标题/压缩/自动复审本来就不继承会话档位，DSH 在 0.3.0 还会先把模型默认档物化进 options）；普通步骤上手选的档位一律原样透传，由 DSH 自己校验。
4. **子代理档位**：默认给子代理固定 `low`；也可以改成 `inherit`（保持 DSH 原生继承）/ `auto` / 其他固定档。固定档会覆盖子代理自身或从父代理继承的选择，廉价调用的降档仍然优先。
5. **实时调试日志**：默认开启的悬浮窗（可关闭），展示每次请求的档位决策（请求档位 → 实际档位），包括子代理会话；只记录，不改变任何请求。
6. **自动难度（实验，默认开启）**：只对 `Auto` 生效的探索阶段降档与计划模式映射；显式档位、廉价调用与固定子代理档位始终优先。

## 使用

- 在模型选择器里选 `Auto` 即声明「按默认档走」；选具体档位即固定该档位。
- 不选任何档位（原生“提供方默认”）在普通步骤上与 `Auto` 等效，都会落到声明默认档；差别只是 `Auto` 把意图记录进会话。廉价调用的降档在任何情况下都生效。
- **升级/重启不丢 Auto**：卸载旧代际时把当时还在 Auto 的会话记到 `$DSH_HOME/data/dsh-think-effort/auto-sessions.<profile>.json`，新代际在该会话恢复时、首个请求之前把 `auto` 放回；你在之后改过的模型/档位优先，不会被覆盖。记录 7 天后过期。
- 识别范围、默认档、廉价调用清单都在插件配置里（`cordis.patch.yml` 的 `think-effort` 行）。
- 可视化设置有**两个入口**，表单与写入相同：**设置 → 自动思考档位**（推荐），或**插件 → 自动思考档位 → 行「配置」**。字段全部是 `volatile` 配置，保存后立即生效（无需重启）。

![设置面板里的入口](settings-section.png)

## 实时调试日志

「调试 → 在会话界面显示实时档位切换日志」默认开启：会话右下角出现一个可拖动的悬浮窗（`shell.overlay` 槽位），实时显示：

- 每次模型请求的时间、用途、请求档位与实际发送档位、模型；
- 子代理会话的决策（带「子」标记）——子代理与主会话在同一个 Host 进程里，共用同一份日志；
- `设置更新` 与 `能力声明` 事件，便于确认保存是否生效；
- 「当前会话 / 全部会话 / 仅切换」筛选与一键复制。
- 收起成小胶囊后仍可拖动：位移超过 4px 判为拖动，纯点击仍展开；胶囊位置与窗口位置分开保存（`dte.debug.pill` / `dte.debug.pos`），两者预览时都会按当前视口收回屏幕内。

实现分两半：Host 半边在适配器边界把每条决策写入一个**内存环形缓冲**（最多 300 条，不写会话日志、不落盘），并通过两条 `webServer` 路由提供增量读取与清空；浏览器半边按开关状态轮询，只在打开时请求，窗口位置、胶囊位置与展开状态存在浏览器本地。关掉开关后路由返回 `enabled: false`，窗口消失、记录停止。

由于记录里含会话标题与 Session 标识，两条路由注册时声明 `auth: 'required'`：WebServer 的准入在 handler 之前完成与 `/api` 相同的 Host/Origin 校验和签名会话 Cookie 检查，匿名请求返回 401、跨站请求返回 403，日志内容只发给已认证的页面。插件支持 DSH `>=0.2.0-rc.1`，不设最高版本，当前针对 0.3.0-rc.1 构建（0.2.x 使用的 `ctx.connection.requestRejection` 已在 DSH 0.2.2-rc.2 移除）。

## 自动难度（实验）

默认开启的 `adaptiveEnabled` 总开关。开启后只对模型选择器里的 `Auto` 生效：

- **探索阶段降档**（移植自 Reasonix v1.38.1 的实验性 reasoning governor）：一轮开始时按默认档；触发条件成立且本轮还没出现写文件/本地执行（`write`、`edit`、`apply_patch`、`bash`、`terminal_send` 等）时，后续请求降到 `adaptiveExplorationLevel`（默认 `low`）；第一次写/执行即退出探索并恢复默认档。
  触发条件由 `adaptiveTrigger` 决定：`auto`（默认）在供应商上报 `reasoningTokens` 时用阈值 `adaptiveReasoningThreshold`（默认 1500），否则退回按轮次 `adaptiveMinRounds`（默认 1，即第一轮之后）；`rounds` / `reasoning` 可强制其中一种。多数 OpenAI 兼容网关不返回 reasoning tokens，因此默认需要轮次回退。
- **计划模式**：`planMode` 激活时 Auto 落到 `adaptivePlanLevel`（默认 `high`），可关闭该映射。
- **优先级**：廉价调用（标题/压缩/复核）→ 固定 `subagentLevel` → 自动策略 → `Auto` 默认解析。用户显式选择的档位永远原样透传；自动建议一律 clamp 到模型已声明词表，不会发明档位。
- **状态**：按 `sessionId` 隔离（并行子代理互不影响），`turn/end` 重置，Host 重启后从探索态开始；不写会话日志、不落盘。
- **可观测**：调试悬浮窗给这类行加「探索 / 计划」标记，journal 记录 `reason`/`phase`。
- **范围**：本版本不含失败升档、按深度/preset 的多层映射，也不按提示词/工具名猜难度。

## 并行工作（实验）

独立的 `parallelEnabled` 总开关，默认开启。开启后由 Host 通过 `ctx.systemPrompt.section({ name: 'think-effort:parallel-work', order: 700, text })` 注入一段策略文本；`text` 是读取 volatile 配置的函数，关闭时返回空串，因此切换在**下一次请求装配**时生效，不重挂任何服务。

策略只教模型“何时拆、怎么拆、何时不要拆”，执行仍然走 DSH 已有的 `subagent` / `workflow`：

- 1–2 个独立单元 → 同一步多个 `subagent` 调用；
- 3+ → `workflow` 的 `parallel()` / `pipeline()`；
- 写路径不重叠；共享文件单写者；有依赖走顺序阶段；
- 扇出上限 `parallelWriteFanout`（默认 8）/ `parallelReadFanout`（默认 8）；
- 父代理集成、验证后才汇报；长全量测试用 `run_in_background`；
- 不拿 subagent/workflow 跑测试。

## 设置页从哪里来

- 插件行页面注册进插件管理器的 `plugins.row.config`，键为 `dsh-think-effort#think-effort`；
- 设置页注册进设置面板的 `settings.section`（`id` 同为 `think-effort`，`order: 16`，紧跟 order 15 的内置插件），图标注册进 `settings.section.icon` 且 `id` 必须与之一致；
- 设置页没有 owner 传入的表单，所以它从 `configForms` 服务读取**行设置命名空间**（即 profile 条目 id `think-effort`）。`whileServed(['think-effort'])` 保证只有 Host 正在提供该命名空间时才注册，页面不会在没有这一行的部署里留下空壳；
- 两个入口共用 `configForms` 里同一个表单控制器，因此任一入口的保存都是同一次 profile 写入。

## 限制

- 只对 `llm-pi-ai` 路由声明能力：其他适配器（例如官方 DeepSeek 账户路由）本来就自带元数据，插件只补 `Auto`。
- 声明会写进 profile 的用户层配置（与设置页编辑同一层）。若该行被更高层（`--patch` 覆盖、home patch 覆盖）压住，写入会被拒绝并记录警告，此时需要手动在「设置 → 模型」里填写 `reasoningEfforts`。
- 不按工具名、参数大小或对话内容猜档位：这些信号不携带难度信息，一次猜低会被后续步骤继承。

## 配置项

| 字段 | 默认 | 说明 |
|---|---|---|
| `enabled` | `true` | 总开关 |
| `declareCapability` | `true` | 是否写 `reasoningEfforts` |
| `deepseekHosts` | `['deepseek.com']` | 视为官方 DeepSeek 的 host 后缀 |
| `deepseekModelPattern` | `^deepseek` | 模型 ID 正则（网关别名用） |
| `declareModels` | `[]` | 额外要声明的 `provider/model` 或模型 ID 正则 |
| `efforts` | `low, high, max` | 声明给 DeepSeek 的档位 |
| `defaultEffort` | `high` | 路由默认档，`Auto` 落在这里 |
| `autoLevel` | `model-default` | 也可指定固定档位 |
| `auxDowngrade` | `true` | 廉价调用是否降档 |
| `auxPurposes` | `session-title, compaction, auto-review` | 视为廉价调用的 `purpose` |
| `auxLevel` | `low` | 廉价调用用的档位 |
| `autoScope` | `all` | `all` / `declared` / `off` |
| `subagentLevel` | `low` | 子代理档位：`low` / `auto` / 固定档；`inherit` 保持 DSH 原生继承，固定档覆盖子代理自身或继承的选择 |
| `adaptiveEnabled` | `true` | 自动难度总开关（实验；只对 Auto 生效） |
| `adaptiveExploration` | `true` | 探索阶段降档 |
| `adaptiveExplorationLevel` | `low` | 探索阶段档位 |
| `adaptiveTrigger` | `auto` | `auto` / `rounds` / `reasoning` |
| `adaptiveReasoningThreshold` | `1500` | reasoning 规则的触发阈值 |
| `adaptiveMinRounds` | `1` | rounds 规则的触发轮次 |
| `parallelEnabled` | `true` | 并行工作策略总开关（实验；只改模型行为） |
| `parallelWriteFanout` | `8` | 写任务扇出上限（1–8） |
| `parallelReadFanout` | `8` | 只读任务扇出上限（1–12） |
| `adaptivePlanMode` | `true` | 计划模式映射高档 |
| `adaptivePlanLevel` | `high` | 计划模式档位 |
| `debugOverlay` | `true` | 会话界面的实时档位切换日志（只记录，不改请求；Host 内存最多 300 条） |
| `trace` | `false` | 把决策写到 stderr（排查用） |

## 诊断工具

会话里可以让 Agent 调 `reasoning_effort_status`：它报告某模型声明的档位、默认档、`Auto` 与子代理的解析结果、廉价调用档位，不发任何模型请求。
