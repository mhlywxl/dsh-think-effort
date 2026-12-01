    /** Small presentational controls shared by the page and its debug window. */

    function Section({ title, hint, children }) {
      return h('section', { className: 'dte-section' },
        h('div', { className: 'dte-section-head' },
          h('h3', { className: 'dte-section-title' }, title),
          hint ? h('p', { className: 'dte-section-hint' }, hint) : null),
        children);
    }

    function Row({ key, label, hint, children }) {
      return h('div', { key, className: 'dte-row' },
        h('div', { className: 'dte-row-label' }, label),
        h('div', { className: 'dte-control' }, children),
        hint ? h('p', { className: 'dte-row-hint' }, hint) : null);
    }

    function Switch({ checked, onChange, label, disabled }) {
      return h('label', { className: 'dte-switch' },
        h('input', { type: 'checkbox', checked: checked === true, disabled, onChange: (event) => onChange(event.target.checked) }),
        h('span', null, label));
    }

    function levelOptions(draft, includeAuto) {
      const levels = depthLevels(draft);
      return levels.map((id) => ({ value: id, label: LEVEL_LABELS[id] ?? id }));
    }

    function Select({ value, options, onChange, disabled }) {
      const known = options.some((option) => option.value === value);
      return h('select', { className: 'dte-select', value: value ?? '', disabled, onChange: (event) => onChange(event.target.value) },
        !known && value !== undefined && value !== '' ? h('option', { value, disabled: true }, String(value)) : null,
        options.map((option) => h('option', { key: option.value, value: option.value, disabled: option.disabled }, option.label)));
    }
