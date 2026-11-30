"use strict";
/**
 * BACKGROUND: Capabilities add-on registry view (CAPS-01 WP2). Renders the
 * two optional packs (governance kit + five-step check template) as expandable
 * pack rows with child toggles, warning chips, a detail contract card and the
 * five-step progress strip. Consumes ONLY GET /api/state capabilities and
 * PUT /api/capabilities/:id (house rule: the UI never reads raw files).
 * CONDITIONS: classic scripts (namespace CP, no ESM); display strings pass
 * through CP.stripCJK, native strings live in data-native attributes and are
 * copied via CP.copyText; warning chips never hide a toggle or drop a row;
 * an empty registry renders a hint (R11 absence-safety); labels carry no
 * dynamic counts (the progress strip is a data view, not a button).
 * VERSION: 1.0.0 - CAPS-01 WP2 initial registry view.
 */
var CP;
(function (CP) {
    let capFilter = 'all';
    let capQuery = '';
    let capSelected = null;
    const capOpen = {};
    function byId(id) {
        const el = document.getElementById(id);
        if (!el)
            throw new Error('missing ' + id);
        return el;
    }
    /** Normalize state.capabilities (array | {degraded,rows} | absent -> []). */
    function allCaps() {
        const s = CP.store.state;
        if (!s)
            return [];
        const c = s.capabilities;
        if (Array.isArray(c))
            return c;
        if (c && typeof c === 'object' && Array.isArray(c.rows))
            return c.rows;
        return [];
    }
    function childrenOf(rows, packId) {
        return rows.filter((r) => r.parent_id === packId);
    }
    /** Search + filter chip predicate for one row. */
    function matches(r) {
        const q = capQuery.trim().toLowerCase();
        if (q) {
            const hay = `${r.id} ${r.name} ${r.what} ${r.why} ${r.usage} ${r.strength} ${r.kind}`.toLowerCase();
            if (hay.indexOf(q) < 0)
                return false;
        }
        if (capFilter === 'all')
            return true;
        if (capFilter === 'packs')
            return !r.parent_id;
        if (capFilter === 'enabled')
            return Number(r.enabled) === 1;
        if (capFilter === 'probing')
            return r.state === 'probing';
        if (capFilter === 'conflict')
            return Array.isArray(r.conflict_flags) && r.conflict_flags.length > 0;
        if (capFilter === 'unaudited')
            return Number(r.unaudited) === 1;
        return true;
    }
    /** Three warning chips. R10/R11: chips annotate, never block a toggle. */
    function warnChips(r) {
        const out = [];
        if (Number(r.enabled) === 1 && String(r.verdict || '') === '') {
            out.push({ cls: 'cap-chip cap-chip-no-verdict', text: 'no-verdict' });
        }
        const flags = Array.isArray(r.conflict_flags) ? r.conflict_flags : [];
        if (flags.length) {
            const winners = [];
            flags.forEach((f) => {
                const w = String(f.winner || '');
                if (w && winners.indexOf(w) < 0)
                    winners.push(w);
            });
            out.push({
                cls: 'cap-chip cap-chip-conflict',
                text: winners.length ? 'conflict: ' + winners.join(',') : 'conflict',
            });
        }
        if (Number(r.unaudited) === 1) {
            out.push({ cls: 'cap-chip cap-chip-unaudited', text: 'unaudited' });
        }
        return out;
    }
    function stateChip(r) {
        return `<span class="cap-chip cap-state cap-state-${CP.esc(r.state || 'registered')}">${CP.esc(r.state || 'registered')}</span>`;
    }
    function dispChip(r) {
        return `<span class="cap-chip cap-disp">${CP.esc(r.disp || 'bench')}</span>`;
    }
    function kindChip(r) {
        return `<span class="cap-chip cap-kind">${CP.esc(r.kind || '')}</span>`;
    }
    /** Gloss line: stripCJK display + data-native + [native] marker when the
     *  raw form carries characters the display dropped. */
    function nameHTML(r) {
        const gloss = CP.stripCJK(r.name);
        const native = r.name_native || r.name;
        const showNative = CP.stripCJK(native) !== native;
        return `<span class="cap-name" data-native="${CP.esc(native)}">${CP.esc(gloss)}`
            + (showNative ? `<button type="button" class="cap-native" title="Copy native name">[native]</button>` : '')
            + `</span>`;
    }
    function warnHTML(r) {
        const chips = warnChips(r);
        if (!chips.length)
            return '<span class="cap-warn"></span>';
        return `<span class="cap-warn">${chips.map((c) => `<span class="${c.cls}">${CP.esc(c.text)}</span>`).join('')}</span>`;
    }
    function enabledHTML(r) {
        return `<input type="checkbox" class="cap-enabled" aria-label="Enabled"`
            + (Number(r.enabled) === 1 ? ' checked' : '') + `>`;
    }
    function statusHTML(r) {
        const cur = String(r.status || 'pending');
        const opt = (v) => `<option value="${v}"${cur === v ? ' selected' : ''}>${v}</option>`;
        return `<select class="cap-status" aria-label="Status">${opt('pending')}${opt('doing')}${opt('done')}</select>`;
    }
    /* ---- row create / update ---------------------------------------------- */
    function packCreate(p) {
        const el = document.createElement('div');
        el.className = 'cap-pack';
        el.innerHTML = `
      <div class="cap-pack-head">
        <button type="button" class="cap-caret" aria-label="Expand" aria-expanded="false">&#9656;</button>
        ${nameHTML(p)}
        ${kindChip(p)}
        ${stateChip(p)}
        ${dispChip(p)}
        ${enabledHTML(p)}
        ${warnHTML(p)}
        <button type="button" class="btn mini cap-details">details</button>
      </div>
      <div class="cap-children hidden"></div>`;
        const rows = allCaps();
        const kids = childrenOf(rows, p.id);
        if (kids.some((k) => k.kind === 'check-item')) {
            const prog = document.createElement('div');
            prog.className = 'cap-progress-wrap';
            prog.innerHTML = `<div class="cap-progress-label"></div>
        <div class="cap-progress"><div class="cap-progress-fill"></div></div>`;
            el.querySelector('.cap-children').appendChild(prog);
        }
        const packCb = el.querySelector('.cap-enabled');
        if (packCb) {
            packCb.addEventListener('change', () => {
                void putCap(p.id, { enabled: packCb.checked ? 1 : 0 }, `${p.id} ${packCb.checked ? 'enabled' : 'disabled'}`);
            });
        }
        return el;
    }
    function packUpdate(el, p) {
        const rows = allCaps();
        const kids = childrenOf(rows, p.id).filter(matches);
        const childBox = el.querySelector('.cap-children');
        /* Progress counts use ALL check-item children (true template state),
           independent of the active filter. Non-keyed strip survives reconcile. */
        const prog = el.querySelector('.cap-progress-wrap');
        if (prog) {
            const allKids = childrenOf(rows, p.id);
            const done = allKids.filter((k) => String(k.status || '') === 'done').length;
            const total = allKids.length;
            const label = prog.querySelector('.cap-progress-label');
            label.textContent = `planning check template ${done}/${total} done`;
            const fill = prog.querySelector('.cap-progress-fill');
            fill.style.width = (total > 0 ? Math.round((done / total) * 100) : 0) + '%';
        }
        CP.reconcile(childBox, kids, (r) => r.id, itemCreate, itemUpdate);
        const open = !!capOpen[p.id];
        el.classList.toggle('is-open', open);
        childBox.classList.toggle('hidden', !open);
        const caret = el.querySelector('.cap-caret');
        caret.innerHTML = open ? '&#9662;' : '&#9656;';
        caret.setAttribute('aria-expanded', open ? 'true' : 'false');
        el.querySelector('.cap-name').textContent = CP.stripCJK(p.name);
        const nameEl = el.querySelector('.cap-name');
        nameEl.dataset.native = p.name_native || p.name;
        const nativeBtn = nameEl.querySelector('.cap-native');
        const wantNative = CP.stripCJK(p.name_native || p.name) !== (p.name_native || p.name);
        if (wantNative && !nativeBtn) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'cap-native';
            b.title = 'Copy native name';
            b.textContent = '[native]';
            nameEl.appendChild(b);
        }
        else if (!wantNative && nativeBtn) {
            nativeBtn.remove();
        }
        el.querySelector('.cap-kind').textContent = p.kind || '';
        const stateEl = el.querySelector('.cap-state');
        stateEl.textContent = p.state || 'registered';
        stateEl.className = `cap-chip cap-state cap-state-${p.state || 'registered'}`;
        el.querySelector('.cap-disp').textContent = p.disp || 'bench';
        const cb = el.querySelector('.cap-enabled');
        if (document.activeElement !== cb)
            cb.checked = Number(p.enabled) === 1;
        const warn = el.querySelector('.cap-warn');
        warn.innerHTML = warnChips(p).map((c) => `<span class="${c.cls}">${CP.esc(c.text)}</span>`).join('');
    }
    function itemCreate(r) {
        const el = document.createElement('div');
        el.className = 'cap-item';
        const isCheck = r.kind === 'check-item';
        el.innerHTML = `
      <div class="cap-item-head">
        ${nameHTML(r)}
        ${kindChip(r)}
        ${isCheck ? statusHTML(r) + `<input type="text" class="cap-note" placeholder="note" aria-label="Note">` : enabledHTML(r)}
        ${stateChip(r)}
        ${dispChip(r)}
        ${warnHTML(r)}
        <button type="button" class="btn mini cap-details">details</button>
      </div>
      <div class="cap-usage"></div>`;
        /* Direct listeners on the controls (ledger issueCreate pattern): reconcile
           reuses keyed elements, so these survive every patch; a delegated change
           on #capList is kept as a fallback for controls created before this bind. */
        const cb = el.querySelector('.cap-enabled');
        if (cb) {
            cb.addEventListener('change', () => {
                void putCap(r.id, { enabled: cb.checked ? 1 : 0 }, `${r.id} ${cb.checked ? 'enabled' : 'disabled'}`);
            });
        }
        const sel = el.querySelector('.cap-status');
        if (sel) {
            sel.addEventListener('change', () => {
                void putCap(r.id, { status: sel.value }, `${r.id} status ${sel.value}`);
            });
        }
        const note = el.querySelector('.cap-note');
        if (note) {
            note.addEventListener('change', () => {
                void putCap(r.id, { notes: note.value }, `${r.id} notes saved`);
            });
        }
        return el;
    }
    function itemUpdate(el, r) {
        const isCheck = r.kind === 'check-item';
        const nameEl = el.querySelector('.cap-name');
        nameEl.textContent = CP.stripCJK(r.name);
        nameEl.dataset.native = r.name_native || r.name;
        const nativeBtn = nameEl.querySelector('.cap-native');
        const rawNative = r.name_native || r.name;
        const wantNative = CP.stripCJK(rawNative) !== rawNative;
        if (wantNative && !nativeBtn) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'cap-native';
            b.title = 'Copy native name';
            b.textContent = '[native]';
            nameEl.appendChild(b);
        }
        else if (!wantNative && nativeBtn) {
            nativeBtn.remove();
        }
        el.querySelector('.cap-kind').textContent = r.kind || '';
        const stateEl = el.querySelector('.cap-state');
        stateEl.textContent = r.state || 'registered';
        stateEl.className = `cap-chip cap-state cap-state-${r.state || 'registered'}`;
        el.querySelector('.cap-disp').textContent = r.disp || 'bench';
        const warn = el.querySelector('.cap-warn');
        warn.innerHTML = warnChips(r).map((c) => `<span class="${c.cls}">${CP.esc(c.text)}</span>`).join('');
        el.querySelector('.cap-usage').textContent = r.usage || '';
        if (isCheck) {
            const sel = el.querySelector('.cap-status');
            if (document.activeElement !== sel)
                sel.value = String(r.status || 'pending');
            const note = el.querySelector('.cap-note');
            if (document.activeElement !== note)
                note.value = r.notes || '';
        }
        else {
            const cb = el.querySelector('.cap-enabled');
            if (cb && document.activeElement !== cb)
                cb.checked = Number(r.enabled) === 1;
        }
    }
    /* ---- detail card ------------------------------------------------------ */
    function capById(id) {
        if (!id)
            return undefined;
        return allCaps().filter((r) => r.id === id)[0];
    }
    function renderDetail() {
        const box = byId('capDetail');
        const empty = box.querySelector('.cap-detail-empty');
        const body = box.querySelector('.cap-detail-body');
        const r = capById(capSelected);
        if (!r) {
            empty.classList.remove('hidden');
            body.classList.add('hidden');
            return;
        }
        empty.classList.add('hidden');
        body.classList.remove('hidden');
        body.querySelector('.cap-detail-name').textContent = CP.stripCJK(r.name);
        const chips = body.querySelector('.cap-detail-chips');
        chips.innerHTML = kindChip(r) + stateChip(r) + dispChip(r)
            + `<span class="cap-chip">${CP.esc(r.strength || '')}</span>`
            + (Number(r.enabled) === 1 ? '<span class="cap-chip cap-on">enabled</span>' : '')
            + warnChips(r).map((c) => `<span class="${c.cls}">${CP.esc(c.text)}</span>`).join('');
        body.querySelector('.cap-what').textContent = r.what || '(none)';
        body.querySelector('.cap-why').textContent = r.why || '(none)';
        const src = body.querySelector('.cap-src');
        src.textContent = CP.stripCJK(r.source_path || '');
        src.dataset.native = r.source_path || '';
        const mark = body.querySelector('.cap-native-mark');
        mark.classList.toggle('hidden', CP.stripCJK(r.source_path || '') === (r.source_path || ''));
        const copyBtn = byId('capCopySrc');
        copyBtn.dataset.native = r.source_path || '';
        body.querySelector('.cap-prov').textContent = r.provenance || '(none)';
        body.querySelector('.cap-prereq').textContent = r.prereq || '(none)';
        body.querySelector('.cap-usage-block').textContent = r.usage || '(none)';
        const notes = body.querySelector('.cap-notes');
        if (document.activeElement !== notes)
            notes.value = r.notes || '';
        const ev = Array.isArray(r.evidence) ? r.evidence : [];
        const verdict = body.querySelector('.cap-verdict');
        verdict.innerHTML = `
      <div class="cap-vline"><span>probe_count</span><b>${Number(r.probe_count) || 0}</b></div>
      <div class="cap-vline"><span>last_run</span><b>${CP.esc(r.last_run || '-')}</b></div>
      <div class="cap-vline"><span>ok</span><b>${Number(r.ok) === 1 ? '1' : '0'}</b></div>
      <div class="cap-vline"><span>summary</span><b>${CP.esc(r.summary || '-')}</b></div>
      <div class="cap-vline"><span>verdict</span><b>${CP.esc(r.verdict || '-')}</b></div>
      <div class="cap-vline"><span>meter_delta</span><b>${CP.esc(r.meter_delta || '-')}</b></div>
      <div class="cap-vline"><span>tasklog_ref</span><b>${CP.esc(r.tasklog_ref || '-')}</b></div>
      <div class="cap-vline"><span>evidence</span><b>${CP.esc(ev.length ? ev.join(', ') : '-')}</b></div>`;
        const cbox = body.querySelector('.cap-conflicts');
        const list = Array.isArray(r.conflicts) ? r.conflicts : [];
        if (!list.length) {
            cbox.innerHTML = '<p class="hint">(no recorded conflicts)</p>';
        }
        else {
            cbox.innerHTML = list.map((c) => `
        <div class="cap-conflict">
          <div class="cap-cline"><span>with</span><b>${CP.esc(c.with)}</b></div>
          <div class="cap-cline"><span>kind</span><b>${CP.esc(c.kind)}</b></div>
          <div class="cap-cline"><span>resolution</span><b>${CP.esc(c.resolution)}</b></div>
          <div class="cap-cline"><span>winner</span><b>${CP.esc(c.winner || '-')}</b></div>
          <div class="cap-cnote">${CP.esc(c.note || '')}</div>
          <div class="cap-cline"><span>audit_ref</span><b>${CP.esc(r.audit_ref || '-')}</b></div>
        </div>`).join('');
        }
    }
    /* ---- patch / init ----------------------------------------------------- */
    function patchCaps() {
        const listEl = document.getElementById('capList');
        if (!listEl)
            return;
        const rows = allCaps();
        const packs = rows.filter((r) => !r.parent_id);
        const visible = packs.filter((p) => {
            if (matches(p))
                return true;
            if (capFilter === 'packs')
                return false;
            return childrenOf(rows, p.id).some(matches);
        });
        CP.reconcile(listEl, visible, (r) => r.id, packCreate, packUpdate);
        const empty = document.getElementById('capEmpty');
        if (empty)
            empty.classList.toggle('hidden', visible.length > 0);
        renderDetail();
    }
    CP.patchCaps = patchCaps;
    function selectCap(id) {
        capSelected = id;
        renderDetail();
    }
    async function putCap(id, patch, label) {
        await CP.store.commit('PUT', `/api/capabilities/${encodeURIComponent(id)}`, patch, label);
    }
    function initCaps() {
        const q = byId('capQuery');
        q.addEventListener('input', () => {
            capQuery = q.value;
            patchCaps();
        });
        byId('capChips').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-filter]');
            if (!b)
                return;
            capFilter = b.dataset.filter || 'all';
            byId('capChips').querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
            patchCaps();
        });
        /* Delegated row events: reconcile rebuilds children, so per-node listeners
           would die on the first patch. One listener on the list survives. */
        byId('capList').addEventListener('click', (e) => {
            const t = e.target;
            const native = t.closest('.cap-native');
            if (native) {
                const host = native.closest('[data-native]');
                const raw = host && host.dataset.native ? host.dataset.native : '';
                if (raw)
                    void CP.copyText(raw).then((path) => CP.toast(path === 'failed'
                        ? 'Copy failed. The native string is on the element data-native.'
                        : 'Native string copied (' + path + ').'));
                e.stopPropagation();
                return;
            }
            const caret = t.closest('.cap-caret');
            if (caret) {
                const pack = caret.closest('.cap-pack');
                if (pack && pack.dataset.key) {
                    capOpen[pack.dataset.key] = !capOpen[pack.dataset.key];
                    patchCaps();
                }
                return;
            }
            if (t.closest('input, select, textarea, button'))
                return;
            const row = t.closest('[data-key]');
            if (row && row.dataset.key)
                selectCap(row.dataset.key);
        });
        /* Details button (items + packs) selects the row and paints the card. */
        byId('capList').addEventListener('click', (e) => {
            const btn = e.target.closest('.cap-details');
            if (!btn)
                return;
            const row = btn.closest('[data-key]');
            if (row && row.dataset.key)
                selectCap(row.dataset.key);
        });
        byId('capCopySrc').addEventListener('click', () => {
            const btn = byId('capCopySrc');
            const raw = btn.dataset.native || '';
            if (!raw)
                return;
            void CP.copyText(raw).then((path) => CP.toast(path === 'failed'
                ? 'Copy failed. The path is on the button data-native.'
                : 'Source path copied (' + path + ').'));
        });
        const notes = document.querySelector('#capDetail .cap-notes');
        if (notes) {
            notes.addEventListener('change', () => {
                if (!capSelected)
                    return;
                void putCap(capSelected, { notes: notes.value }, `${capSelected} notes saved`);
            });
        }
        CP.store.subscribe(patchCaps);
        patchCaps();
    }
    CP.initCaps = initCaps;
})(CP || (CP = {}));
