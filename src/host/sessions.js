/**
 * Session classification shared by the effort policy and the debug journal.
 *
 * Whether one live Agent belongs to a subagent session.
 * @param {object} [agent] a live Agent handle (`ctx.agents.get(id)`).
 * @returns {boolean} true for a delegated child session.
 */
export function isSubagentAgent(agent) {
  const header = agent?.session?.header;
  if (header === null || typeof header !== 'object') return false;
  return header.origin === 'subagent'
    || (typeof header.delegationDepth === 'number' && header.delegationDepth > 0);
}
