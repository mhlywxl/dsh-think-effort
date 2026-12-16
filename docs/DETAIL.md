# Automatic thinking depth

Declarative thinking-depth control for DeepSeek (and other) reasoning models: the model selector gains `Auto`, `Auto` resolves to the model's declared default depth on every request (DeepSeek V4: `high`), and cheap host-owned calls — session titles, compaction, auto-review — drop to `low`.

## What it does

1. **Declares the capability (on by default).** A hand-declared DeepSeek gateway model under `llm-pi-ai` usually carries no reasoning metadata: the selector offers no depth, and any depth is refused. The plugin recognizes DeepSeek models by endpoint and model id and writes `reasoningEfforts` (default `low / high / max`) plus the route default depth (`high`) into the `llm-pi-ai` settings surface. A model that already declares `reasoningEfforts` — including an explicit `false` — is never touched.
2. **Offers `Auto`.** One `Auto` entry is appended after the model's declared depths. DSH documents the list as ordered least to greatest, and the session-title providers read `efforts[0]` as the cheapest real level, so `Auto` must not take that position.
3. **Resolves per request.** At the adapter boundary `auto` becomes the declared default; a request whose `purpose` is a cheap host-owned call becomes `low` when the model declares it — regardless of the session's own choice, because those bounded calls never inherit it, and 0.3.0 even materializes the model default into their options before the adapter runs; on ordinary steps a manually picked depth passes through untouched and is validated by DSH itself.
4. **Subagent depth.** A subagent effort is pinned to `low` by default; it can also be `inherit` (DSH's native inheritance), `auto`, or another fixed depth. A fixed depth overrides the child's own or inherited pick, while a cheap-call downgrade still wins.
5. **Live debug log.** A floating window (on by default, can be turned off) shows every request's effort decision (requested → sent), subagent sessions included. It records only; it never changes a request.
6. **Automatic difficulty (experimental, on by default).** An exploration-phase downgrade and a plan-mode elevation that apply only to `Auto`; explicit depths, cheap calls, and fixed subagent depths always win.

## Usage

- Pick `Auto` in the model selector to state "use the default depth", or a concrete depth to pin it.
- Leaving the depth unset (the native "provider default" row) behaves like `Auto` on ordinary steps — both land on the declared default; `Auto` only records the intent in the session. The cheap-call downgrade applies either way.
- **An upgrade or restart keeps Auto.** Unload records every Session still on Auto under `$DSH_HOME/data/dsh-think-effort/auto-sessions.<profile>.json`; the next generation restores `auto` when that Session resumes, before its first request. A model or depth you changed afterwards wins and is never overwritten; records expire after seven days.
- The recognized models, default depth and cheap-call list live in the plugin row's config (`think-effort` in `cordis.patch.yml`).
- The visual settings page has **two entries**, both editing the same form: **Settings → Automatic thinking depth** (recommended), or **Plugins → Automatic thinking depth → Configure** on the row. Every field is `volatile`, so Save applies immediately without a restart.

![The Settings entry](settings-section.png)

## Live debug log

**Debug → Show the live effort-switch log in the conversation** is on by default: a movable window (the `shell.overlay` seat) appears at the conversation's bottom-right corner, showing:

- each model request's time, purpose, requested depth, the depth actually sent, and the model;
- subagent sessions' decisions (with a `Sub` badge) — a subagent runs in the same Host process and therefore shares the one journal;
- `Settings update` and `Capability declared` events, so a save's effect is visible;
- filters for this session, all sessions, and switches only, plus one-click copy.
- the collapsed pill is draggable too: travel past 4px moves it, a plain click still opens the window, and its spot is stored separately from the expanded window (`dte.debug.pill` vs `dte.debug.pos`); both placements are pulled back inside the current viewport when rendered.

Two halves: the Host half appends each decision, at the adapter boundary, to an **in-memory ring buffer** (300 records at most, never written to the session log or disk) and serves it through two `webServer` routes — a cursor-based read and a clear; the browser half polls only while the switch is on, and keeps the window's position, the pill's position and the open state in browser storage. With the switch off the routes answer `enabled: false`, the window disappears, and recording stops.

Because a record carries the Session title and identifiers, both routes declare `auth: 'required'`: the WebServer's admission applies the same Host/Origin fence and signed session cookie as `/api` before the handler runs, so an anonymous request gets 401, a cross-site one 403, and the journal is served only to an authenticated page. The plugin supports DSH `>=0.2.0-rc.1` with no upper bound, targeting 0.3.0-rc.1 (the 0.2.x `ctx.connection.requestRejection` seam was removed in DSH 0.2.2-rc.2).

## Automatic difficulty (experimental)

The `adaptiveEnabled` switch, on by default. When enabled it applies only to the selector's `Auto`:

- **Exploration downgrade** (ported from Reasonix v1.38.1's experimental reasoning governor): a turn starts at the default depth. Once the trigger holds and the turn has not written or executed anything yet (`write`, `edit`, `apply_patch`, `bash`, `terminal_send`, …), later requests drop to `adaptiveExplorationLevel` (default `low`). The first write or local execution ends the phase and restores the default.
  The trigger is `adaptiveTrigger`: `auto` (default) uses `adaptiveReasoningThreshold` (1500) when the provider reports `reasoningTokens`, and otherwise falls back to `adaptiveMinRounds` (1 assistant round); `rounds` and `reasoning` force one rule. Most OpenAI-compatible gateways report no reasoning tokens, which is why the round fallback exists.
- **Plan mode**: while `planMode` is active, Auto maps to `adaptivePlanLevel` (default `high`); the mapping can be turned off.
- **Precedence**: cheap calls (title/compaction/auto-review) → fixed `subagentLevel` → adaptive policy → Auto's default resolution. An explicit selector depth always passes through untouched; every adaptive suggestion is clamped to the model's declared vocabulary.
- **State**: per `sessionId` (parallel subagents never share a phase), reset on `turn/end`, exploration again after a Host restart; never written to the session log or disk.
- **Observability**: the floating log tags these rows `explore` / `plan`, and the journal records `reason`/`phase`.
- **Scope**: no failure escalation and no depth/preset maps in this release; it never guesses from prompt text or tool names.

## Parallel work (experimental)

An independent `parallelEnabled` master switch, on by default. When enabled, the Host contributes `ctx.systemPrompt.section({ name: 'think-effort:parallel-work', order: 700, text })`. The text is a function over the volatile row config and returns an empty string while off, so a switch takes effect on the **next prompt assembly** without remounting a service.

The policy only teaches the model *when* and *how* to split; execution still uses DSH's existing `subagent` / `workflow`:

- 1–2 independent units → several `subagent` calls in one step;
- 3+ → `workflow` with `parallel()` / `pipeline()`;
- disjoint write paths; one writer per shared file; ordered stages for dependencies;
- fan-out caps `parallelWriteFanout` (default 8) / `parallelReadFanout` (default 8);
- the parent integrates and verifies before reporting; long full suites use `run_in_background`;
- never uses subagent/workflow to run tests.

## Where the settings page comes from

- The row page registers into the plugin manager's `plugins.row.config`, keyed `dsh-think-effort#think-effort`.
- The Settings page registers into the settings panel's `settings.section` (same `id` `think-effort`, `order: 16`, right after the built-in Plugins section at 15); its glyph registers into `settings.section.icon` with the matching `id`.
- A Settings section receives no form from its owner, so the page reads the **row's settings namespace** (the profile entry id, `think-effort`) through the `configForms` service. `whileServed(['think-effort'])` registers the entry only while the Host serves that namespace, so a deployment without the row never shows an empty page.
- Both entries share one form controller inside `configForms`, so a save from either place is the same profile write.

## Limitations

- Capability declaration targets `llm-pi-ai` routes. Other adapters (for example the official DeepSeek account route) already carry metadata; the plugin only adds `Auto` there.
- The declaration is written into the profile's user layer, the same layer the Settings page edits. When that row is overridden by a higher layer (a `--patch` or home-patch override), the write is refused with a logged warning and `reasoningEfforts` has to be filled in by hand under Settings → Models.
- It never guesses a depth from tool names, argument sizes or conversation text: those signals carry no difficulty information, and a low guess is inherited by every later step.

## Configuration

| Field | Default | Meaning |
|---|---|---|
| `enabled` | `true` | Master switch |
| `declareCapability` | `true` | Write `reasoningEfforts` |
| `deepseekHosts` | `['deepseek.com']` | Host suffixes treated as official DeepSeek |
| `deepseekModelPattern` | `^deepseek` | Model-id test for gateway aliases |
| `declareModels` | `[]` | Extra `provider/model` keys or model-id tests |
| `efforts` | `low, high, max` | Declared DeepSeek depth vocabulary |
| `defaultEffort` | `high` | Route default depth; where `Auto` lands |
| `autoLevel` | `model-default` | Or a fixed depth |
| `auxDowngrade` | `true` | Downgrade cheap host-owned calls |
| `auxPurposes` | `session-title, compaction, auto-review` | Purposes treated as cheap |
| `auxLevel` | `low` | Depth those calls request |
| `autoScope` | `all` | `all` / `declared` / `off` |
| `subagentLevel` | `low` | Subagent depth: `low` / `auto` / a fixed depth; `inherit` keeps DSH's native inheritance, a fixed depth overrides the child's own or inherited pick |
| `adaptiveEnabled` | `true` | Automatic difficulty master switch (experimental; Auto only) |
| `adaptiveExploration` | `true` | Downgrade during exploration |
| `adaptiveExplorationLevel` | `low` | Depth used while exploring |
| `adaptiveTrigger` | `auto` | `auto` / `rounds` / `reasoning` |
| `adaptiveReasoningThreshold` | `1500` | Threshold for the reasoning rule |
| `adaptiveMinRounds` | `1` | Round count for the rounds rule |
| `parallelEnabled` | `true` | Parallel-work policy switch (experimental; model behavior only) |
| `parallelWriteFanout` | `8` | Write-task fan-out cap (1–8) |
| `parallelReadFanout` | `8` | Read-only fan-out cap (1–12) |
| `adaptivePlanMode` | `true` | Map plan mode to a higher depth |
| `adaptivePlanLevel` | `high` | Depth used in plan mode |
| `debugOverlay` | `true` | Live effort-switch log over the conversation (records only, never rewrites; 300 records in Host memory) |
| `trace` | `false` | Write decisions to stderr for diagnosis |

## Diagnostic tool

An Agent can call `reasoning_effort_status` for a provider/model: it reports the declared depths, the default, what `Auto` and subagents resolve to, and the cheap-call depth, without sending any model request.
