// Settings that people may want to change. Keep them here, in one place.

// Proof gate, check 2: the newest log entry must be no more than this many
// minutes before the end of the query window.
export const FRESHNESS_MINUTES = 60;

// A rule whose source was last checked more than this many days ago shows
// "This may be out of date. Check with the vendor".
export const STALE_AFTER_DAYS = 90;

// How often the page re-checks running clocks, in milliseconds.
export const TICK_MS = 15000;
