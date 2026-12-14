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

    function readDebugPos(key) {
      const text = storageGet(key);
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
     * Keep a saved position reachable after the viewport shrinks or a position
     * was recorded on a wider screen.
     *
     * `width` is the surface's own width and `visibleHeight` the part that must
     * stay on screen (the pill's whole height, the card's grab strip). A zero
     * viewport (a bare test realm) passes the position through unchanged.
     */
    function clampWindowPos(pos, width, visibleHeight) {
      if (pos === null) return null;
      const viewportWidth = window.innerWidth || 0;
      const viewportHeight = window.innerHeight || 0;
      if (viewportWidth <= 0 || viewportHeight <= 0) return pos;
      return {
        left: clampNumber(pos.left, 8, Math.max(8, viewportWidth - width - 8)),
        top: clampNumber(pos.top, 8, Math.max(8, viewportHeight - visibleHeight)),
      };
    }

    /** The window's own width: the CSS rule's cap, or the viewport minus margins. */
    function debugCardWidth() {
      const viewportWidth = window.innerWidth || 0;
      return viewportWidth > 0 ? Math.min(440, viewportWidth - 32) : 0;
    }

    /** Inline placement for a floating surface; `null` keeps its corner default. */
    function posStyle(pos) {
      if (pos === null) return undefined;
      return {
        left: `${String(Math.round(pos.left))}px`,
        top: `${String(Math.round(pos.top))}px`,
        right: 'auto',
        bottom: 'auto',
      };
    }

    /**
     * Conservative pill size used to re-clamp a saved spot before measuring it.
     * The real element is measured while dragging; this only guards the first
     * paint after a smaller viewport (or a position saved on a wider screen).
     */
    const DEBUG_PILL_MAX_WIDTH = 220;
    const DEBUG_PILL_MAX_HEIGHT = 44;

    /**
     * Drag one fixed-position surface with the pointer.
     *
     * The same gesture serves both shapes of the debug window: the expanded
     * card's header and the collapsed pill's own box. `slop` is the travel (in
     * pixels) that still counts as a tap rather than a drag, so a plain press on
     * the pill still opens the window while a press-and-move relocates it.
     * `latest` stays `null` until the pointer actually travels, which lets both
     * callers keep their stored position untouched on a tap.
     *
     * The position is clamped against the surface's own measured size, so the
     * last drag of a wide screen can never strand the pill or the card off a
     * smaller viewport.
     */
    function beginWindowDrag(event, options) {
      if (event.button !== 0) return;
      const surface = options.surface;
      if (surface === null || surface === undefined || typeof surface.getBoundingClientRect !== 'function') return;
      const rect = surface.getBoundingClientRect();
      const offset = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      const slop = typeof options.slop === 'number' ? options.slop : 0;
      const visibleHeight = typeof options.visibleHeight === 'number' ? options.visibleHeight : rect.height;
      let moved = slop <= 0;
      let latest = null;
      // Suspending text selection keeps a drag from painting the page blue; a
      // realm without a document simply skips it.
      const bodyStyle = typeof document !== 'undefined' ? document.body?.style : undefined;
      const previousSelect = bodyStyle?.userSelect;
      if (options.blockSelection === true && bodyStyle !== undefined) bodyStyle.userSelect = 'none';
      const move = (moveEvent) => {
        if (!moved) {
          const dx = moveEvent.clientX - event.clientX;
          const dy = moveEvent.clientY - event.clientY;
          if (Math.abs(dx) <= slop && Math.abs(dy) <= slop) return;
          moved = true;
        }
        latest = clampWindowPos({
          left: moveEvent.clientX - offset.x,
          top: moveEvent.clientY - offset.y,
        }, rect.width, visibleHeight);
        options.onMove(latest);
      };
      const finish = (cancelled) => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        if (options.blockSelection === true && bodyStyle !== undefined) bodyStyle.userSelect = previousSelect ?? '';
        if (cancelled) return;
        if (moved && latest !== null) options.onDone(latest);
        else options.onTap?.();
      };
      const onUp = () => finish(false);
      const onCancel = () => finish(true);
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      if (options.preventDefault !== false) event.preventDefault();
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

    /**
     * Layout effect where the renderer has one, effect elsewhere.
     *
     * Re-clamping a saved spot must happen before paint: a position recorded on
     * a wider screen would otherwise be visible for one frame, then jump.
     */
    const useBeforePaintEffect = React.useLayoutEffect ?? React.useEffect;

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
      const [pos, setPos] = React.useState(() => readDebugPos(DEBUG_POS_KEY));
      // The collapsed pill is its own surface: it keeps a separate spot, so
      // dragging it while collapsed never moves where the expanded window opens.
      const [pillPos, setPillPos] = React.useState(() => readDebugPos(DEBUG_PILL_POS_KEY));
      // Measured once the pill exists, so re-clamping a saved spot against the
      // real box never nudges a placement that is still perfectly reachable.
      const [pillSize, setPillSize] = React.useState({ width: DEBUG_PILL_MAX_WIDTH, height: DEBUG_PILL_MAX_HEIGHT });
      const nextSeq = React.useRef(0);
      const flashTimer = React.useRef(null);
      const pillRef = React.useRef(null);
      /** Set by a pill drag that actually moved, so its trailing click opens nothing. */
      const pillMoved = React.useRef(false);

      React.useEffect(() => () => {
        if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
      }, []);

      // A saved spot from a wider window must stay reachable after a resize; the
      // pill is measured once it exists, the card is clamped by its CSS width.
      useBeforePaintEffect(() => {
        const measurePill = () => {
          const rect = pillRef.current?.getBoundingClientRect?.();
          if (typeof rect?.width !== 'number' || typeof rect?.height !== 'number' || rect.width <= 0 || rect.height <= 0) return;
          setPillSize((previous) => (
            previous.width === rect.width && previous.height === rect.height
              ? previous
              : { width: rect.width, height: rect.height }
          ));
        };
        measurePill();
        const onResize = () => {
          measurePill();
          setPillPos((previous) => {
            if (previous === null) return previous;
            const rect = pillRef.current?.getBoundingClientRect?.();
            return clampWindowPos(previous,
              typeof rect?.width === 'number' && rect.width > 0 ? rect.width : DEBUG_PILL_MAX_WIDTH,
              typeof rect?.height === 'number' && rect.height > 0 ? rect.height : DEBUG_PILL_MAX_HEIGHT);
          });
          setPos((previous) => previous === null ? previous : clampWindowPos(previous, debugCardWidth(), 48));
        };
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
      }, [open]);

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

      /** The card's grab strip: a header press drags unless it lands on a button. */
      const beginCardDrag = (event) => {
        const target = event.target;
        if (target !== null && typeof target?.closest === 'function' && target.closest('button') !== null) return;
        beginWindowDrag(event, {
          surface: event.currentTarget?.parentElement,
          visibleHeight: 48,
          onMove: setPos,
          onDone: (next) => {
            setPos(next);
            storageSet(DEBUG_POS_KEY, JSON.stringify(next));
          },
        });
      };

      /**
       * The collapsed pill doubles as its own drag handle: movement past the
       * slop threshold relocates it, and a plain tap still opens the window.
       */
      const beginPillDrag = (event) => {
        pillMoved.current = false;
        beginWindowDrag(event, {
          // The ref is the measured surface; a first paint (or a realm that
          // ignores refs) still drags from the pressed element itself.
          surface: pillRef.current ?? event.currentTarget,
          slop: 4,
          blockSelection: true,
          preventDefault: false,
          onMove: setPillPos,
          onDone: (next) => {
            pillMoved.current = true;
            setPillPos(next);
            storageSet(DEBUG_PILL_POS_KEY, JSON.stringify(next));
          },
          onTap: () => {
            setOpen(true);
            storageSet(DEBUG_OPEN_KEY, '1');
          },
        });
      };

      const pillStyle = posStyle(clampWindowPos(pillPos, pillSize.width, pillSize.height));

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
            ref: pillRef,
            className: 'dte-dbg-pill',
            style: pillStyle,
            title: t('debugPillDrag'),
            onPointerDown: beginPillDrag,
            // A tap opens the window (the pointer gesture may also have opened
            // it already); a drag's trailing click opens nothing, and a keyboard
            // activation still works because it never runs the drag helper.
            onClick: (event) => {
              if (pillMoved.current) {
                pillMoved.current = false;
                if (event?.detail !== 0) return;
              }
              setOpen(true);
              storageSet(DEBUG_OPEN_KEY, '1');
            },
          },
          h('span', { className: 'dte-dbg-dot' + (meta.enabled ? ' dte-dbg-dot-live' : '') }),
          t('debugPill'),
            entries.length > 0 ? h('span', { className: 'dte-dbg-pill-count' }, String(entries.length)) : null));
      }

      const style = posStyle(clampWindowPos(pos, debugCardWidth(), 48));
      return h(React.Fragment, null, h('style', null, styleText()),
        h('div', { className: 'dte-dbg-card', style },
        h('div', { className: 'dte-dbg-head', title: t('debugCardDrag'), onPointerDown: beginCardDrag },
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
