// Dev-only stub of the chrome.* APIs so extension pages render in a
// plain browser for visual checks. Never shipped: the manifest does not
// reference this file and tools/ is excluded from the store package.
(function () {
  var hash = location.hash.replace('#', '');
  var flags = {};
  hash.split(',').forEach(function (f) {
    if (f) flags[f] = true;
  });

  var fixture = {
    onboarded: true,
    vowText: flags.novow ? '' : 'I want to be present for my family.',
    settings: {
      delaySeconds: null,
      tradition: flags.catholic ? 'catholic' : 'general',
      protectionEnabled: true,
      theme: flags.dawn ? 'dawn' : flags.ember ? 'ember' : 'night',
    },
    pin: flags.pin ? { hash: 'x', salt: 'y' } : null,
    pendingDisable: null,
    customBlocked: ['example-trigger.com', 'late-night-scroll.net'],
    blocklist: null,
    bypasses: {},
    streak: flags.fresh
      ? null
      : { startedAt: Date.now() - 12.5 * 86400000, keptCount: 31, slipCount: 2, bestDays: 21 },
    journal: [
      { at: Date.now() - 86400000 * 3, text: 'Went for a walk instead. It worked.', kind: 'kept' },
      { at: Date.now() - 86400000 * 2, text: 'Hard evening. Starting again.', kind: 'slip' },
      { at: Date.now() - 86400000, text: 'Prayed one Hail Mary. Enough.', kind: 'kept' },
    ],
    license: flags.plus
      ? { key: 'demo', status: 'valid', validatedAt: Date.now() }
      : null,
  };

  // force the light tokens when the host OS sits in dark mode
  if (flags.light) {
    var style = document.createElement('style');
    style.textContent =
      ':root{--surface:#fbf8f1 !important;--surface-soft:#f6f0e3 !important;' +
      '--surface-field:#ffffff !important;--text:#251f3a !important;' +
      '--text-soft:#463d60 !important;--text-faint:#655b82 !important;' +
      '--line:#ddd0b2 !important;--line-soft:#ece3cd !important;' +
      '--accent:#a8861f !important;--accent-strong:#806613 !important;' +
      '--accent-soft:#c9a227 !important;--ok:#54663f !important;' +
      '--danger:#8e4a3e !important;--btn-bg:#2b2750 !important;' +
      '--btn-bg-hover:#3a3568 !important;--btn-text:#fbf8f1 !important;' +
      '--glow:rgba(201,162,39,0.1) !important;--grain-opacity:0.05 !important;' +
      '--focus-ring-color:#a8861f !important;}';
    document.head.appendChild(style);
  }

  window.chrome = {
    storage: {
      local: {
        get: function (keys) {
          var out = {};
          var list = keys === null || keys === undefined ? Object.keys(fixture)
            : typeof keys === 'string' ? [keys] : keys;
          list.forEach(function (k) {
            if (k in fixture) out[k] = fixture[k];
          });
          return Promise.resolve(out);
        },
        set: function () {
          return Promise.resolve();
        },
      },
      onChanged: { addListener: function () {} },
    },
    runtime: {
      id: 'preview',
      getURL: function (p) {
        return '/' + p;
      },
      sendMessage: function (msg) {
        if (msg && msg.type === 'getStatus') {
          return Promise.resolve({
            active: !flags.paused,
            pendingDisable: flags.pending
              ? { requestedAt: Date.now(), effectiveAt: Date.now() + 17 * 60000 }
              : null,
            listCount: 15584,
            listUpdatedAt: Date.now() - 86400000 * 2,
            listSource: 'remote',
            customBlocked: fixture.customBlocked,
          });
        }
        if (msg && msg.type === 'recordChoice') {
          return Promise.resolve({ streak: fixture.streak });
        }
        return Promise.resolve({ ok: true, domain: 'example.com' });
      },
      openOptionsPage: function () {},
      onMessage: { addListener: function () {} },
    },
    tabs: {
      getCurrent: function () {
        return Promise.resolve(undefined);
      },
      remove: function () {
        return Promise.resolve();
      },
      query: function () {
        return Promise.resolve([{ url: 'https://example.com/page' }]);
      },
      create: function () {
        return Promise.resolve();
      },
      update: function () {
        return Promise.resolve();
      },
    },
    extension: {
      isAllowedIncognitoAccess: function () {
        return Promise.resolve(!flags.noincognito);
      },
    },
  };
})();
