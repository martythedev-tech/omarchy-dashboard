const fs = require('fs'), vm = require('vm'), assert = require('assert/strict'), path = require('path');
const ctx = {Date: Date};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'Model.js'), 'utf8').replace('.pragma library', ''), ctx);

// canUpdate / canShowDiff / badgeCount
assert.equal(ctx.canUpdate({updateState: 'behind'}), true);
assert.equal(ctx.canUpdate({updateState: 'dirty'}), false);
assert.equal(ctx.canUpdate({updateState: 'diverged'}), false);
assert.equal(ctx.canUpdate({updateState: 'no-repo'}), false);
assert.equal(ctx.canUpdate({updateState: 'in-progress'}), false);
assert.equal(ctx.canUpdate(null), false);
assert.equal(ctx.canShowDiff({updateState: 'behind'}), true);
assert.equal(ctx.canShowDiff({updateState: 'diverged'}), true);
assert.equal(ctx.canShowDiff({updateState: 'dirty'}), false);
assert.equal(ctx.canShowDiff({updateState: 'in-progress'}), false);
assert.equal(ctx.canShowDiff({updateState: 'up-to-date'}), false);
assert.equal(ctx.canShowDiff(null), false);
assert.equal(ctx.badgeCount([{updateState: 'behind'}, {updateState: 'up-to-date'}, {updateState: 'behind'}]), 2);
assert.equal(ctx.badgeCount([]), 0);
assert.equal(ctx.badgeCount(undefined), 0);

// stateLabel
assert.equal(ctx.stateLabel({updateState: 'behind', behind: 1}), '1 commit behind');
assert.equal(ctx.stateLabel({updateState: 'behind', behind: 4}), '4 commits behind');
assert.equal(ctx.stateLabel({updateState: 'dirty'}), 'Local changes -- update manually');
assert.equal(ctx.stateLabel({updateState: 'dirty', reason: '2 file(s) changed locally'}), 'Local changes (2 file(s) changed locally) -- update manually');
assert.equal(ctx.stateLabel({updateState: 'diverged'}), 'Local commits ahead -- update manually');
assert.equal(ctx.stateLabel({updateState: 'diverged', reason: '1 local commit(s) not upstream'}), 'Local commits ahead (1 local commit(s) not upstream) -- update manually');
assert.equal(ctx.stateLabel({updateState: 'in-progress', reason: 'rebase onto cc65416'}), 'Git operation in progress (rebase onto cc65416) -- resolve manually');
assert.equal(ctx.stateLabel({updateState: 'in-progress'}), 'Git operation in progress -- resolve manually');
assert.equal(ctx.stateLabel({updateState: 'no-repo'}), 'No update source');
assert.equal(ctx.stateLabel({updateState: 'no-repo', reason: 'not in the repos or the AUR'}), 'No update source (not in the repos or the AUR)');
// Package apps
var brave = {id: 'brave', source: 'package', updateState: 'behind', behind: 1, updateVia: 'system', upstreamVersion: '1:1.99-1', info: {repo: 'omarchy'}};
assert.equal(ctx.canShowDiff(brave), false);
assert.equal(ctx.inTerminal(brave), true);
assert.equal(ctx.inTerminal({updateState: 'behind'}), false);
assert.equal(ctx.updateCaption(brave), 'Update system…');
assert.equal(ctx.updateCaption({source: 'package', updateVia: 'aur'}), 'Update…');
assert.equal(ctx.updateCaption({}), 'Update');
assert.equal(ctx.pillLabel(brave), 'UPDATE');
assert.equal(ctx.infoRows(brave, 0, '').map(function(r) { return r[0] + '=' + r[1] }).join('|'),
             'Status=Update available: 1:1.99-1|From=the omarchy repo|Updates=with the system (omarchy update), in a terminal');
assert.equal(ctx.stateLabel({updateState: 'unreachable'}), 'Could not reach source');
assert.equal(ctx.stateLabel({updateState: 'unreachable', reason: 'no network\nmore detail'}), 'Could not reach source: no network');
assert.equal(ctx.stateLabel({updateState: 'up-to-date'}), 'Up to date');
assert.equal(ctx.stateLabel(null), '');

// healthFraction: the header ring's numerator/denominator
var h1 = ctx.healthFraction([{updateState: 'up-to-date'}, {updateState: 'behind'}, {updateState: 'no-repo'}]);
assert.equal(h1.done, 1);
assert.equal(h1.total, 2);
var h0 = ctx.healthFraction([]);
assert.equal(h0.done, 0);
assert.equal(h0.total, 0);
var hAllRepoless = ctx.healthFraction([{updateState: 'no-repo'}]);
assert.equal(hAllRepoless.total, 0);
// Disabled plugins do not drag the ring down — you turned them off on purpose.
var hOff = ctx.healthFraction([
    {updateState: 'up-to-date', enabled: true},
    {updateState: 'behind', enabled: false},
    {updateState: 'up-to-date', enabled: false},
    {kind: 'app', updateState: 'up-to-date'},
]);
assert.equal(hOff.done, 2);
assert.equal(hOff.total, 2);

// groupByKind: plugins vs apps, each alphabetical, independent of input order
var grouped = ctx.groupByKind([
    {kind: 'app', name: 'Howdy'},
    {kind: 'plugin', name: 'VPN'},
    {kind: 'app', name: 'Flea'},
    {kind: 'plugin', name: 'Mail Glance'},
]);
// .join, not deepEqual: arrays built inside the vm context are a different
// realm's Array, so deepStrictEqual's identity check on them fails even when
// the contents genuinely match -- comparing the joined primitive sidesteps it.
assert.equal(grouped.plugins.map(function (i) { return i.name }).join(','), 'Mail Glance,VPN');
assert.equal(grouped.apps.map(function (i) { return i.name }).join(','), 'Flea,Howdy');
assert.equal(ctx.groupByKind([]).plugins.length, 0);
assert.equal(ctx.groupByKind([]).apps.length, 0);
var split = ctx.groupByKind([
    {kind: 'plugin', name: 'VPN', enabled: true},
    {kind: 'plugin', name: 'CPU Pulse', enabled: false},
    {kind: 'plugin', name: 'Workspace Glance', enabled: false},
    {kind: 'app', name: 'Flea'},
]);
assert.equal(split.plugins.map(function (i) { return i.name }).join(','), 'VPN');
assert.equal(split.disabled.map(function (i) { return i.name }).join(','), 'CPU Pulse,Workspace Glance');
assert.equal(split.apps.map(function (i) { return i.name }).join(','), 'Flea');
assert.equal(ctx.groupByKind([]).disabled.length, 0);

// pillLabel: short status for the row chip
assert.equal(ctx.pillLabel({updateState: 'behind', behind: 6}), 'BEHIND 6');
assert.equal(ctx.pillLabel({updateState: 'behind', behind: 1}), 'BEHIND 1');
assert.equal(ctx.pillLabel({updateState: 'up-to-date'}), 'CURRENT');
assert.equal(ctx.pillLabel({updateState: 'diverged'}), 'DIVERGED');
assert.equal(ctx.pillLabel({updateState: 'dirty'}), 'DIRTY');
assert.equal(ctx.pillLabel({updateState: 'in-progress'}), 'GIT');
assert.equal(ctx.pillLabel({updateState: 'no-repo'}), 'NO SOURCE');
assert.equal(ctx.pillLabel({updateState: 'unreachable'}), 'OFFLINE');
assert.equal(ctx.pillLabel({updateState: 'up-to-date', enabled: false}), 'OFF');
assert.equal(ctx.pillLabel(null), '');

// stripeKey: left-edge color role, not a hex
assert.equal(ctx.stripeKey({updateState: 'behind'}), 'behind');
assert.equal(ctx.stripeKey({updateState: 'dirty'}), 'attention');
assert.equal(ctx.stripeKey({updateState: 'diverged'}), 'attention');
assert.equal(ctx.stripeKey({updateState: 'in-progress'}), 'attention');
assert.equal(ctx.stripeKey({updateState: 'up-to-date'}), 'ok');
assert.equal(ctx.stripeKey({updateState: 'up-to-date', enabled: false}), 'off');
assert.equal(ctx.stripeKey(null), 'ok');

// statusFresh: skip a network check when the last one is still young
assert.equal(ctx.statusFresh(1000, 1100, 300), true);
assert.equal(ctx.statusFresh(1000, 1400, 300), false);
assert.equal(ctx.statusFresh(0, 1100, 300), false);
assert.equal(ctx.statusFresh(undefined, 1100, 300), false);

// diffHtml: color + / - / @@ lines; escape HTML in the payload
var html = ctx.diffHtml('diff --git a b\n@@ -1 +1 @@\n-old <tag>\n+new & ok\n context', {
    add: '#3dd68c', del: '#e05d44', meta: '#888888', text: '#cccccc'
});
assert.equal(html.indexOf('#3dd68c') >= 0, true);
assert.equal(html.indexOf('#e05d44') >= 0, true);
assert.equal(html.indexOf('#888888') >= 0, true);
assert.equal(html.indexOf('&lt;tag&gt;') >= 0, true);
assert.equal(html.indexOf('&amp; ok') >= 0, true);
assert.equal(html.indexOf('<tag>') >= 0, false);

// relativeAge
var now = 1000000;
assert.equal(ctx.relativeAge(0, now), 'never checked');
assert.equal(ctx.relativeAge(now - 30, now), 'just now');
assert.equal(ctx.relativeAge(now - 300, now), '5 min ago');
assert.equal(ctx.relativeAge(now - 3600, now), '1 hour ago');
assert.equal(ctx.relativeAge(now - 7200, now), '2 hours ago');
assert.equal(ctx.relativeAge(now - 86400, now), '1 day ago');
assert.equal(ctx.relativeAge(now - 172800, now), '2 days ago');


// not-installed: an app whose repo is current but whose package is older
assert.equal(ctx.canUpdate({updateState: 'not-installed'}), true);
assert.equal(ctx.canShowDiff({updateState: 'not-installed'}), false);
assert.equal(ctx.badgeCount([{updateState: 'not-installed'}, {updateState: 'behind'}]), 2);
assert.equal(ctx.pillLabel({kind: 'app', updateState: 'not-installed'}), 'NOT INSTALLED');
assert.equal(ctx.stripeKey({kind: 'app', updateState: 'not-installed'}), 'behind');
assert.equal(ctx.stateLabel({updateState: 'not-installed', reason: 'repo has 0.3.1-2, installed is 0.3.0-1'}),
             'Built, not installed (repo has 0.3.1-2, installed is 0.3.0-1)');

// localTag
assert.equal(ctx.localTag({updateState: 'up-to-date', ahead: 92}), '+92 LOCAL');
assert.equal(ctx.localTag({updateState: 'behind', ahead: 1}), '+1 LOCAL');
assert.equal(ctx.localTag({updateState: 'diverged', ahead: 1}), '');
assert.equal(ctx.localTag({updateState: 'up-to-date', ahead: 0}), '');
assert.equal(ctx.localTag({updateState: 'up-to-date'}), '');
assert.equal(ctx.localTag(null), '');
// Uncommitted edits an update will carry over; the DIRTY pill already says it.
assert.equal(ctx.localTag({updateState: 'behind', ahead: 0, edits: 2}), 'EDITED');
assert.equal(ctx.localTag({updateState: 'behind', ahead: 1, edits: 1}), '+1 LOCAL · EDITED');
assert.equal(ctx.localTag({updateState: 'dirty', ahead: 0, edits: 1}), '');
// Edits git refuses only for neighbouring upstream lines; the update re-applies them.
assert.equal(ctx.localTag({updateState: 'behind', ahead: 0, edits: 1, reapply: ['ui/Bar.qml']}), 'EDITED · RE-APPLY');
assert.equal(ctx.localTag({updateState: 'up-to-date', ahead: 0, edits: 1, reapply: ['ui/Bar.qml']}), 'EDITED');
assert.equal(ctx.localTag({updateState: 'behind', ahead: 0, edits: 1, reapply: []}), 'EDITED');
// holds: out of the badge, ring and Update all; pill and stripe go quiet
assert.equal(ctx.canUpdate({updateState: 'behind', held: true}), false);
assert.equal(ctx.canHold({updateState: 'behind'}), true);
assert.equal(ctx.canHold({updateState: 'behind', held: true}), false);
assert.equal(ctx.canHold({updateState: 'up-to-date'}), false);
assert.equal(ctx.badgeCount([{updateState: 'behind', held: true}, {updateState: 'behind'}]), 1);
assert.equal(ctx.pillLabel({kind: 'plugin', enabled: true, updateState: 'behind', behind: 2, held: true}), 'HELD');
assert.equal(ctx.pillLabel({kind: 'plugin', enabled: false, held: true}), 'OFF');
assert.equal(ctx.stripeKey({kind: 'plugin', updateState: 'behind', held: true}), 'off');
var hh = ctx.healthFraction([{updateState: 'behind', held: true}, {updateState: 'up-to-date'}]);
assert.equal(hh.done, 1); assert.equal(hh.total, 1);

// commitsHtml
var ch = ctx.commitsHtml({incoming: [{hash: 'abc1234', subject: 'Fix <thing>', author: 'nix', ts: 1000}],
                          local: [{hash: 'def5678', subject: 'Local fix', author: 'me', ts: 1000}]}, {}, 1000 + 7200);
assert.ok(ch.indexOf('Upstream · 1 commit') >= 0);
assert.ok(ch.indexOf('Only here · 1 commit') >= 0);
assert.ok(ch.indexOf('Fix &lt;thing&gt;') >= 0);
assert.ok(ch.indexOf('2 hours ago') >= 0);
assert.ok(ctx.commitsHtml({incoming: [], local: []}).indexOf('no commits') >= 0);
assert.ok(ctx.commitsHtml(null).indexOf('no commits') >= 0);

// historyLine / historyMark
var now = 100000;
assert.equal(ctx.historyLine({name: 'Omastorm', action: 'update', ok: true, fromVersion: '0.1.15', toVersion: '0.1.16', ts: now - 30}, now),
             'Omastorm updated 0.1.15 → 0.1.16 · just now');
assert.equal(ctx.historyLine({id: 'flea', kind: 'app', action: 'update', ok: true, fromVersion: '1', toVersion: '1', ts: now}, now),
             'flea rebuilt, no version change · just now');
assert.equal(ctx.historyLine({name: 'Brave', kind: 'app', source: 'package', action: 'update', ok: true, fromVersion: '1:1.98-1', toVersion: '1:1.98-1', ts: now}, now),
             'Brave not changed by the update · just now');
assert.equal(ctx.historyLine({name: 'Brave', kind: 'app', source: 'package', action: 'update', ok: true, fromVersion: '1:1.98-1', toVersion: '1:1.99-1', ts: now}, now),
             'Brave updated 1:1.98-1 → 1:1.99-1 · just now');
assert.equal(ctx.historyLine({name: 'Omastorm', kind: 'plugin', action: 'update', ok: true, fromVersion: '0.1.16', toVersion: '0.1.16', ts: now}, now),
             'Omastorm updated, same version · just now');
assert.equal(ctx.historyLine({name: 'X', action: 'update', ok: false, ts: now}, now), 'X update failed · just now');
assert.equal(ctx.historyLine({name: 'X', action: 'rollback', ok: true, fromVersion: '2', toVersion: '1', ts: now}, now),
             'X rolled back 2 → 1 · just now');
assert.equal(ctx.historyMark({ok: true, action: 'update'}), '✓');
assert.equal(ctx.historyMark({ok: true, action: 'rollback'}), '↩');
assert.equal(ctx.historyMark({ok: false, action: 'update'}), '✗');

// statusRank / groupByKind order: needs-a-person, then updatable, then unreachable, then the rest
var g = ctx.groupByKind([
    {kind: 'plugin', name: 'A', updateState: 'up-to-date'},
    {kind: 'plugin', name: 'B', updateState: 'behind', behind: 1},
    {kind: 'plugin', name: 'C', updateState: 'dirty'},
    {kind: 'plugin', name: 'D', updateState: 'unreachable'},
    {kind: 'plugin', name: 'E', updateState: 'behind', held: true},
    {kind: 'plugin', name: 'F', updateState: 'diverged'},
    {kind: 'app', name: 'Alpha', updateState: 'up-to-date'},
    {kind: 'app', name: 'Zeta', updateState: 'not-installed'},
]);
assert.deepEqual(JSON.parse(JSON.stringify(g.plugins.map(function (x) { return x.name }))), ['C', 'F', 'B', 'D', 'A', 'E']);
assert.deepEqual(JSON.parse(JSON.stringify(g.apps.map(function (x) { return x.name }))), ['Zeta', 'Alpha']);

// infoRows / shortUrl
var rows = ctx.infoRows({updateState: 'up-to-date', ahead: 92, held: true, holdReason: 'rolled back from v2',
                         info: {branch: 'ews-support', upstreamTs: 1000, path: '/home/user/.config/omarchy/plugins/omamail', webUrl: 'x'}},
                        1000 + 3 * 86400, '/home/user');
assert.deepEqual(JSON.parse(JSON.stringify(rows)), [
    ['Status', 'Up to date · held (rolled back from v2) · 92 local commits'],
    ['Branch', 'ews-support'],
    ['Upstream', 'last commit 3 days ago'],
    ['Folder', '~/.config/omarchy/plugins/omamail']]);
assert.deepEqual(JSON.parse(JSON.stringify(ctx.infoRows({updateState: 'no-repo', info: {path: '/opt/x'}}, 0, '/home/user'))),
                 [['Status', 'No update source'], ['Folder', '/opt/x']]);
assert.equal(ctx.infoRows(null).length, 0);
assert.equal(ctx.shortUrl('https://aur.archlinux.org/packages/flea'), 'aur.archlinux.org/packages/flea');

// queueNotes
assert.equal(ctx.queueNotes([{id: 'a', name: 'A', ok: true, message: '2 changes\n\u2022 x'},
                             {id: 'b', name: 'B', ok: true, message: ''},
                             {id: 'c', name: 'C', ok: true, message: 'Updated c.'}]),
             'A\n2 changes\n\u2022 x\n\nC\nUpdated c.');
assert.equal(ctx.queueNotes([{id: 'a', name: 'A', ok: true, message: '  '}]), '', 'nothing to say: no box');
assert.equal(ctx.queueNotes([]), '');
// queueSummary
assert.equal(ctx.queueSummary([{id: 'a', name: 'A', ok: true}, {id: 'b', name: 'B', ok: false}, {id: 'c', name: 'C', ok: true}]),
             'Update all: 2 updated, 1 failed (B).');
assert.equal(ctx.queueSummary([{id: 'a', name: 'A', ok: true}]), 'Update all: 1 updated.');
assert.equal(ctx.queueSummary([]), '');

// version-change awareness: same-version commits stay updatable but leave the badge
assert.equal(ctx.alerts({updateState: 'behind', versionChange: false, codeChange: false}), false);
assert.equal(ctx.alerts({updateState: 'behind', versionChange: true}), true);
assert.equal(ctx.alerts({updateState: 'behind', versionChange: false, codeChange: true}), true, 'same version, code changed');
assert.equal(ctx.alerts({updateState: 'behind', versionChange: false}), true, 'not known to be docs-only');
assert.equal(ctx.alerts({kind: 'plugin', enabled: false, updateState: 'behind', codeChange: true}), false, 'off plugin shows only OFF');
assert.equal(ctx.alerts({kind: 'app', enabled: false, updateState: 'behind'}), true, 'apps have no off switch');
assert.equal(ctx.badgeCount([{kind: 'plugin', enabled: false, updateState: 'behind'}, {kind: 'plugin', enabled: true, updateState: 'behind'}]), 1);
assert.equal(ctx.behindLabel({updateState: 'behind', behind: 8, versionChange: false, codeChange: true}), 'same version, code changes');
assert.equal(ctx.stripeKey({kind: 'plugin', updateState: 'behind', versionChange: false, codeChange: true}), 'behind');
assert.equal(ctx.alerts({updateState: 'behind'}), true, 'unknown still alerts');
assert.equal(ctx.alerts({updateState: 'behind', versionChange: true, held: true}), false);
assert.equal(ctx.canUpdate({updateState: 'behind', versionChange: false, codeChange: false}), true, 'still updatable from the panel');
assert.equal(ctx.badgeCount([{updateState: 'behind', versionChange: false, codeChange: false}, {updateState: 'behind', versionChange: true}]), 1);
assert.equal(ctx.behindLabel({updateState: 'behind', behind: 1, versionChange: false, codeChange: false}), 'same version');
assert.equal(ctx.behindLabel({updateState: 'behind', behind: 3, versionChange: true, upstreamVersion: '1.2.0'}), '→ v1.2.0');
assert.equal(ctx.behindLabel({updateState: 'behind', behind: 2}), '2 commits behind');
assert.equal(ctx.behindLabel({updateState: 'up-to-date'}), '');
assert.equal(ctx.stripeKey({kind: 'plugin', updateState: 'behind', versionChange: false, codeChange: false}), 'ok');
assert.equal(ctx.stripeKey({kind: 'plugin', updateState: 'behind', versionChange: true}), 'behind');


// jobs: which actions run detached, and what a job.json means for one panel instance
assert.equal(ctx.isJobKind('update'), true);
assert.equal(ctx.isJobKind('rollback'), true);
assert.equal(ctx.isJobKind('remove'), true);
assert.equal(ctx.isJobKind('remove-app'), false);
assert.equal(ctx.isJobKind('hold'), false);
assert.equal(ctx.jobView(null, '', '', 100).busy, false);
assert.equal(ctx.jobView({}, '', '', 100).apply, false);
var running = ctx.jobView({jobId: 'j1', kind: 'update', state: 'running', ids: ['a', 'b', 'c'], current: 'b',
                           results: [{id: 'a', ok: true}], itemTs: 90}, '', '', 100);
assert.equal(running.busy, true);
assert.equal(running.id, 'b');
assert.equal(running.total, 3);
assert.equal(running.done, 1);
assert.equal(running.startSec, 90);
assert.equal(ctx.jobView({jobId: 'j1', state: 'starting', ids: ['a'], startTs: 95}, '', '', 100).id, 'a');
var done = {jobId: 'j1', kind: 'update', state: 'done', ids: ['a'], results: [{id: 'a', ok: true}], finishedTs: 50};
assert.equal(ctx.jobView(done, 'j1', '', 100).apply, true, 'one this instance saw going');
assert.equal(ctx.jobView(done, 'j1', 'j1', 100).apply, false, 'once only');
assert.equal(ctx.jobView(done, '', '', 100).apply, false, 'an old one found on load');
assert.equal(ctx.jobView(done, '', '', 60).apply, true, 'one that only just finished (rebuilt at the end)');
assert.equal(ctx.jobView(done, 'j1', '', 100).busy, false);


// removal + leftovers
assert.equal(ctx.historyLine({name: 'Pulse', action: 'remove', ok: true, ts: 100}, 100), 'Pulse removed · just now');
assert.equal(ctx.historyMark({action: 'remove', ok: true}), '−');
assert.equal(ctx.formatSize(512), '512 B');
assert.equal(ctx.formatSize(5 * 1024 * 1024 + 300000), '5.3 MB');
assert.equal(ctx.formatSize(23 * 1024 * 1024), '23 MB');
var plan = {folder: {kind: 'git', path: '/home/a/.config/omarchy/plugins/nixfred.pulse'}, units: ['cpu-pulse.service'],
            data: [{path: '/home/a/.local/state/ram-pulse', size: 5 * 1024 * 1024}], backups: []};
assert.deepEqual(JSON.parse(JSON.stringify(ctx.removePlanLines(plan, false, '/home/a'))), [
    'Delete ~/.config/omarchy/plugins/nixfred.pulse (its source stays upstream).',
    'Stop and remove cpu-pulse.service.',
    'Keep its data (Leftovers will list it) — 5.0 MB:',
    '   ~/.local/state/ram-pulse  5.0 MB']);
assert.equal(ctx.removePlanLines(plan, true, '/home/a')[2], 'Move its data to the trash — 5.0 MB:');
assert.equal(ctx.removePlanLines({folder: {kind: 'link', path: '/x'}}, false, '')[0], 'Unlink /x (the folder it points to stays).');
assert.equal(ctx.removePlanLines({folder: {kind: 'plain', path: '/x'}, backups: [{}]}, false, '')[2], '1 old backup of it stays in Leftovers.');

// gauge tone + palette
var pal = ctx.parsePalette('mode = "dark"\nred = "#f7768e"\nyellow = "#e0af68"\ngreen = "#9ece6a"\n');
assert.equal(pal.red, '#f7768e');
assert.equal(pal.mode, undefined);
assert.equal(ctx.gaugeTone([], [], 0), 'idle');
assert.equal(ctx.gaugeTone([{updateState: 'up-to-date'}], [], 0), 'calm');
assert.equal(ctx.gaugeTone([{updateState: 'behind', versionChange: true}], [], 0), 'waiting');
assert.equal(ctx.gaugeTone([{updateState: 'behind', versionChange: false, codeChange: false}], [], 0), 'calm', 'same-version stays quiet');
assert.equal(ctx.gaugeTone([{updateState: 'dirty'}], [], 0), 'attention');
assert.equal(ctx.gaugeTone([{updateState: 'dirty', held: true}], [], 0), 'calm');
assert.equal(ctx.gaugeTone([{updateState: 'up-to-date'}], [{ok: false, ts: 1000}], 2000), 'attention');
assert.equal(ctx.gaugeTone([{updateState: 'up-to-date'}], [{ok: false, ts: 0}], 200000), 'calm', 'old failure forgotten');
assert.equal(ctx.gaugeTone([{updateState: 'up-to-date'}], [{ok: false, ts: 1000}], 2000, 1500), 'calm', 'failure seen in the panel');
assert.equal(ctx.gaugeTone([{updateState: 'up-to-date'}], [{ok: false, ts: 1000}], 2000, 500), 'attention', 'failure after the last look');
assert.equal(ctx.gaugeTone([{updateState: 'dirty'}], [], 2000, 1500), 'attention', 'seen does not quiet a state');
assert.equal(ctx.toneColor('attention', pal, {urgent: 'U'}), '#f7768e');
assert.equal(ctx.toneColor('waiting', pal, {}), '#e0af68');
assert.equal(ctx.toneColor('calm', {}, {accent: 'A'}), 'A');
assert.equal(ctx.toneColor('idle', pal, {muted: 'M'}), 'M');

// Discover
var cat = [
    {id: 'a.weather', name: 'Weather', description: 'Forecast in the bar', author: 'acme', category: 'Widgets', kind: 'Bar widget', tags: ['rain'], repo: 'https://github.com/acme/weather', stars: 5, added: '2026-09-01', installable: true, verification: 'verified'},
    {id: 'b.clock', name: 'clock', description: 'A clock', author: 'bob', category: 'Widgets', kind: 'Bar widget', tags: [], repo: 'https://github.com/bob/clock', stars: 50, added: '2026-08-01', installable: true, verification: 'update-unverified'},
    {id: 'c.suite', name: 'Suite', description: 'Whole shell with weather', author: 'cy', category: 'Desktop', kind: 'Suite', tags: [], repo: 'https://github.com/cy/suite', stars: 9, added: '2026-10-01', installable: false, verification: 'unverified', note: 'Own installer.'},
];
var idx = ctx.discoverIndex(cat);
// Array.from: arrays made inside the vm context never deepEqual this realm's.
function ids(list) { return Array.from(list, function(p) { return p.id }) }
assert.deepEqual(ids(ctx.discoverList(cat, idx, '', {})), ['b.clock', 'c.suite', 'a.weather'], 'popular first');
assert.deepEqual(ids(ctx.discoverList(cat, idx, '', {sort: 'new'})), ['c.suite', 'a.weather', 'b.clock'], 'newest first');
assert.deepEqual(ids(ctx.discoverList(cat, idx, 'WEATHER', {})), ['c.suite', 'a.weather'], 'case-insensitive, description counts');
assert.deepEqual(ids(ctx.discoverList(cat, idx, 'weather', {installableOnly: true})), ['a.weather']);
assert.deepEqual(ids(ctx.discoverList(cat, idx, 'acme rain', {})), ['a.weather'], 'every word must match');
assert.deepEqual(ids(ctx.discoverList(cat, null, 'clock', {})), ['b.clock'], 'works without an index');
var keys = ctx.installedKeys([{id: 'a.weather', kind: 'plugin'}, {id: 'mine', kind: 'plugin', info: {webUrl: 'https://github.com/Bob/clock'}}, {id: 'c.suite', kind: 'app'}]);
assert.equal(ctx.discoverInstalled(cat[0], keys), true, 'by id');
assert.equal(ctx.discoverInstalled(cat[1], keys), true, 'by repo, a renamed fork');
assert.equal(ctx.discoverInstalled(cat[2], keys), false, 'apps do not count');
assert.equal(ctx.discoverPill(cat[0], true), 'INSTALLED');
assert.equal(ctx.discoverPill(cat[0], false), 'VERIFIED');
assert.equal(ctx.discoverPill(cat[1], false), 'UPDATE UNVERIFIED');
assert.equal(ctx.discoverPill(cat[2], false), 'MANUAL SETUP');
assert.equal(ctx.discoverMeta(cat[0]), '★ 5 · acme · Widgets');
var rows = ctx.discoverInfoRows(cat[2], 0);
assert.equal(rows[rows.length - 1].join('|'), 'Install|Own installer.');
assert.equal(ctx.historyLine({name: 'Weather', action: 'install', ok: true, toVersion: '1.0.0', ts: 100}, 110), 'Weather installed 1.0.0 · just now');
assert.equal(ctx.historyMark({action: 'install', ok: true}), '+');
assert.equal(ctx.isJobKind('install'), true);

// Row tiles and the Installed header line.
assert.equal(ctx.tileLetter('Omarchy Doctor'), 'D', 'a leading Omarchy is skipped');
assert.equal(ctx.tileLetter('Omarchy'), 'O', 'unless it is the whole name');
assert.equal(ctx.tileLetter('radio atlas'), 'R');
assert.equal(ctx.tileLetter(''), '?');
assert.equal(ctx.tileIndex('Pulse', 7), ctx.tileIndex('Pulse', 7), 'stable');
assert.ok(ctx.tileIndex('Pulse', 7) >= 0 && ctx.tileIndex('Pulse', 7) < 7);
assert.equal(ctx.installedSummary([{kind: 'plugin', updateState: 'up-to-date'}, {kind: 'plugin', enabled: false}, {kind: 'app', updateState: 'up-to-date'}]),
             'All current · 2 plugins · 1 app');
assert.equal(ctx.installedSummary([{kind: 'plugin', updateState: 'behind', versionChange: true}]), '1 update waiting · 1 plugin');

// Marketplace verification.
var mk = function(over, market) { return Object.assign({kind: 'plugin', updateState: 'up-to-date', edits: 0}, over, {market: market}); };
assert.equal(ctx.marketPill(mk({}, null)), '', 'unlisted: no badge');
assert.equal(ctx.marketPill(mk({}, undefined)), '', 'catalog unknown: no badge');
assert.equal(ctx.marketPill(mk({}, {installed: 'verified', incoming: ''})), 'VERIFIED');
assert.equal(ctx.marketPill(mk({}, {installed: 'unverified', incoming: ''})), 'UNVERIFIED');
assert.equal(ctx.marketPill(mk({updateState: 'behind'}, {installed: 'unverified', incoming: 'verified'})), 'UPDATE VERIFIED', 'behind: about the update');
assert.equal(ctx.marketPill(mk({updateState: 'behind'}, {installed: 'verified', incoming: 'unverified'})), 'UPDATE UNVERIFIED');
assert.equal(ctx.marketLine(mk({}, undefined)), '', 'nothing said when the catalog could not be read');
assert.equal(ctx.marketLine(mk({}, null)), 'Not listed in the marketplace');
assert.equal(ctx.marketLine(mk({kind: 'app'}, null)), '', 'apps are not in the marketplace');
assert.equal(ctx.marketLine(mk({edits: 2}, {installed: 'verified', checked: 'abc1234'})),
             'Verified: this is the commit its security check passed (abc1234), but your uncommitted edits are not covered');
assert.equal(ctx.marketLine(mk({}, {installed: 'unverified', checked: 'abc1234', sinceChecked: 14})),
             'Unverified: 14 commits past the one its security check passed (abc1234)');
assert.equal(ctx.marketLine(mk({}, {installed: 'unverified', checked: '', sinceChecked: -1})),
             'Unverified: its security check has not passed any commit');
assert.equal(ctx.marketLine(mk({updateState: 'behind'}, {installed: 'unverified', checked: 'abc1234', sinceChecked: -1, incoming: 'verified'})),
             'Unverified: not the commit its security check passed (abc1234). The update is the verified commit.');

// Update all's scope.
assert.equal(ctx.inUpdateAll(mk({updateState: 'behind'}, {incoming: 'unverified'}), 'all'), true);
assert.equal(ctx.inUpdateAll(mk({updateState: 'behind'}, {incoming: 'verified'}), 'verified'), true);
assert.equal(ctx.inUpdateAll(mk({updateState: 'behind'}, {incoming: 'unverified'}), 'verified'), false);
assert.equal(ctx.inUpdateAll(mk({updateState: 'behind'}, null), 'verified'), false, 'unlisted stays out');
assert.equal(ctx.inUpdateAll(mk({updateState: 'behind'}, undefined), 'verified'), false, 'unknown stays out');
assert.equal(ctx.inUpdateAll(mk({kind: 'app', updateState: 'behind'}, undefined), 'verified'), true, 'apps always go');
assert.equal(ctx.inUpdateAll(mk({updateState: 'behind', held: true}, {incoming: 'verified'}), 'verified'), false, 'held stays out');
assert.equal(ctx.inUpdateAll(mk({}, {incoming: 'verified'}), 'all'), false, 'nothing to update');

// Keyboard shortcuts.
var META = 0x10000000, CTRL = 0x04000000, ALT = 0x08000000, SHIFT = 0x02000000;
assert.equal(ctx.comboFromKey(0x50, META | ALT).combo, 'SUPER + ALT + P');
assert.equal(ctx.comboFromKey(0x31, CTRL | SHIFT).combo, 'CTRL + SHIFT + 1');
assert.equal(ctx.comboFromKey(0x01000034, ALT).combo, 'ALT + F5');
assert.equal(ctx.comboFromKey(0x01000023, META | ALT).held, 'SUPER + ALT', 'a modifier alone is not a combination yet');
assert.ok(ctx.comboFromKey(0x50, SHIFT).error, 'shift alone is typing');
assert.ok(ctx.comboFromKey(0x2c, META).error, 'comma is not offered');
assert.equal(ctx.canShortcut({kind: 'plugin', kinds: ['service', 'overlay']}), true);
assert.equal(ctx.canShortcut({kind: 'plugin', kinds: ['service']}), false, 'nothing to open');
assert.equal(ctx.canShortcut({kind: 'plugin', enabled: false, kinds: ['bar-widget']}), false, 'not while off');
assert.equal(ctx.canShortcut({kind: 'app'}), false);

// Bar layout.
var bar = {left: [{id: 'a'}, {id: 'b'}], centerBegin: [], center: [], centerEnd: [{id: 'x'}], right: [{id: 'c'}], tray: [{id: 't'}]};
var secs = ctx.barSections(bar);
assert.deepEqual(Array.from(secs), ['left', 'center', 'centerEnd', 'right'], 'empty outer centers and the tray drawer left out');
assert.equal(ctx.barSectionLabel('centerEnd'), 'CENTER END');
function place(p) { return p ? [p.fromSection, p.fromIndex, p.section, p.index].join(' ') : null; }
assert.equal(place(ctx.barMove(bar, secs, 'left', 1, 'up')), 'left 1 left 0');
assert.equal(place(ctx.barMove(bar, secs, 'left', 0, 'down')), 'left 0 left 1');
assert.equal(ctx.barMove(bar, secs, 'left', 0, 'up'), null, 'already first');
assert.equal(ctx.barMove(bar, secs, 'left', 1, 'down'), null, 'already last');
assert.equal(ctx.barMove(bar, secs, 'left', 0, 'left'), null, 'no section further left');
assert.equal(place(ctx.barMove(bar, secs, 'left', 1, 'right')), 'left 1 center 0', 'enters the next section at its start');
assert.equal(place(ctx.barMove(bar, secs, 'right', 0, 'left')), 'right 0 centerEnd 1', 'enters the previous one at its end');
assert.equal(ctx.barMove(bar, secs, 'right', 0, 'right'), null);
assert.equal(ctx.barMove(bar, secs, 'left', 5, 'up'), null, 'no such entry');

console.log('Model.js: canUpdate/badgeCount, stateLabel wording, groupByKind sort/split, relativeAge buckets, not-installed, localTag, holds, commits, history, status sort, row info and Update all summary, version-change badge, jobs, removal plan, gauge tone, discover, tiles, marketplace verification, Update all scope, shortcuts, bar layout all pass.');
