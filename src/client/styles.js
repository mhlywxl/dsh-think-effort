    /** Every `dte-*` rule; returned as one string and rendered by the page. */

    function styleText() {
      return `
        .dte-page { display: flex; flex-direction: column; gap: 18px; color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 1.55; }
        .dte-intro { margin: 0; color: var(--dsw-alias-label-secondary); max-width: 72ch; }
        .dte-summary { display: flex; flex-wrap: wrap; gap: 8px; }
        .dte-pill { border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); border-radius: 999px; padding: 3px 10px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
        .dte-pill b { color: var(--dsw-alias-label-primary); font-weight: 600; }
        .dte-section { border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); border-radius: 10px; overflow: hidden; }
        .dte-section-head { padding: 12px 14px; border-bottom: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); }
        .dte-section-title { margin: 0; font-size: 13px; font-weight: 600; }
        .dte-section-hint { margin: 3px 0 0; font-size: 12px; color: var(--dsw-alias-label-secondary); }
        .dte-row { display: grid; grid-template-columns: minmax(160px, 220px) minmax(0, 1fr); gap: 12px 18px; padding: 12px 14px; border-top: 1px solid var(--dsw-alias-border-l1); align-items: start; }
        .dte-row:first-child { border-top: 0; }
        .dte-row-label { padding-top: 5px; font-weight: 500; }
        .dte-row-hint { grid-column: 2; margin: -4px 0 0; font-size: 12px; color: var(--dsw-alias-label-secondary); }
        .dte-control { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
        .dte-inline { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
        .dte-input, .dte-select, .dte-textarea {
          box-sizing: border-box; width: 100%; max-width: 520px; padding: 6px 9px;
          border: 1px solid var(--dsw-alias-border-l1); border-radius: 7px;
          background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary);
          font: inherit; outline: none;
        }
        .dte-input:focus, .dte-select:focus, .dte-textarea:focus { border-color: var(--dsw-alias-brand-primary); }
        .dte-textarea { min-height: 68px; resize: vertical; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
        .dte-chip { display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; padding: 3px 10px; cursor: pointer; user-select: none; background: var(--dsw-alias-bg-base); }
        .dte-chip-on { border-color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent); }
        .dte-chip input { margin: 0; }
        .dte-switch { display: inline-flex; align-items: center; gap: 8px; cursor: pointer; user-select: none; }
        .dte-switch input { width: 15px; height: 15px; margin: 0; accent-color: var(--dsw-alias-brand-primary); }
        .dte-footer { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; position: sticky; bottom: 0; margin-top: 2px; padding: 12px 0 4px; border-top: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base); }
        .dte-btn { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 6px 16px; font: inherit; cursor: pointer; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); }
        .dte-btn:disabled { opacity: .55; cursor: default; }
        .dte-btn-primary { border-color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-brand-primary); color: #fff; }
        .dte-status { font-size: 12px; }
        .dte-status-ok { color: var(--dsw-alias-state-success-primary); }
        .dte-status-error { color: var(--dsw-alias-state-error-primary); }
        .dte-status-muted { color: var(--dsw-alias-label-secondary); }
        .dte-details { border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-1); }
        .dte-details > summary { cursor: pointer; padding: 11px 14px; font-weight: 600; }
        .dte-details[open] > summary { border-bottom: 1px solid var(--dsw-alias-border-l1); }
        .dte-details .dte-row:first-of-type { border-top: 0; }
        .dte-dbg-pill { position: fixed; right: 18px; bottom: 92px; z-index: 70; display: inline-flex; align-items: center; gap: 7px; padding: 6px 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; cursor: grab; user-select: none; touch-action: none; box-shadow: 0 6px 18px rgba(0, 0, 0, .16); pointer-events: auto; }
        .dte-dbg-pill:active { cursor: grabbing; }
        .dte-dbg-pill-count { min-width: 18px; padding: 0 5px; border-radius: 999px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent); color: var(--dsw-alias-brand-primary); font-variant-numeric: tabular-nums; }
        .dte-dbg-card { position: fixed; right: 18px; bottom: 92px; z-index: 71; display: flex; flex-direction: column; width: min(440px, calc(100vw - 32px)); max-height: min(52vh, 480px); border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary); box-shadow: 0 16px 40px rgba(0, 0, 0, .22); pointer-events: auto; overflow: hidden; }
        .dte-dbg-head { display: flex; align-items: center; gap: 8px; padding: 9px 12px; border-bottom: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); cursor: grab; user-select: none; touch-action: none; }
        .dte-dbg-head:active { cursor: grabbing; }
        .dte-dbg-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--dsw-alias-state-idle-primary); flex: none; }
        .dte-dbg-dot-live { background: var(--dsw-alias-state-success-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-state-success-primary) 22%, transparent); }
        .dte-dbg-title { font-size: 12px; font-weight: 600; }
        .dte-dbg-count { font-size: 11px; color: var(--dsw-alias-label-secondary); }
        .dte-dbg-head-actions { margin-left: auto; display: flex; gap: 4px; }
        .dte-dbg-btn { border: 1px solid var(--dsw-alias-border-l1); border-radius: 6px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); font: inherit; font-size: 11px; padding: 2px 7px; cursor: pointer; }
        .dte-dbg-btn:hover { color: var(--dsw-alias-label-primary); }
        .dte-dbg-filters { display: flex; flex-wrap: wrap; gap: 6px; padding: 7px 12px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
        .dte-dbg-chip { border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; padding: 2px 9px; font-size: 11px; cursor: pointer; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-secondary); }
        .dte-dbg-chip-on { border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent); }
        .dte-dbg-body { flex: 1 1 auto; min-height: 64px; overflow: auto; padding: 4px 0; }
        .dte-dbg-row { padding: 5px 12px; border-left: 2px solid transparent; font-size: 11px; }
        .dte-dbg-row + .dte-dbg-row { border-top: 1px solid color-mix(in srgb, var(--dsw-alias-border-l1) 55%, transparent); }
        .dte-dbg-row-switched { border-left-color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 6%, transparent); }
        .dte-dbg-line { display: flex; align-items: baseline; gap: 6px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; white-space: nowrap; overflow: hidden; }
        .dte-dbg-time { color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
        .dte-dbg-badge { flex: none; border-radius: 4px; padding: 0 4px; font-size: 10px; background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 18%, transparent); color: var(--dsw-alias-state-warn-primary); }
        .dte-dbg-purpose { flex: none; color: var(--dsw-alias-label-secondary); }
        .dte-dbg-levels { overflow: hidden; text-overflow: ellipsis; }
        .dte-dbg-levels b { color: var(--dsw-alias-brand-primary); font-weight: 600; }
        .dte-dbg-meta { display: flex; gap: 8px; margin-top: 1px; font-size: 10px; color: var(--dsw-alias-label-secondary); white-space: nowrap; overflow: hidden; }
        .dte-dbg-meta span { overflow: hidden; text-overflow: ellipsis; }
        .dte-dbg-reason { flex: none; border-radius: 4px; padding: 0 4px; font-size: 10px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent); color: var(--dsw-alias-brand-primary); }
        .dte-dbg-reason-plan { background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 16%, transparent); color: var(--dsw-alias-state-success-primary); }
        .dte-input-number { max-width: 180px; }
        .dte-dbg-empty { padding: 14px 12px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
        .dte-dbg-note { padding: 8px 12px; font-size: 11px; color: var(--dsw-alias-state-warn-primary); }
        .dte-dbg-foot { display: flex; align-items: center; gap: 8px; padding: 6px 12px; border-top: 1px solid var(--dsw-alias-border-l1); font-size: 10px; color: var(--dsw-alias-label-secondary); }
        .dte-dbg-foot-flash { color: var(--dsw-alias-state-success-primary); }
        @media (max-width: 720px) {
          .dte-row { grid-template-columns: minmax(0, 1fr); gap: 6px; }
          .dte-row-hint { grid-column: 1; }
          .dte-row-label { padding-top: 0; }
        }
      `;
    }
