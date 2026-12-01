/**
 * Browser half of `dsh-think-effort`: the visual settings page for one row.
 *
 * The page renders in two places, from one form:
 *
 * - the Plugins page's `plugins.row.config` slot, keyed by
 *   `<package name>#<row id>`, so the bundle's row gains a Configure control;
 * - the Settings panel's `settings.section` slot, so the same options are
 *   reachable where a person looks for settings instead of only behind a
 *   bundle row.
 *
 * The page owner supplies `form`: the accepted Host values of this row plus one
 * revision-fenced `mutate`. Every field is volatile, so saving writes the
 * profile patch and the running policy follows without a restart. The Settings
 * entry reads the row's settings namespace through `configForms` and exists
 * only while the Host serves it, so a deployment without this row shows no
 * trace of the page.
 *
 * The layout follows the desktop reference implementation: purpose rows
 * (ordinary step, subagent, cheap calls) over a shared effort vocabulary, with
 * capability declaration in an advanced block. It is plain hyperscript with
 * theme tokens; nothing here imports another plugin's runtime.
 */

window.__ModuleLoader__.load({
  id: 'dsh-think-effort',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
