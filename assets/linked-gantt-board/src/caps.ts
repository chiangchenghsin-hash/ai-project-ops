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
namespace CP {
  let capFilter = 'all';
  let capQuery = '';
  let capSelected: string | null = null;
  const capOpen: Record<string, boolean> = {};

  function byId<T extends HTMLElement = HTMLElement>(id: string): T {
    const el = document.getElementById(id);
    if (!el) throw new Error('missing ' + id);
    return el as T;
  }

  /** Normalize state.capabilities (array | {degraded,rows} | absent -> []). */
  function allCaps(): Capability[] {
    const s = store.state;
    if (!s) return [];
    const c = s.capabilities as Capability[] | { degraded?: boolean; rows?: Capability[] } | undefined;
    if (Array.isArray(c)) return c;
    if (c && typeof c === 'object' && Array.isArray(c.rows)) return c.rows;
    return [];
  }

  function childrenOf(rows: Capability[], packId: string): Capability[] {
    return rows.filter((r) => r.parent_id === packId);
  }

  /** Search + filter chip predicate for one row. */
  function matches(r: Capability): boolean {
    const q = capQuery.trim().toLowerCase();
    if (q) {
      const hay = `${r.id} ${r.name} ${r.what} ${r.why} ${r.usage} ${r.strength} ${r.kind}`.toLowerCase();
      if (hay.indexOf(q) < 0) return false;
    }
    if (capFilter === 'all') return true;
    if (capFilter === 'packs') return !r.parent_id;
    if (capFilter === 'enabled') return Number(r.enabled) === 1;
    if (capFilter === 'probing') return r.state === 'probing';
    if (capFilter === 'conflict') return Array.isArray(r.conflict_flags) && r.conflict_flags.length > 0;
    if (capFilter === 'unaudited') return Number(r.unaudited) === 1;
    return true;
  }

  interface WarnChip { cls: string; text: string; }

  /** Three warning chips. R10/R11: chips annotate, never block a toggle. */
  function warnChips(r: Capability): WarnChip[] {
    const out: WarnChip[] = [];
    if (Number(r.enabled) === 1 && String(r.verdict || '') === '') {
      out.push({ cls: 'cap-chip cap-chip-no-verdict', text: 'no-verdict' });
    }
    const flags = Array.isArray(r.conflict_flags) ? r.conflict_flags : [];
    if (flags.length) {
      const winners: string[] = [];
      flags.forEach((f) => {
        const w = String(f.winner || '');
        if (w && winners.indexOf(w) < 0) winners.push(w);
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

  function stateChip(r: Capability): string {
    return `<span class="cap-chip cap-state cap-state-${esc(r.state || 'registered')}">${esc(r.state || 'registered')}</span>`;
  }

  function dispChip(r: Capability): string {
    return `<span class="cap-chip cap-disp">${esc(r.disp || 'bench')}</span>`;
  }

  function kindChip(r: Capability): string {
    return `<span class="cap-chip cap-kind">${esc(r.kind || '')}</span>`;
  }

  /** Gloss line: stripCJK display + data-native + [native] marker when the
   *  raw form carries characters the display dropped. */
  function nameHTML(r: Capability): string {
    const gloss = stripCJK(r.name);
    const native = r.name_native || r.name;
    const showNative = stripCJK(native) !== native;
    return `<span class="cap-name" data-native="${esc(native)}">${esc(gloss)}`
      + (showNative ? `<button type="button" class="cap-native" title="Copy native name">[native]</button>` : '')
      + `</span>`;
  }

  function warnHTML(r: Capability): string {
    const chips = warnChips(r);
    if (!chips.length) return '<span class="cap-warn"></span>';
    return `<span class="cap-warn">${chips.map((c) => `<span class="${c.cls}">${esc(c.text)}</span>`).join('')}</span>`;
  }

  function enabledHTML(r: Capability): string {
    return `<input type="checkbox" class="cap-enabled" aria-label="Enabled"`
      + (Number(r.enabled) === 1 ? ' checked' : '') + `>`;
  }

  function statusHTML(r: Capability): string {
    const cur = String(r.status || 'pending');
    const opt = (v: string): string => `<option value="${v}"${cur === v ? ' selected' : ''}>${v}</option>`;
    return `<select class="cap-status" aria-label="Status">${opt('pending')}${opt('doing')}${opt('done')}</select>`;
  }

  /* ---- row create / update ---------------------------------------------- */

  function packCreate(p: Capability): HTMLElement {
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
      (el.querySelector('.cap-children') as HTMLElement).appendChild(prog);
    }
    const packCb = el.querySelector('.cap-enabled') as HTMLInputElement | null;
    if (packCb) {
      packCb.addEventListener('change', () => {
        void putCap(p.id, { enabled: packCb.checked ? 1 : 0 },
          `${p.id} ${packCb.checked ? 'enabled' : 'disabled'}`);
      });
    }
    return el;
  }

  function packUpdate(el: HTMLElement, p: Capability): void {
    const rows = allCaps();
    const kids = childrenOf(rows, p.id).filter(matches);
    const childBox = el.querySelector('.cap-children') as HTMLElement;
    /* Progress counts use ALL check-item children (true template state),
       independent of the active filter. Non-keyed strip survives reconcile. */
    const prog = el.querySelector('.cap-progress-wrap');
    if (prog) {
      const allKids = childrenOf(rows, p.id);
      const done = allKids.filter((k) => String(k.status || '') === 'done').length;
      const total = allKids.length;
      const label = prog.querySelector('.cap-progress-label') as HTMLElement;
      label.textContent = `planning check template ${done}/${total} done`;
      const fill = prog.querySelector('.cap-progress-fill') as HTMLElement;
      fill.style.width = (total > 0 ? Math.round((done / total) * 100) : 0) + '%';
    }
    reconcile(childBox, kids, (r) => r.id, itemCreate, itemUpdate);

    const open = !!capOpen[p.id];
    el.classList.toggle('is-open', open);
    childBox.classList.toggle('hidden', !open);
    const caret = el.querySelector('.cap-caret') as HTMLElement;
    caret.innerHTML = open ? '&#9662;' : '&#9656;';
    caret.setAttribute('aria-expanded', open ? 'true' : 'false');

    (el.querySelector('.cap-name') as HTMLElement).textContent = stripCJK(p.name);
    const nameEl = el.querySelector('.cap-name') as HTMLElement;
    nameEl.dataset.native = p.name_native || p.name;
    const nativeBtn = nameEl.querySelector('.cap-native');
    const wantNative = stripCJK(p.name_native || p.name) !== (p.name_native || p.name);
    if (wantNative && !nativeBtn) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cap-native';
      b.title = 'Copy native name';
      b.textContent = '[native]';
      nameEl.appendChild(b);
    } else if (!wantNative && nativeBtn) {
      nativeBtn.remove();
    }

    (el.querySelector('.cap-kind') as HTMLElement).textContent = p.kind || '';
    const stateEl = el.querySelector('.cap-state') as HTMLElement;
    stateEl.textContent = p.state || 'registered';
    stateEl.className = `cap-chip cap-state cap-state-${p.state || 'registered'}`;
    (el.querySelector('.cap-disp') as HTMLElement).textContent = p.disp || 'bench';
    const cb = el.querySelector('.cap-enabled') as HTMLInputElement;
    if (document.activeElement !== cb) cb.checked = Number(p.enabled) === 1;
    const warn = el.querySelector('.cap-warn') as HTMLElement;
    warn.innerHTML = warnChips(p).map((c) => `<span class="${c.cls}">${esc(c.text)}</span>`).join('');
  }

  function itemCreate(r: Capability): HTMLElement {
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
    const cb = el.querySelector('.cap-enabled') as HTMLInputElement | null;
    if (cb) {
      cb.addEventListener('change', () => {
        void putCap(r.id, { enabled: cb.checked ? 1 : 0 },
          `${r.id} ${cb.checked ? 'enabled' : 'disabled'}`);
      });
    }
    const sel = el.querySelector('.cap-status') as HTMLSelectElement | null;
    if (sel) {
      sel.addEventListener('change', () => {
        void putCap(r.id, { status: sel.value }, `${r.id} status ${sel.value}`);
      });
    }
    const note = el.querySelector('.cap-note') as HTMLInputElement | null;
    if (note) {
      note.addEventListener('change', () => {
        void putCap(r.id, { notes: note.value }, `${r.id} notes saved`);
      });
    }
    return el;
  }

  function itemUpdate(el: HTMLElement, r: Capability): void {
    const isCheck = r.kind === 'check-item';
    const nameEl = el.querySelector('.cap-name') as HTMLElement;
    nameEl.textContent = stripCJK(r.name);
    nameEl.dataset.native = r.name_native || r.name;
    const nativeBtn = nameEl.querySelector('.cap-native');
    const rawNative = r.name_native || r.name;
    const wantNative = stripCJK(rawNative) !== rawNative;
    if (wantNative && !nativeBtn) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cap-native';
      b.title = 'Copy native name';
      b.textContent = '[native]';
      nameEl.appendChild(b);
    } else if (!wantNative && nativeBtn) {
      nativeBtn.remove();
    }

    (el.querySelector('.cap-kind') as HTMLElement).textContent = r.kind || '';
    const stateEl = el.querySelector('.cap-state') as HTMLElement;
    stateEl.textContent = r.state || 'registered';
    stateEl.className = `cap-chip cap-state cap-state-${r.state || 'registered'}`;
    (el.querySelector('.cap-disp') as HTMLElement).textContent = r.disp || 'bench';
    const warn = el.querySelector('.cap-warn') as HTMLElement;
    warn.innerHTML = warnChips(r).map((c) => `<span class="${c.cls}">${esc(c.text)}</span>`).join('');
    (el.querySelector('.cap-usage') as HTMLElement).textContent = r.usage || '';

    if (isCheck) {
      const sel = el.querySelector('.cap-status') as HTMLSelectElement;
      if (document.activeElement !== sel) sel.value = String(r.status || 'pending');
      const note = el.querySelector('.cap-note') as HTMLInputElement;
      if (document.activeElement !== note) note.value = r.notes || '';
    } else {
      const cb = el.querySelector('.cap-enabled') as HTMLInputElement;
      if (cb && document.activeElement !== cb) cb.checked = Number(r.enabled) === 1;
    }
  }

  /* ---- detail card ------------------------------------------------------ */

  function capById(id: string | null): Capability | undefined {
    if (!id) return undefined;
    return allCaps().filter((r) => r.id === id)[0];
  }

  function renderDetail(): void {
    const box = byId('capDetail');
    const empty = box.querySelector('.cap-detail-empty') as HTMLElement;
    const body = box.querySelector('.cap-detail-body') as HTMLElement;
    const r = capById(capSelected);
    if (!r) {
      empty.classList.remove('hidden');
      body.classList.add('hidden');
      return;
    }
    empty.classList.add('hidden');
    body.classList.remove('hidden');

    (body.querySelector('.cap-detail-name') as HTMLElement).textContent = stripCJK(r.name);
    const chips = body.querySelector('.cap-detail-chips') as HTMLElement;
    chips.innerHTML = kindChip(r) + stateChip(r) + dispChip(r)
      + `<span class="cap-chip">${esc(r.strength || '')}</span>`
      + (Number(r.enabled) === 1 ? '<span class="cap-chip cap-on">enabled</span>' : '')
      + warnChips(r).map((c) => `<span class="${c.cls}">${esc(c.text)}</span>`).join('');

    (body.querySelector('.cap-what') as HTMLElement).textContent = r.what || '(none)';
    (body.querySelector('.cap-why') as HTMLElement).textContent = r.why || '(none)';

    const src = body.querySelector('.cap-src') as HTMLElement;
    src.textContent = stripCJK(r.source_path || '');
    src.dataset.native = r.source_path || '';
    const mark = body.querySelector('.cap-native-mark') as HTMLElement;
    mark.classList.toggle('hidden', stripCJK(r.source_path || '') === (r.source_path || ''));
    const copyBtn = byId<HTMLButtonElement>('capCopySrc');
    copyBtn.dataset.native = r.source_path || '';

    (body.querySelector('.cap-prov') as HTMLElement).textContent = r.provenance || '(none)';
    (body.querySelector('.cap-prereq') as HTMLElement).textContent = r.prereq || '(none)';
    (body.querySelector('.cap-usage-block') as HTMLElement).textContent = r.usage || '(none)';

    const notes = body.querySelector('.cap-notes') as HTMLTextAreaElement;
    if (document.activeElement !== notes) notes.value = r.notes || '';

    const ev = Array.isArray(r.evidence) ? r.evidence : [];
    const verdict = body.querySelector('.cap-verdict') as HTMLElement;
    verdict.innerHTML = `
      <div class="cap-vline"><span>probe_count</span><b>${Number(r.probe_count) || 0}</b></div>
      <div class="cap-vline"><span>last_run</span><b>${esc(r.last_run || '-')}</b></div>
      <div class="cap-vline"><span>ok</span><b>${Number(r.ok) === 1 ? '1' : '0'}</b></div>
      <div class="cap-vline"><span>summary</span><b>${esc(r.summary || '-')}</b></div>
      <div class="cap-vline"><span>verdict</span><b>${esc(r.verdict || '-')}</b></div>
      <div class="cap-vline"><span>meter_delta</span><b>${esc(r.meter_delta || '-')}</b></div>
      <div class="cap-vline"><span>tasklog_ref</span><b>${esc(r.tasklog_ref || '-')}</b></div>
      <div class="cap-vline"><span>evidence</span><b>${esc(ev.length ? ev.join(', ') : '-')}</b></div>`;

    const cbox = body.querySelector('.cap-conflicts') as HTMLElement;
    const list = Array.isArray(r.conflicts) ? r.conflicts : [];
    if (!list.length) {
      cbox.innerHTML = '<p class="hint">(no recorded conflicts)</p>';
    } else {
      cbox.innerHTML = list.map((c) => `
        <div class="cap-conflict">
          <div class="cap-cline"><span>with</span><b>${esc(c.with)}</b></div>
          <div class="cap-cline"><span>kind</span><b>${esc(c.kind)}</b></div>
          <div class="cap-cline"><span>resolution</span><b>${esc(c.resolution)}</b></div>
          <div class="cap-cline"><span>winner</span><b>${esc(c.winner || '-')}</b></div>
          <div class="cap-cnote">${esc(c.note || '')}</div>
          <div class="cap-cline"><span>audit_ref</span><b>${esc(r.audit_ref || '-')}</b></div>
        </div>`).join('');
    }
  }

  /* ---- patch / init ----------------------------------------------------- */

  export function patchCaps(): void {
    const listEl = document.getElementById('capList');
    if (!listEl) return;
    const rows = allCaps();
    const packs = rows.filter((r) => !r.parent_id);
    const visible = packs.filter((p) => {
      if (matches(p)) return true;
      if (capFilter === 'packs') return false;
      return childrenOf(rows, p.id).some(matches);
    });
    reconcile(listEl, visible, (r) => r.id, packCreate, packUpdate);
    const empty = document.getElementById('capEmpty');
    if (empty) empty.classList.toggle('hidden', visible.length > 0);
    renderDetail();
  }

  function selectCap(id: string): void {
    capSelected = id;
    renderDetail();
  }

  async function putCap(id: string, patch: Record<string, unknown>, label: string): Promise<void> {
    await store.commit('PUT', `/api/capabilities/${encodeURIComponent(id)}`, patch, label);
  }

  export function initCaps(): void {
    const q = byId<HTMLInputElement>('capQuery');
    q.addEventListener('input', () => {
      capQuery = q.value;
      patchCaps();
    });
    byId('capChips').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button[data-filter]') as HTMLElement | null;
      if (!b) return;
      capFilter = b.dataset.filter || 'all';
      byId('capChips').querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
      patchCaps();
    });

    /* Delegated row events: reconcile rebuilds children, so per-node listeners
       would die on the first patch. One listener on the list survives. */
    byId('capList').addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const native = t.closest('.cap-native') as HTMLElement | null;
      if (native) {
        const host = native.closest('[data-native]') as HTMLElement | null;
        const raw = host && host.dataset.native ? host.dataset.native : '';
        if (raw) void copyText(raw).then((path) => toast(path === 'failed'
          ? 'Copy failed. The native string is on the element data-native.'
          : 'Native string copied (' + path + ').'));
        e.stopPropagation();
        return;
      }
      const caret = t.closest('.cap-caret') as HTMLElement | null;
      if (caret) {
        const pack = caret.closest('.cap-pack') as HTMLElement | null;
        if (pack && pack.dataset.key) {
          capOpen[pack.dataset.key] = !capOpen[pack.dataset.key];
          patchCaps();
        }
        return;
      }
      if (t.closest('input, select, textarea, button')) return;
      const row = t.closest('[data-key]') as HTMLElement | null;
      if (row && row.dataset.key) selectCap(row.dataset.key);
    });

    /* Details button (items + packs) selects the row and paints the card. */
    byId('capList').addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('.cap-details') as HTMLElement | null;
      if (!btn) return;
      const row = btn.closest('[data-key]') as HTMLElement | null;
      if (row && row.dataset.key) selectCap(row.dataset.key);
    });

    byId('capCopySrc').addEventListener('click', () => {
      const btn = byId<HTMLButtonElement>('capCopySrc');
      const raw = btn.dataset.native || '';
      if (!raw) return;
      void copyText(raw).then((path) => toast(path === 'failed'
        ? 'Copy failed. The path is on the button data-native.'
        : 'Source path copied (' + path + ').'));
    });

    const notes = document.querySelector('#capDetail .cap-notes') as HTMLTextAreaElement | null;
    if (notes) {
      notes.addEventListener('change', () => {
        if (!capSelected) return;
        void putCap(capSelected, { notes: notes.value }, `${capSelected} notes saved`);
      });
    }

    store.subscribe(patchCaps);
    patchCaps();
  }
}
