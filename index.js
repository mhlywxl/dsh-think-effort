/**
 * Host entry of `dsh-think-effort`.
 *
 * The Cordis row mounts this package for its `apply` half: the capability
 * declaration, the Auto facade, the optional adaptive and parallel policies and
 * the debug journal. The implementation lives in `src/host/`; this entry keeps
 * the plugin contract (`apply`, `Config`) and re-exports the helpers the
 * offline tests and external diagnostics read.
 *
 * @module dsh-think-effort
 */

export { Config, readConfig } from './src/host/config.js';
export { isSubagentAgent } from './src/host/sessions.js';
export { apply } from './src/host/plugin.js';
