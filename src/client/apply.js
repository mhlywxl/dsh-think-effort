    /** Plugin body: locale, form surface, section and overlay registration. */

    function apply(ctx) {
      const locale = ctx.get('locale');
      if (locale !== undefined) {
        ctx.effect(() => {
          const disposers = [];
          try {
            disposers.push(locale.register(NS, 'zh', zh), locale.register(NS, 'en', en));
          } catch {
            /* a locale registration failure must not hide the page */
          }
          return () => {
            for (const dispose of disposers) dispose();
          };
        }, 'think-effort: dictionaries');
      }
      const t = locale?.bind(NS) ?? ((key) => key);
      const slots = ctx.get('slots');
      if (slots === undefined) return;
      slots.inject('plugins.row.config', () => slots.register({
          name: 'plugins.row.config',
          key: ROW_KEY,
        }, (props) => props.view === 'summary'
        ? Summary({ form: props.form, t })
        : Page({ form: props.form, t })));
      // The same form under Settings: a bundle row alone is too hidden a home
      // for a plugin's options. The entry exists only while the Host serves
      // this row's settings namespace, so a profile without the row (or one
      // whose row exposes no volatile fields) shows no trace of the page.
      ctx.effect(() => ctx.configForms.whileServed([ROW_ID], () => {
        const form = ctx.configForms.get(ROW_ID);
        const offSection = slots.inject('settings.section', () => slots.register({
          name: 'settings.section',
          id: SECTION_ID,
          order: SECTION_ORDER,
          label: () => t('nav'),
          locale: NS,
          inject: () => ({
            mutate: (ops, revision) => form.mutate(ops, revision),
            hooks: {
              config: {
                getSnapshot: () => form.getSnapshot(),
                subscribe: (listener) => form.subscribe(listener),
              },
            },
            t,
          }),
        }, SettingsSection));
        const offIcon = slots.inject('settings.section.icon', () => slots.register({
          name: 'settings.section.icon',
          id: SECTION_ID,
          locale: NS,
        }, SectionIcon));
        // The floating debug log lives in the frame-wide overlay layer, above
        // every column, and renders only while the debug switch is on. It shares
        // the one form controller, so the switch it obeys is the same save.
        const offOverlay = slots.inject('shell.overlay', () => slots.register({
          name: 'shell.overlay',
          id: 'think-effort-debug',
          order: 40,
        }, (props) => DebugOverlay({ form, useSessions: props.useSessions, t })));
        return () => {
          offSection();
          offIcon();
          offOverlay();
        };
      }), 'think-effort: settings entry');
    }

    return { inject: ['slots', 'locale', 'configForms'], apply };
  },
});
