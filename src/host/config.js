/**
 * The row config schema and the live-config reader.
 *
 * Every field is volatile: the plugin manager edits one row while the policy
 * must follow without remounting the adapter facade, so values arrive as
 * references and are re-read on `loader/volatile-update`.
 */
import z from '@deepseek-ai/schemastery';
import { DEFAULT_CONFIG, normalizeConfig } from './policy.js';

/**
 * The row's complete tuning surface, exposed to Settings as a live form.
 *
 * Every field is volatile: the plugin manager page edits one row and the
 * running policy must follow without remounting the adapter facade, so the
 * values arrive as references and are re-read on `loader/volatile-update`.
 * Defaults mirror `cordis.patch.yml` and {@link DEFAULT_CONFIG}.
 */
export const Config = z.object({
  /** Master switch for the whole policy. */
  enabled: z.boolean().default(true).volatile(),
  /** Declare `reasoningEfforts` for matched models that carry none. */
  declareCapability: z.boolean().default(true).volatile(),
  /** Endpoint suffixes treated as an official DeepSeek host. */
  deepseekHosts: z.array(z.string()).default([...DEFAULT_CONFIG.deepseekHosts]).volatile(),
  /** Model-id test for hand-declared gateways. */
  deepseekModelPattern: z.string().default(DEFAULT_CONFIG.deepseekModelPattern).volatile(),
  /** Extra `provider/model` keys or model-id tests to declare. */
  declareModels: z.array(z.string()).default([]).volatile(),
  /** Declared depth vocabulary, escalation-ordered. */
  efforts: z.array(z.string()).default([...DEFAULT_CONFIG.efforts]).volatile(),
  /** Route default depth; `auto` resolves here unless `autoLevel` pins another. */
  defaultEffort: z.string().default(DEFAULT_CONFIG.defaultEffort).volatile(),
  /** `model-default` follows the route default, or a fixed level id. */
  autoLevel: z.string().default(DEFAULT_CONFIG.autoLevel).volatile(),
  /** Which models offer Auto: `all` | `declared` | `off`. */
  autoScope: z.union([z.const('all'), z.const('declared'), z.const('off')]).default(DEFAULT_CONFIG.autoScope).volatile(),
  /** Downgrade cheap host-owned calls when the model declares the level. */
  auxDowngrade: z.boolean().default(DEFAULT_CONFIG.auxDowngrade).volatile(),
  /** LLM request purposes that are host-owned cheap calls. */
  auxPurposes: z.array(z.string()).default([...DEFAULT_CONFIG.auxPurposes]).volatile(),
  /** Level those calls request. */
  auxLevel: z.string().default(DEFAULT_CONFIG.auxLevel).volatile(),
  /** Subagent-owned calls: `inherit`, `auto`, or a fixed level. */
  subagentLevel: z.string().default(DEFAULT_CONFIG.subagentLevel).volatile(),
  /** Opt-in automatic difficulty policy; off by default. */
  adaptiveEnabled: z.boolean().default(DEFAULT_CONFIG.adaptiveEnabled).volatile(),
  /** Lower the depth while a turn is still exploring after an expensive round. */
  adaptiveExploration: z.boolean().default(DEFAULT_CONFIG.adaptiveExploration).volatile(),
  /** Depth used during the exploration phase. */
  adaptiveExplorationLevel: z.string().default(DEFAULT_CONFIG.adaptiveExplorationLevel).volatile(),
  /** Previous round's reasoning tokens that make exploration expensive. */
  adaptiveReasoningThreshold: z.number().default(DEFAULT_CONFIG.adaptiveReasoningThreshold).volatile(),
  /** Trigger rule: `auto` (reasoning when reported, else rounds), `rounds`, `reasoning`. */
  adaptiveTrigger: z.union([z.const('auto'), z.const('rounds'), z.const('reasoning')]).default(DEFAULT_CONFIG.adaptiveTrigger).volatile(),
  /** Assistant rounds in the turn before the exploration downgrade engages. */
  adaptiveMinRounds: z.number().default(DEFAULT_CONFIG.adaptiveMinRounds).volatile(),
  /** Explicit plan mode maps to a higher depth. */
  adaptivePlanMode: z.boolean().default(DEFAULT_CONFIG.adaptivePlanMode).volatile(),
  /** Depth used while plan mode is active. */
  adaptivePlanLevel: z.string().default(DEFAULT_CONFIG.adaptivePlanLevel).volatile(),
  /** Inject an optional parallel-work policy into the system prompt. */
  parallelEnabled: z.boolean().default(DEFAULT_CONFIG.parallelEnabled).volatile(),
  /** Fan-out cap for write tasks named by that policy. */
  parallelWriteFanout: z.number().default(DEFAULT_CONFIG.parallelWriteFanout).volatile(),
  /** Fan-out cap for read-only tasks named by that policy. */
  parallelReadFanout: z.number().default(DEFAULT_CONFIG.parallelReadFanout).volatile(),
  /**
   * Record every effort decision in a bounded in-memory journal and serve it to
   * the conversation's floating debug log. Off by default; when off the journal
   * stays empty and the routes answer `enabled: false`.
   */
  debugOverlay: z.boolean().default(DEFAULT_CONFIG.debugOverlay).volatile(),
  /** Diagnostic stderr trace of each decision. */
  trace: z.boolean().default(false).volatile(),
});

/** Whether one parsed config value is a volatile reference. */
function isVolatileRef(value) {
  return value !== null && typeof value === 'object' && typeof value.get === 'function' && !Array.isArray(value);
}

/**
 * Read the live policy config from the row's (possibly volatile) values.
 * Constants and tests pass plain values; the Loader passes references.
 * @param {object} [rawConfig] this row's config.
 * @returns {object} a normalized plain config.
 */
export function readConfig(rawConfig) {
  const source = rawConfig !== null && typeof rawConfig === 'object' ? rawConfig : {};
  const plain = {};
  for (const key of Object.keys(DEFAULT_CONFIG)) {
    const value = source[key];
    const plainValue = isVolatileRef(value) ? value.get() : value;
    if (plainValue !== undefined) plain[key] = plainValue;
  }
  return normalizeConfig(plain);
}
