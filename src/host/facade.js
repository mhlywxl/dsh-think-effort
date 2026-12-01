/**
 * The adapter facade: the one seam that sees the exact request options the
 * provider will receive. It forwards every other adapter member bound to the
 * inner adapter.
 *
 * The marker tells a re-run that a registration already carries this wrapper;
 * it is not enumerable, so it never leaks into an `Object.keys` sweep.
 */
export const FACADE = Symbol('dsh-think-effort/adapter-facade');

/** Every adapter member the facade forwards; `resolveModel`/`prepareCall` are handled here. */
const FORWARDED = [
  'providerInfo',
  'providerRetryPolicy',
  'imageRequestPricing',
  'imageRequestTarget',
  'listModels',
  'stream',
];

/** One facade per inner adapter: one identity however many routes it serves. */
export const facades = new WeakMap();

/**
 * Build a forwarding facade over one adapter.
 * @param {object} inner the adapter a third party registered; never mutated.
 * @param {object} deps decoration and translation hooks.
 * @returns {object} the facade to place in the registry entry.
 */
export function adapterFacade(inner, deps) {
  const facade = {
    async resolveModel(provider, model, signal) {
      const info = await inner.resolveModel.call(inner, provider, model, signal);
      return deps.decorate(info, provider, model);
    },
    async prepareCall(provider, model, signal) {
      const prepared = await inner.prepareCall.call(inner, provider, model, signal);
      const info = deps.decorate(prepared.model, provider, model);
      return {
        model: info,
        stream: (options) => prepared.stream.call(prepared, deps.translate(provider, model, options, info)),
      };
    },
  };
  // Forwarded members keep `this` bound to the inner adapter and a stable
  // function identity, so a downstream cache keyed on identity keeps working.
  for (const member of FORWARDED) {
    const value = inner[member];
    if (typeof value !== 'function') continue;
    facade[member] = value.bind(inner);
  }
  Object.defineProperty(facade, FACADE, { value: true, enumerable: false });
  return facade;
}
