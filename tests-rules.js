/* One place that decides which To test steps count. Used by tests.html, progress.html and the Hub's badge.
   The rules behind it: night-shift/to-test-standard.md
     active   needs his hands or his decision now (counts in the bubble)
     later    its group has a waitFor (never counts)
     expired  sat too long, so it steps out by itself (shown in the Archive, can be brought back)
     done / broken / retired   exactly what the step's status says */
(function (root) {
  var MAX_ACTIVE = 15, ACTIVE_DAYS = 21, LATER_DAYS = 90, DAY = 864e5;
  function key(t) { return t.app + '|' + t.for; }
  function guide(data, t) { return (data && data.guides && data.guides[key(t)]) || {}; }
  function state(t, data, now) {
    if (t.status !== 'open') return t.status;
    var g = guide(data, t), later = !!String(g.waitFor || '').trim();
    /* the clock starts when the step was made, or later: when what it waited on was ready, or he brought it back */
    var since = Math.max.apply(null, [t.created, t.readyAt, g.readyAt].map(function (d) { return Date.parse(d) || 0; }));
    if (since && (now || Date.now()) - since > (later ? LATER_DAYS : ACTIVE_DAYS) * DAY) return 'expired';
    return later ? 'later' : 'active';
  }
  function active(data, now) { return ((data && data.tests) || []).filter(function (t) { return state(t, data, now) === 'active'; }); }
  root.ToTest = { MAX_ACTIVE: MAX_ACTIVE, ACTIVE_DAYS: ACTIVE_DAYS, LATER_DAYS: LATER_DAYS, key: key, guide: guide, state: state, active: active };
})(typeof window !== 'undefined' ? window : globalThis);
