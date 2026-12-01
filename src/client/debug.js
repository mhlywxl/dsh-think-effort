    /** The floating effort-switch log: polling, filters and the overlay window. */

    // ── floating debug log ───────────────────────────────────────────────────
    // The Host keeps the journal (one record per model request, including
    // subagent sessions); this half only polls it while the switch is on and
    // renders it in a movable window over the conversation. Nothing here reads
    // the session log, so the window shows decisions the log cannot carry.

    function storageGet(key) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    }

    function storageSet(key, value) {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        /* a page without storage keeps its default window placement */
      }
    }

    function readDebugPos() {
      const text = storageGet(DEBUG_POS_KEY);
      if (typeof text !== 'string' || text === '') return null;
      try {
        const value = JSON.parse(text);
        if (typeof value?.left === 'number' && typeof value?.top === 'number') return { left: value.left, top: value.top };
      } catch {
        /* an unusable saved position falls back to the corner */
      }
      return null;
    }

    /**
     * Base prefix for the debug route.
     *
     * Both real page carriers reach the route with a document-relative URL:
     * the browser GUI is served by the Host itself, and DSH Desktop loads the
     * page from `dsh-app://app/` whose protocol handler forwards every unknown
     * path to the Host with its authentication cookie. Turning that URL into
     * the advertised `http://127.0.0.1:<port>` origin instead makes the request
     * cross-origin, and because a plugin route cannot answer CORS the browser
     * reports "Failed to fetch". Only a page without such a carrier (a
     * `file://` shell or a worker preview) needs the advertised origin.
     * @returns {string} '' for a relative URL, or an origin prefix.
     */
    function debugBase() {
      let protocol = '';
      try {
        protocol = window.location.protocol;
      } catch {
        /* no location in a bare test realm */
      }
      if (protocol === 'http:' || protocol === 'https:' || protocol === 'dsh-app:') return '';
      try {
        const transport = globalThis.__DSH_TRANSPORT__;
        if (transport !== null && typeof transport === 'object' && typeof transport.streamBaseUrl === 'string' && transport.streamBaseUrl !== '') {
          return new URL(transport.streamBaseUrl).origin;
        }
      } catch {
        /* an unusable carrier falls back to a relative URL */
      }
      return '';
    }

    /**
     * Fetch one debug-route path. A shell that owns the page transport (such as
     * a worker preview with a tunnel) carries the request itself; every other
     * page uses the browser's fetch against the relative URL.
     */
    function debugFetch(path, query, init) {
      const url = `${debugBase()}${path}${query ?? ''}`;
      const transport = globalThis.__DSH_TRANSPORT__;
      if (transport !== null && typeof transport === 'object' && typeof transport.fetch === 'function') return transport.fetch(url, init);
      return fetch(url, init);
    }

    function clockOf(at) {
      const date = new Date(typeof at === 'number' ? at : Date.now());
      const pad = (value) => String(value).padStart(2, '0');
      return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
    }

    function purposeLabel(purpose, t) {
      if (purpose === 'agent') return t('debugPurposeAgent');
      if (purpose === 'session-title') return t('debugPurposeTitle');
      if (purpose === 'compaction') return t('debugPurposeCompaction');
      if (purpose === 'auto-review') return t('debugPurposeReview');
      return typeof purpose === 'string' && purpose !== '' ? purpose : t('debugUnknown');
    }

    function shortModel(model) {
      const text = String(model ?? '');
      return text.length > 26 ? `${text.slice(0, 25)}…` : text;
    }

    function shortSession(entry) {
      if (typeof entry.title === 'string' && entry.title !== '') return entry.title;
      const id = typeof entry.sessionId === 'string' ? entry.sessionId : '';
      return id.length > 12 ? id.slice(0, 12) : id;
    }

    function clampNumber(value, low, high) {
      return Math.min(Math.max(value, low), high);
    }

    /** Subscribe to one config form without the slot framework's helper. */
    function useFormSnapshot(form) {
      const [snapshot, setSnapshot] = React.useState(() => form.getSnapshot());
      React.useEffect(() => {
        setSnapshot(form.getSnapshot());
        const dispose = form.subscribe(() => setSnapshot(form.getSnapshot()));
        return () => {
          if (typeof dispose === 'function') dispose();
        };
      }, [form]);
      return snapshot;
    }

    /** One line describing the live rules, shown in the window footer. */
    function debugSummary(value, t) {
      const auto = autoDepth(value) ?? '—';
      const sub = value?.subagentLevel === 'inherit' || value?.subagentLevel === undefined
        ? t('inherit')
        : value.subagentLevel === 'auto' ? t('auto') : (LEVEL_LABELS[value.subagentLevel] ?? value.subagentLevel);
      const aux = value?.auxDowngrade === false ? t('off') : (LEVEL_LABELS[value?.auxLevel] ?? value?.auxLevel ?? '—');
      return `Auto ${auto} · ${sub} · ${aux}`;
    }

    /** The settings snapshot a `volatile` save recorded in the journal. */
    function configText(entry, t) {
      const auto = entry.autoLevel === 'model-default' || entry.autoLevel === undefined ? entry.defaultEffort : entry.autoLevel;
      const sub = entry.subagentLevel === 'inherit' || entry.subagentLevel === undefined ? t('inherit') : entry.subagentLevel;
      const aux = entry.auxDowngrade === false ? t('off') : entry.auxLevel;
      const debug = entry.debugOverlay === true ? t('on') : t('off');
      return `${auto ?? '—'} · ${sub ?? '—'} · ${aux ?? '—'} · ${debug}`;
    }

    function debugRow(entry, t) {
      const switched = entry?.switched === true;
      const className = `dte-dbg-row${switched ? ' dte-dbg-row-switched' : ''}`;
      if (entry?.kind === 'config') {
        return h('div', { key: entry.seq, className },
          h('div', { className: 'dte-dbg-line' },
            h('span', { className: 'dte-dbg-time' }, clockOf(entry.at)),
            h('span', { className: 'dte-dbg-purpose' }, t('debugKindConfig')),
            h('span', { className: 'dte-dbg-levels' }, configText(entry, t))),
          h('div', { className: 'dte-dbg-meta' },
            h('span', null, `enabled ${entry.enabled === false ? 'off' : 'on'}`)));
      }
      if (entry?.kind === 'capability') {
        const declared = Array.isArray(entry.declared) ? entry.declared : [];
        const efforts = Array.isArray(entry.efforts) ? entry.efforts.join('/') : '—';
        return h('div', { key: entry.seq, className },
          h('div', { className: 'dte-dbg-line' },
            h('span', { className: 'dte-dbg-time' }, clockOf(entry.at)),
            h('span', { className: 'dte-dbg-purpose' }, t('debugKindCapability')),
            h('span', { className: 'dte-dbg-levels' }, `${declared.length} × ${efforts} → ${entry.defaultEffort ?? '—'}`)),
          h('div', { className: 'dte-dbg-meta' },
            h('span', { title: declared.join(', ') }, declared.join(', '))));
      }
      const requested = typeof entry?.requested === 'string' ? entry.requested : t('debugModelDefault');
      const applied = typeof entry?.applied === 'string' ? entry.applied : t('debugModelDefault');
      return h('div', {
        key: entry?.seq,
        className,
        title: `${entry?.provider ?? ''}/${entry?.model ?? ''}`,
      },
        h('div', { className: 'dte-dbg-line' },
          h('span', { className: 'dte-dbg-time' }, clockOf(entry?.at)),
          entry?.subagent === true ? h('span', { className: 'dte-dbg-badge' }, t('debugSubagent')) : null,
          h('span', { className: 'dte-dbg-purpose' }, purposeLabel(entry?.purpose, t)),
          entry?.reason === 'exploration'
            ? h('span', { className: 'dte-dbg-reason' }, t('debugReasonExploration'))
            : entry?.reason === 'plan'
              ? h('span', { className: 'dte-dbg-reason dte-dbg-reason-plan' }, t('debugReasonPlan'))
              : null,
          h('span', { className: 'dte-dbg-levels' }, requested, ' → ', h('b', null, applied)),
          entry?.changed === true
            ? h('span', { className: 'dte-dbg-purpose', title: `${entry.from ?? '—'} → ${applied}` }, '⇄')
            : null),
        h('div', { className: 'dte-dbg-meta' },
          h('span', null, shortModel(entry?.model)),
          h('span', { title: entry?.sessionId ?? '' }, shortSession(entry ?? {}))));
    }

    /**
     * The conversation's floating debug window.
     *
     * Rendered only while `debugOverlay` is on. It polls the Host journal as a
     * delta, keeps a bounded local copy, and groups nothing: the reader wants
     * the raw per-request decision, including subagent sessions, which share
     * the same Host process and therefore the same journal.
     */
    function DebugOverlay({ form, useSessions, t }) {
      const snapshot = useFormSnapshot(form);
      const enabled = snapshot?.status === 'ready' && snapshot.value?.debugOverlay === true;
      // The main-view Session is the one this conversation is showing; the
      // filter also admits its subagent descendants through the durable links.
      const current = typeof useSessions === 'function'
        ? useSessions((state) => {
            const rows = Object.values(state?.byId ?? {});
            for (const row of rows) {
              if (row !== null && typeof row === 'object' && (row.retainedBy?.mainView ?? 0) > 0) return row.id;
            }
            return null;
          })
        : null;
      const [open, setOpen] = React.useState(() => storageGet(DEBUG_OPEN_KEY) === '1');
      const [entries, setEntries] = React.useState([]);
      const [meta, setMeta] = React.useState({ enabled: false, latest: 0, error: null });
      const [filter, setFilter] = React.useState('current');
      const [flash, setFlash] = React.useState(null);
      const [pos, setPos] = React.useState(() => readDebugPos());
      const nextSeq = React.useRef(0);
      const flashTimer = React.useRef(null);

      React.useEffect(() => () => {
        if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
      }, []);

      React.useEffect(() => {
        if (!enabled) return undefined;
        let stopped = false;
        let timer = null;
        const schedule = (delay) => {
          if (!stopped) timer = window.setTimeout(poll, delay);
        };
        const poll = () => {
          debugFetch(DEBUG_PATH, `?since=${String(nextSeq.current)}`, {
            cache: 'no-store',
            headers: { accept: 'application/json' },
          })
            .then((response) => (response.ok ? response.json() : Promise.reject(new Error(`HTTP ${String(response.status)}`))))
            .then((payload) => {
              if (stopped || payload === null || typeof payload !== 'object') return;
              if (payload.enabled === false) {
                setEntries([]);
                setMeta({ enabled: false, latest: 0, error: null });
                nextSeq.current = 0;
                return;
              }
              const reset = payload.reset === true;
              if (reset) setEntries([]);
              const fresh = Array.isArray(payload.entries) ? payload.entries : [];
              if (typeof payload.latest === 'number') nextSeq.current = payload.latest;
              if (fresh.length > 0) {
                setEntries((previous) => [...(reset ? [] : previous), ...fresh].slice(-300));
              }
              setMeta({ enabled: true, latest: typeof payload.latest === 'number' ? payload.latest : 0, error: null });
            })
            .catch((error) => {
              if (!stopped) setMeta((previous) => ({ ...previous, error: String(error?.message ?? error) }));
            })
            .finally(() => {
              schedule(open ? 700 : 2500);
            });
        };
        poll();
        return () => {
          stopped = true;
          if (timer !== null) window.clearTimeout(timer);
        };
      }, [enabled, open]);

      const flashText = (text) => {
        setFlash(text);
        if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
        flashTimer.current = window.setTimeout(() => {
          flashTimer.current = null;
          setFlash(null);
        }, 1800);
      };

      if (!enabled) return null;

      const visible = entries.filter((entry) => {
        if (entry?.kind !== 'request') return filter !== 'switched';
        if (filter === 'switched') return entry.switched === true;
        if (filter === 'current' && current !== null) {
          return entry.sessionId === current || entry.parentSession === current || entry.rootSessionId === current;
        }
        return true;
      });

      const copy = () => {
        const text = visible.map((entry) => {
          if (entry?.kind === 'request') {
            return `${clockOf(entry.at)} ${entry.subagent === true ? '[sub]' : '[main]'} ${entry.provider}/${entry.model} ${entry.purpose ?? '-'} ${entry.requested ?? 'default'} -> ${entry.applied ?? 'default'}${entry.reason ? ` [${entry.reason}]` : ''}`;
          }
          if (entry?.kind === 'capability') return `${clockOf(entry.at)} [capability] ${(entry.declared ?? []).join(', ')}`;
          return `${clockOf(entry.at)} [config] ${configText(entry ?? {}, t)}`;
        }).join('\n');
        try {
          const write = navigator.clipboard?.writeText?.(text);
          if (write !== undefined) write.then(() => flashText(t('debugCopied'))).catch(() => undefined);
          else flashText(t('debugCopied'));
        } catch {
          /* a page without clipboard access simply cannot copy */
        }
      };

      const clear = () => {
        nextSeq.current = 0;
        setEntries([]);
        debugFetch(DEBUG_CLEAR_PATH, '', { method: 'POST', headers: { 'x-think-effort-debug': '1' } }).catch(() => undefined);
      };

      const collapse = () => {
        setOpen(false);
        storageSet(DEBUG_OPEN_KEY, '0');
      };

      const beginDrag = (event) => {
        if (event.button !== 0) return;
        const target = event.target;
        if (target !== null && typeof target?.closest === 'function' && target.closest('button') !== null) return;
        const card = event.currentTarget?.parentElement;
        if (card === null || card === undefined || typeof card.getBoundingClientRect !== 'function') return;
        const rect = card.getBoundingClientRect();
        const offset = { x: event.clientX - rect.left, y: event.clientY - rect.top };
        const move = (moveEvent) => {
          const maxLeft = Math.max(0, (window.innerWidth || 0) - rect.width - 8);
          const maxTop = Math.max(0, (window.innerHeight || 0) - 48);
          setPos({
            left: clampNumber(moveEvent.clientX - offset.x, 8, maxLeft),
            top: clampNumber(moveEvent.clientY - offset.y, 8, maxTop),
          });
        };
        const end = () => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', end);
          window.removeEventListener('pointercancel', end);
          setPos((currentPos) => {
            if (currentPos !== null) storageSet(DEBUG_POS_KEY, JSON.stringify(currentPos));
            return currentPos;
          });
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', end);
        window.addEventListener('pointercancel', end);
        event.preventDefault();
      };

      const filterChip = (id, label) => h('button', {
        type: 'button',
        key: id,
        className: 'dte-dbg-chip' + (filter === id ? ' dte-dbg-chip-on' : ''),
        onClick: () => setFilter(id),
      }, label);

      if (!open) {
        return h(React.Fragment, null, h('style', null, styleText()),
          h('button', {
            type: 'button',
            className: 'dte-dbg-pill',
            title: t('debugPill'),
            onClick: () => {
              setOpen(true);
              storageSet(DEBUG_OPEN_KEY, '1');
            },
          },
          h('span', { className: 'dte-dbg-dot' + (meta.enabled ? ' dte-dbg-dot-live' : '') }),
          t('debugPill'),
            entries.length > 0 ? h('span', { className: 'dte-dbg-pill-count' }, String(entries.length)) : null));
      }

      const style = pos === null
        ? undefined
        : { left: `${String(pos.left)}px`, top: `${String(pos.top)}px`, right: 'auto', bottom: 'auto' };
      return h(React.Fragment, null, h('style', null, styleText()),
        h('div', { className: 'dte-dbg-card', style },
        h('div', { className: 'dte-dbg-head', onPointerDown: beginDrag },
          h('span', { className: 'dte-dbg-dot' + (meta.enabled ? ' dte-dbg-dot-live' : '') }),
          h('span', { className: 'dte-dbg-title' }, t('debugTitle')),
          h('span', { className: 'dte-dbg-count' }, t('debugCount', { n: String(visible.length) })),
          h('div', { className: 'dte-dbg-head-actions' },
            h('button', { type: 'button', className: 'dte-dbg-btn', onClick: copy }, flash ?? t('debugCopy')),
            h('button', { type: 'button', className: 'dte-dbg-btn', onClick: clear }, t('debugClear')),
            h('button', { type: 'button', className: 'dte-dbg-btn', title: t('debugCollapse'), onClick: collapse }, '—'))),
        h('div', { className: 'dte-dbg-filters' },
          filterChip('current', t('debugFilterCurrent')),
          filterChip('all', t('debugFilterAll')),
          filterChip('switched', t('debugFilterSwitched'))),
        meta.error !== null
          ? h('div', { className: 'dte-dbg-note' }, `${t('debugLoadFailed')}${meta.error}`)
          : null,
        meta.error === null && meta.enabled !== true
          ? h('div', { className: 'dte-dbg-note' }, t('debugDisabledOnHost'))
          : null,
        h('div', { className: 'dte-dbg-body' },
          visible.length === 0
            ? h('div', { className: 'dte-dbg-empty' }, t('debugEmpty'))
            : [...visible].reverse().map((entry) => debugRow(entry, t))),
        h('div', { className: 'dte-dbg-foot' },
          h('span', null, debugSummary(snapshot.value ?? {}, t)),
          h('span', { style: { marginLeft: 'auto' } }, meta.enabled ? t('debugLive') : t('debugPaused')))));
    }
