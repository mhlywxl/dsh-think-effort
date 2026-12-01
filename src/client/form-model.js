    /** Form field definitions and the pure helpers the page reads drafts with. */

    const LEVEL_LABELS = {
      off: 'Off', minimal: 'Minimal', low: 'Low', medium: 'Medium',
      high: 'High', xhigh: 'Extra high', max: 'Max',
    };

    /** All fields the page edits, in display order. */
    const FIELDS = [
      'enabled', 'declareCapability', 'deepseekHosts', 'deepseekModelPattern',
      'declareModels', 'efforts', 'defaultEffort', 'autoLevel', 'autoScope',
      'auxDowngrade', 'auxPurposes', 'auxLevel', 'subagentLevel',
      'adaptiveEnabled', 'adaptiveExploration', 'adaptiveExplorationLevel',
      'adaptiveTrigger', 'adaptiveReasoningThreshold', 'adaptiveMinRounds',
      'adaptivePlanMode', 'adaptivePlanLevel',
      'parallelEnabled', 'parallelWriteFanout', 'parallelReadFanout',
      'debugOverlay', 'trace',
    ];

    function equal(a, b) {
      return JSON.stringify(a) === JSON.stringify(b);
    }

    function asArray(value) {
      return Array.isArray(value) ? value : [];
    }

    function splitList(text) {
      return String(text ?? '')
        .split(/[\n,，;；]+/)
        .map((item) => item.trim())
        .filter((item, index, all) => item !== '' && all.indexOf(item) === index);
    }

    /** Whether a string is a usable regular expression for model-id matching. */
    function validPattern(text) {
      try {
        new RegExp(String(text ?? ''));
        return true;
      } catch {
        return false;
      }
    }

    /** Depth vocabulary of a draft, escalation-ordered, without auto/off. */
    function depthLevels(draft) {
      const declared = asArray(draft?.efforts).filter((id) => typeof id === 'string' && id !== 'auto' && id !== 'off');
      const extra = declared.filter((id) => !EFFORT_ORDER.includes(id));
      return [...EFFORT_ORDER.filter((id) => declared.includes(id)), ...extra];
    }

    /** Depth Auto resolves to for the draft. */
    function autoDepth(draft) {
      if (!draft || draft.autoLevel === 'model-default' || draft.autoLevel === undefined) return draft?.defaultEffort;
      return draft.autoLevel;
    }

    function levelLabel(level) {
      if (level === 'inherit') return null;
      return LEVEL_LABELS[level] ?? level;
    }
