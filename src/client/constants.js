    /** Page ids, storage keys and the purpose list this half renders. */

    const NS = 'think-effort';
    /** The bundle row this page belongs to; the row id is also the Host settings namespace. */
    const ROW_ID = 'think-effort';
    const ROW_KEY = `dsh-think-effort#${ROW_ID}`;
    /** Settings navigation section id; the shell pairs it with the icon of the same id. */
    const SECTION_ID = 'think-effort';
    /** Right after the built-in Plugins section (order 15): the plugin's own options. */
    const SECTION_ORDER = 16;
    /** Host route that serves the opt-in debug journal (see `src/host/debug.js`). */
    const DEBUG_PATH = '/think-effort/debug';
    const DEBUG_CLEAR_PATH = '/think-effort/debug/clear';
    /** The overlay's localStorage keys: a reopened page keeps the reader's window. */
    const DEBUG_OPEN_KEY = 'dte.debug.open';
    const DEBUG_POS_KEY = 'dte.debug.pos';
    /** The collapsed pill keeps its own spot: dragging it never relocates the window. */
    const DEBUG_PILL_POS_KEY = 'dte.debug.pill';
    const EFFORT_ORDER = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];
    const KNOWN_PURPOSES = ['session-title', 'compaction', 'auto-review'];
