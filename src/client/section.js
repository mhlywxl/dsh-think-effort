    /** The Settings panel entry: the same page over the row settings form. */

    /**
     * The Settings panel's copy of the page.
     *
     * The Plugins page receives `form` from its row owner; a Settings section
     * is owned by the shell and receives only `close`, so this copy reads the
     * row's settings form from the `configForms` service. Both surfaces share
     * that one form, so an edit belongs to the same profile write either way.
     */
    function SettingsSection({ useConfig, mutate, t }) {
      const state = useConfig((snapshot) => snapshot);
      const form = React.useMemo(() => ({ state, mutate }), [state, mutate]);
      return Page({ form, t });
    }

    /** Settings navigation glyph: a gauge arc with a needle, matching the bundle icon's motif. */
    function SectionIcon({ size }) {
      return h('svg', {
        viewBox: '0 0 24 24',
        width: size,
        height: size,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        'aria-hidden': 'true',
      },
        h('path', { d: 'M4.5 16.5a7.5 7.5 0 1 1 15 0' }),
        h('path', { d: 'M12 16.5 16 11.5' }),
        h('circle', { cx: 12, cy: 16.5, r: 1.6, fill: 'currentColor', stroke: 'none' }));
    }
