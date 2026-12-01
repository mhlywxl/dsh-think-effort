    /** The live settings form (row config and Settings section share it). */

    function Page({ form, t }) {
      const state = form?.state;
      const value = state?.value ?? {};
      const [draft, setDraft] = React.useState(null);
      const [dirty, setDirty] = React.useState(false);
      const [busy, setBusy] = React.useState(false);
      const [message, setMessage] = React.useState(null);
      const serialized = JSON.stringify(value);

      React.useEffect(() => {
        if (dirty) return;
        setDraft(JSON.parse(serialized));
      }, [serialized, dirty]);

      const current = draft ?? value;
      const levels = depthLevels(current);
      const levelChoices = levels.length > 0 ? levels : ['low', 'high', 'max'];
      const auto = autoDepth(current) ?? '(adapter default)';
      const sub = current.subagentLevel === 'inherit' || current.subagentLevel === undefined
        ? t('inherit')
        : current.subagentLevel === 'auto' ? t('auto') : levelLabel(current.subagentLevel);
      const aux = current.auxDowngrade === false ? t('off') : (levelLabel(current.auxLevel) ?? current.auxLevel);

      if (form === undefined) {
        return h('div', { className: 'dte-page' }, h('style', null, styleText()),
          h('p', { className: 'dte-intro' }, t('noForm')));
      }
      if (state?.status === 'loading') {
        return h('div', { className: 'dte-page' }, h('style', null, styleText()),
          h('p', { className: 'dte-intro' }, t('loading')));
      }
      if (state?.status === 'unavailable') {
        return h('div', { className: 'dte-page' }, h('style', null, styleText()),
          h('p', { className: 'dte-intro' }, t('unavailable')));
      }

      const patch = (field, next) => {
        setDirty(true);
        setMessage(null);
        setDraft({ ...(draft ?? value), [field]: next });
      };

      const validate = () => {
        if (asArray(current.efforts).length === 0) return t('invalidEfforts');
        if (!validPattern(current.deepseekModelPattern)) return t('invalidPattern');
        const threshold = current.adaptiveReasoningThreshold;
        if (typeof threshold !== 'number' || !Number.isFinite(threshold) || threshold < 0) return t('adaptiveThresholdInvalid');
        const rounds = current.adaptiveMinRounds;
        if (typeof rounds !== 'number' || !Number.isFinite(rounds) || rounds < 1) return t('adaptiveRoundsInvalid');
        const writeFanout = current.parallelWriteFanout ?? 4;
        if (typeof writeFanout !== 'number' || !Number.isInteger(writeFanout) || writeFanout < 1 || writeFanout > 8) return t('parallelFanoutInvalid');
        const readFanout = current.parallelReadFanout ?? 8;
        if (typeof readFanout !== 'number' || !Number.isInteger(readFanout) || readFanout < 1 || readFanout > 12) return t('parallelFanoutInvalid');
        for (const entry of asArray(current.declareModels)) {
          if (entry.includes('/')) continue;
          if (!validPattern(entry)) return t('invalidPattern');
        }
        return null;
      };

      const save = async () => {
        const invalid = validate();
        if (invalid !== null) {
          setMessage({ kind: 'error', text: invalid });
          return;
        }
        const ops = [];
        for (const field of FIELDS) {
          if (!equal(current[field], value[field])) {
            ops.push({ op: 'set', path: [field], value: current[field] });
          }
        }
        if (ops.length === 0) {
          setMessage({ kind: 'muted', text: t('noChanges') });
          return;
        }
        setBusy(true);
        try {
          const accepted = await form.mutate(ops, state.revision);
          if (accepted) {
            setDirty(false);
            setDraft(null);
            setMessage({ kind: 'ok', text: t('saved') });
          } else {
            setMessage({ kind: 'error', text: t('saveFailed') });
          }
        } catch (error) {
          setMessage({ kind: 'error', text: `${t('saveFailed')} ${error instanceof Error ? error.message : String(error)}` });
        } finally {
          setBusy(false);
        }
      };

      const reset = async () => {
        if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !window.confirm(t('resetConfirm'))) return;
        const user = state.user !== null && typeof state.user === 'object' ? state.user : {};
        const ops = FIELDS.filter((field) => Object.prototype.hasOwnProperty.call(user, field))
          .map((field) => ({ op: 'unset', path: [field] }));
        if (ops.length === 0) {
          setMessage({ kind: 'muted', text: t('noChanges') });
          return;
        }
        setBusy(true);
        try {
          const accepted = await form.mutate(ops, state.revision);
          if (accepted) {
            setDirty(false);
            setDraft(null);
            setMessage({ kind: 'ok', text: t('saved') });
          } else {
            setMessage({ kind: 'error', text: t('resetFailed') });
          }
        } catch (error) {
          setMessage({ kind: 'error', text: `${t('resetFailed')} ${error instanceof Error ? error.message : String(error)}` });
        } finally {
          setBusy(false);
        }
      };

      const toggleEffort = (level) => {
        const declared = asArray(current.efforts);
        const next = declared.includes(level)
          ? declared.filter((id) => id !== level)
          : [...declared, level].sort((a, b) => {
            const ia = EFFORT_ORDER.indexOf(a);
            const ib = EFFORT_ORDER.indexOf(b);
            return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
          });
        patch('efforts', next);
      };

      const togglePurpose = (purpose) => {
        const purposes = asArray(current.auxPurposes);
        patch('auxPurposes', purposes.includes(purpose)
          ? purposes.filter((item) => item !== purpose)
          : [...purposes, purpose]);
      };

      const customPurposes = asArray(current.auxPurposes).filter((purpose) => !KNOWN_PURPOSES.includes(purpose));

      const autoOptions = [
        { value: 'model-default', label: t('followDefault') },
        ...levelChoices.map((id) => ({ value: id, label: LEVEL_LABELS[id] ?? id })),
      ];
      const subagentOptions = [
        { value: 'inherit', label: t('inherit') },
        { value: 'auto', label: t('auto') },
        ...levelChoices.map((id) => ({ value: id, label: LEVEL_LABELS[id] ?? id })),
      ];
      const scopeOptions = [
        { value: 'all', label: t('all') },
        { value: 'declared', label: t('declared') },
        { value: 'off', label: t('off') },
      ];
      const levelSelect = (field) => Select({
        value: current[field],
        options: levelChoices.map((id) => ({ value: id, label: LEVEL_LABELS[id] ?? id })),
        onChange: (next) => patch(field, next),
        disabled: busy,
      });

      // DeepSeek V4's native vocabulary first, then any extra level this row
      // already declares; never offer a standard level the endpoint lacks.
      const declaredEfforts = [...new Set(['low', 'high', 'max', ...asArray(current.efforts)])];

      return h('div', { className: 'dte-page' },
        h('style', null, styleText()),
        h('p', { className: 'dte-intro' }, t('intro')),
        h('div', { className: 'dte-summary' },
          h('span', { className: 'dte-pill' }, t('autoRow'), ' ', h('b', null, auto)),
          h('span', { className: 'dte-pill' }, t('subagentRow'), ' ', h('b', null, sub)),
          h('span', { className: 'dte-pill' }, t('sectionAux'), ' ', h('b', null, aux))),
        Section({
          title: t('sectionPurpose'),
          hint: t('sectionPurposeHint'),
          children: [
            Row({
              key: 'enabled',
              label: t('enabledRow'),
              hint: t('enabledHint'),
              children: Switch({ checked: current.enabled !== false, disabled: busy, label: current.enabled === false ? t('off') : t('on'), onChange: (next) => patch('enabled', next) }),
            }),
            Row({
              key: 'auto',
              label: t('autoRow'),
              hint: t('autoRowHint'),
              children: Select({ value: current.autoLevel ?? 'model-default', options: autoOptions, disabled: busy, onChange: (next) => patch('autoLevel', next) }),
            }),
            Row({
              key: 'default',
              label: t('defaultRow'),
              hint: t('defaultRowHint'),
              children: Select({ value: current.defaultEffort, options: levelChoices.map((id) => ({ value: id, label: LEVEL_LABELS[id] ?? id })), disabled: busy, onChange: (next) => patch('defaultEffort', next) }),
            }),
            Row({
              key: 'subagent',
              label: t('subagentRow'),
              hint: t('subagentRowHint'),
              children: Select({ value: current.subagentLevel ?? 'inherit', options: subagentOptions, disabled: busy, onChange: (next) => patch('subagentLevel', next) }),
            }),
            Row({
              key: 'scope',
              label: t('autoScopeRow'),
              hint: t('autoScopeHint'),
              children: Select({ value: current.autoScope ?? 'all', options: scopeOptions, disabled: busy, onChange: (next) => patch('autoScope', next) }),
            }),
          ],
        }),
        Section({
          title: t('sectionAux'),
          children: [
            Row({
              key: 'auxSwitch',
              label: t('auxSwitch'),
              hint: t('auxSwitchHint'),
              children: Switch({ checked: current.auxDowngrade !== false, disabled: busy, label: current.auxDowngrade === false ? t('off') : t('on'), onChange: (next) => patch('auxDowngrade', next) }),
            }),
            Row({
              key: 'auxLevel',
              label: t('auxLevelRow'),
              children: levelSelect('auxLevel'),
            }),
            Row({
              key: 'auxPurposes',
              label: t('auxPurposesRow'),
              hint: t('auxPurposesHint'),
              children: [
                h('div', { key: 'known', className: 'dte-inline' },
                  KNOWN_PURPOSES.map((purpose) => h('label', {
                    key: purpose,
                    className: 'dte-chip' + (asArray(current.auxPurposes).includes(purpose) ? ' dte-chip-on' : ''),
                  },
                  h('input', {
                    type: 'checkbox',
                    checked: asArray(current.auxPurposes).includes(purpose),
                    disabled: busy,
                    onChange: () => togglePurpose(purpose),
                  }),
                  h('code', null, purpose)))),
                h('input', {
                  key: 'other',
                  className: 'dte-input',
                  placeholder: t('auxOther'),
                  value: customPurposes.join(', '),
                  disabled: busy,
                  onChange: (event) => {
                    const known = asArray(current.auxPurposes).filter((purpose) => KNOWN_PURPOSES.includes(purpose));
                    patch('auxPurposes', [...known, ...splitList(event.target.value)]);
                  },
                }),
              ],
            }),
          ],
        }),
        Section({
          title: t('sectionCapability'),
          children: [
            Row({
              key: 'declare',
              label: t('capabilitySwitch'),
              hint: t('capabilitySwitchHint'),
              children: Switch({ checked: current.declareCapability !== false, disabled: busy, label: current.declareCapability === false ? t('off') : t('on'), onChange: (next) => patch('declareCapability', next) }),
            }),
            Row({
              key: 'efforts',
              label: t('effortsRow'),
              hint: t('effortsHint'),
              children: h('div', { className: 'dte-inline' },
                declaredEfforts.map((level) => h('label', {
                  key: level,
                  className: 'dte-chip' + (asArray(current.efforts).includes(level) ? ' dte-chip-on' : ''),
                },
                h('input', {
                  type: 'checkbox',
                  checked: asArray(current.efforts).includes(level),
                  disabled: busy,
                  onChange: () => toggleEffort(level),
                }),
                LEVEL_LABELS[level] ?? level))),
            }),
            Row({
              key: 'hosts',
              label: t('hostsRow'),
              hint: t('hostsHint'),
              children: h('input', {
                className: 'dte-input',
                value: asArray(current.deepseekHosts).join(', '),
                disabled: busy,
                placeholder: 'deepseek.com',
                onChange: (event) => patch('deepseekHosts', splitList(event.target.value)),
              }),
            }),
            Row({
              key: 'pattern',
              label: t('patternRow'),
              hint: t('patternHint'),
              children: h('input', {
                className: 'dte-input',
                value: current.deepseekModelPattern ?? '',
                disabled: busy,
                placeholder: '^deepseek',
                onChange: (event) => patch('deepseekModelPattern', event.target.value),
              }),
            }),
            Row({
              key: 'declareModels',
              label: t('declareModelsRow'),
              hint: t('declareModelsHint'),
              children: h('textarea', {
                className: 'dte-textarea',
                value: asArray(current.declareModels).join('\n'),
                disabled: busy,
                placeholder: 'my-gateway/deepseek-v4.1-flash-1017\n^deepseek-',
                onChange: (event) => patch('declareModels', splitList(event.target.value)),
              }),
            }),
          ],
        }),
        Section({
          title: t('sectionAdaptive'),
          hint: t('adaptiveSectionHint'),
          children: [
            Row({
              key: 'adaptiveEnabled',
              label: t('adaptiveEnabledRow'),
              hint: t('adaptiveEnabledHint'),
              children: Switch({ checked: current.adaptiveEnabled === true, disabled: busy, label: current.adaptiveEnabled === true ? t('on') : t('off'), onChange: (next) => patch('adaptiveEnabled', next) }),
            }),
            Row({
              key: 'adaptiveExploration',
              label: t('adaptiveExplorationRow'),
              hint: t('adaptiveExplorationHint'),
              children: Switch({ checked: current.adaptiveExploration !== false, disabled: busy, label: current.adaptiveExploration === false ? t('off') : t('on'), onChange: (next) => patch('adaptiveExploration', next) }),
            }),
            Row({
              key: 'adaptiveExplorationLevel',
              label: t('adaptiveExplorationLevelRow'),
              children: levelSelect('adaptiveExplorationLevel'),
            }),
            Row({
              key: 'adaptiveTrigger',
              label: t('adaptiveTriggerRow'),
              hint: t('adaptiveTriggerHint'),
              children: Select({
                value: current.adaptiveTrigger ?? 'auto',
                options: [
                  { value: 'auto', label: t('adaptiveTriggerAuto') },
                  { value: 'rounds', label: t('adaptiveTriggerRounds') },
                  { value: 'reasoning', label: t('adaptiveTriggerReasoning') },
                ],
                disabled: busy,
                onChange: (next) => patch('adaptiveTrigger', next),
              }),
            }),
            Row({
              key: 'adaptiveThreshold',
              label: t('adaptiveThresholdRow'),
              hint: t('adaptiveThresholdHint'),
              children: h('input', {
                className: 'dte-input dte-input-number',
                type: 'number',
                min: 0,
                step: 100,
                value: current.adaptiveReasoningThreshold ?? 1500,
                disabled: busy,
                onChange: (event) => patch('adaptiveReasoningThreshold', event.target.value === '' ? 0 : Number(event.target.value)),
              }),
            }),
            Row({
              key: 'adaptiveRounds',
              label: t('adaptiveMinRoundsRow'),
              hint: t('adaptiveMinRoundsHint'),
              children: h('input', {
                className: 'dte-input dte-input-number',
                type: 'number',
                min: 1,
                step: 1,
                value: current.adaptiveMinRounds ?? 1,
                disabled: busy,
                onChange: (event) => patch('adaptiveMinRounds', event.target.value === '' ? 1 : Number(event.target.value)),
              }),
            }),
            Row({
              key: 'adaptivePlan',
              label: t('adaptivePlanRow'),
              hint: t('adaptivePlanHint'),
              children: Switch({ checked: current.adaptivePlanMode !== false, disabled: busy, label: current.adaptivePlanMode === false ? t('off') : t('on'), onChange: (next) => patch('adaptivePlanMode', next) }),
            }),
            Row({
              key: 'adaptivePlanLevel',
              label: t('adaptivePlanLevelRow'),
              children: levelSelect('adaptivePlanLevel'),
            }),
          ],
        }),
        Section({
          title: t('sectionParallel'),
          hint: t('parallelSectionHint'),
          children: [
            Row({
              key: 'parallelEnabled',
              label: t('parallelEnabledRow'),
              hint: t('parallelEnabledHint'),
              children: Switch({ checked: current.parallelEnabled === true, disabled: busy, label: current.parallelEnabled === true ? t('on') : t('off'), onChange: (next) => patch('parallelEnabled', next) }),
            }),
            Row({
              key: 'parallelWriteFanout',
              label: t('parallelWriteFanoutRow'),
              hint: t('parallelWriteFanoutHint'),
              children: h('input', {
                className: 'dte-input dte-input-number',
                type: 'number',
                min: 1,
                max: 8,
                step: 1,
                value: current.parallelWriteFanout ?? 4,
                disabled: busy,
                onChange: (event) => patch('parallelWriteFanout', event.target.value === '' ? 1 : Number(event.target.value)),
              }),
            }),
            Row({
              key: 'parallelReadFanout',
              label: t('parallelReadFanoutRow'),
              hint: t('parallelReadFanoutHint'),
              children: h('input', {
                className: 'dte-input dte-input-number',
                type: 'number',
                min: 1,
                max: 12,
                step: 1,
                value: current.parallelReadFanout ?? 8,
                disabled: busy,
                onChange: (event) => patch('parallelReadFanout', event.target.value === '' ? 1 : Number(event.target.value)),
              }),
            }),
          ],
        }),
        Section({
          title: t('debugSection'),
          hint: t('debugSectionHint'),
          children: [
            Row({
              key: 'debugOverlay',
              label: t('debugOverlayRow'),
              hint: t('debugOverlayHint'),
              children: Switch({ checked: current.debugOverlay === true, disabled: busy, label: current.debugOverlay === true ? t('on') : t('off'), onChange: (next) => patch('debugOverlay', next) }),
            }),
            Row({
              key: 'trace',
              label: t('debugTraceRow'),
              hint: t('debugTraceHint'),
              children: Switch({ checked: current.trace === true, disabled: busy, label: current.trace === true ? t('on') : t('off'), onChange: (next) => patch('trace', next) }),
            }),
          ],
        }),
        h('div', { className: 'dte-footer' },
          h('button', { className: 'dte-btn dte-btn-primary', disabled: busy || !dirty, onClick: () => void save() }, busy ? t('saving') : t('save')),
          h('button', { className: 'dte-btn', disabled: busy, onClick: () => void reset() }, t('reset')),
          message !== null
            ? h('span', { className: `dte-status dte-status-${message.kind}` }, message.text)
            : h('span', { className: 'dte-status dte-status-muted' }, dirty ? t('unsaved') : '')));
    }

    function Summary({ form, t }) {
      const value = form?.state?.value ?? {};
      const auto = autoDepth(value) ?? '—';
      const sub = value.subagentLevel === 'inherit' || value.subagentLevel === undefined
        ? t('inherit')
        : value.subagentLevel === 'auto' ? t('auto') : levelLabel(value.subagentLevel);
      const aux = value.auxDowngrade === false ? t('off') : (levelLabel(value.auxLevel) ?? value.auxLevel ?? '—');
      return t('summary', { auto, sub, aux });
    }
