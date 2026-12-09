/* No framework, external runtime, tracking, or remote fetch is required. */
(() => {
  'use strict';
  document.documentElement.classList.add('js');
  const zh = document.body.dataset.lang === 'zh';
  const say = (cn, en) => zh ? cn : en;
  const menu = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#primary-nav');
  const header = document.querySelector('.site-header');
  if (header) {
    const syncHeaderHeight = () => document.documentElement.style.setProperty('--header-height', `${header.getBoundingClientRect().height}px`);
    syncHeaderHeight();
    if ('ResizeObserver' in window) new ResizeObserver(syncHeaderHeight).observe(header);
    else window.addEventListener('resize', syncHeaderHeight);
  }
  if (menu && nav) {
    menu.addEventListener('click', () => {
      const open = menu.getAttribute('aria-expanded') !== 'true';
      menu.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
    });
    nav.addEventListener('click', event => {
      if (event.target.closest('a')) {
        nav.classList.remove('is-open');
        menu.setAttribute('aria-expanded', 'false');
      }
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
        nav.classList.remove('is-open');
        menu.setAttribute('aria-expanded', 'false');
        menu.focus();
      }
    });
    window.matchMedia('(max-width: 68rem)').addEventListener('change', () => {
      nav.classList.remove('is-open');
      menu.setAttribute('aria-expanded', 'false');
    });
  }
  const publications = window.PUBLICATIONS;
  if (!Array.isArray(publications)) return;
  const byId = new Map(publications.map(p => [p.id, p]));
  const highlights = new Map((window.PUBLICATION_HIGHLIGHTS || []).map(p => [p.id, p]));
  const escape = text => String(text ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  const external = (url, label) => `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  const authorName = author => (typeof author === 'string' ? author : author.name || '').replace(/\s+0001$/, '');
  const isFuture = p => p.futureIssue || Number(p.year) > 2026;
  function bibtex(p) {
    const clean = v => String(v ?? '').replace(/[&%_#]/g, c => `\\${c}`);
    const kind = ({'proceedings-article':'inproceedings', 'book-chapter':'incollection'})[p.type] || 'article';
    const fields = {
      title: p.title, author: (p.authors || []).map(authorName).join(' and '),
      journal: p.venue, year: p.year, volume: p.volume, number: p.issue,
      pages: p.pages, doi: p.doi, url: p.url
    };
    if (kind !== 'article') { fields.booktitle = fields.journal; delete fields.journal; }
    const notes = [];
    if (isFuture(p)) notes.push('Future issue year; not included in the through-2026 bibliography');
    if (notes.length) fields.note = notes.join('; ');
    return `@${kind}{${p.id.replace(/[^\w-]/g, '_')},\n${Object.entries(fields).filter(([, v]) => v).map(([k, v]) => `  ${k} = {${clean(v)}}`).join(',\n')}\n}`;
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-bib]');
    if (!button) return;
    const p = byId.get(button.dataset.bib);
    if (!p) return;
    const holder = button.closest('.publication').lastElementChild;
    let pre = holder.querySelector('.pub-bib');
    const open = button.getAttribute('aria-expanded') !== 'true';
    if (!pre) {
      pre = document.createElement('pre');
      pre.className = 'pub-bib';
      pre.id = `bib-${p.id}`;
      pre.tabIndex = 0;
      pre.textContent = bibtex(p);
      holder.append(pre);
      button.setAttribute('aria-controls', pre.id);
    }
    pre.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  });
  if (document.body.dataset.page !== 'publications') return;
  const search = document.querySelector('#pub-search');
  const year = document.querySelector('#pub-year');
  const status = document.querySelector('#pub-status');
  const sort = document.querySelector('#pub-sort');
  const list = document.querySelector('#archive-list');
  const count = document.querySelector('#result-count');
  const pagination = document.querySelector('#pagination');
  const prev = document.querySelector('#page-prev');
  const next = document.querySelector('#page-next');
  const pageLabel = document.querySelector('#page-label');
  const download = document.querySelector('#download-bib');
  const pageSize = 20;
  let currentPage = 1;
  let results = [];
  const searchable = new Map(publications.map(p => [p.id, [p.title, ...(p.authors || []).map(authorName), p.venue, p.doi, highlights.has(p.id) ? '高引用 高被引 highly cited Crossref' : ''].join(' ').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()]));
  document.querySelector('#filters').hidden = false;
  download.hidden = false;
  document.querySelector('#static-download').hidden = true;
  const params = new URLSearchParams(location.search);
  search.value = params.get('q') || '';
  if ([...year.options].some(o => o.value === params.get('year'))) year.value = params.get('year');
  if (status && [...status.options].some(o => o.value === params.get('status'))) status.value = params.get('status');
  if ([...sort.options].some(o => o.value === params.get('sort'))) sort.value = params.get('sort');
  currentPage = Math.max(1, Number.parseInt(params.get('page'), 10) || 1);
  function renderPublication(p) {
    const names = (p.authors || []).map(authorName).map(name => /^(Jianming Zhan|Zhan,? Jianming|Jian-Ming Zhan)$/i.test(name) ? `<strong>${escape(name)}</strong>` : escape(name)).join(', ');
    const record = p.url || 'https://orcid.org/0000-0003-2510-9515';
    const source = p.doi ? `https://doi.org/${p.doi}` : record;
    const details = [p.volume, p.issue, p.pages].filter(Boolean).map(escape).join(' · ');
    const highlighted = highlights.get(p.id);
    const citation = highlighted ? `<a class="citation-badge" href="${escape(highlighted.metricUrl)}" target="_blank" rel="noopener noreferrer" title="${escape(say('Crossref 引用数据更新于 ', 'Crossref citation data updated on ') + highlighted.checkedAt)}">${say('高引用', 'Highly cited')} · Crossref ${escape(highlighted.citationCount)}</a>` : '';
    const tags = (isFuture(p) ? `<span class="pub-tag">${say('未来卷期', 'Future issue')}</span>` : '') + citation;
    const title = String(p.title).replaceAll('$C$', 'C').replaceAll('$\\alpha$', 'α').replaceAll('$(\\mathcal {I},\\mathcal {T})$', '(𝓘,𝓣)');
    return `<li class="publication" data-id="${escape(p.id)}"><div class="pub-year">${escape(p.year)}</div><div><h3 class="pub-title">${external(p.url || source, escape(title))}</h3><p class="pub-authors">${names}</p><div class="pub-detail"><span class="pub-venue">${escape(p.venue || say('期刊信息见来源', 'See source for venue'))}</span><span>${details}</span>${tags}</div><div class="pub-controls">${external(source, p.doi ? 'DOI' : say('记录', 'Record'))}<button class="bib-button" type="button" data-bib="${escape(p.id)}" aria-expanded="false">BibTeX</button></div></div></li>`;
  }
  function updateUrl() {
    const query = new URLSearchParams();
    if (search.value.trim()) query.set('q', search.value.trim());
    if (year.value !== 'all') query.set('year', year.value);
    if (status && status.value !== 'regular') query.set('status', status.value);
    if (sort.value !== 'new') query.set('sort', sort.value);
    if (currentPage > 1) query.set('page', currentPage);
    try { history.replaceState(null, '', location.pathname + (query.size ? '?' + query : '') + location.hash); } catch (_) { /* file:// previews may restrict history. */ }
    // Preserve the current view when switching language.
    const languageLink = document.querySelector('.language');
    if (languageLink) languageLink.search = query.toString();
  }
  function render(reset = false) {
    if (reset) currentPage = 1;
    const terms = search.value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    results = publications.filter(p => {
      if (year.value !== 'all' && String(p.year) !== year.value) return false;
      if (status) {
        if (status.value === 'regular' && isFuture(p)) return false;
        if (status.value === 'future' && !isFuture(p)) return false;
      }
      return terms.every(term => searchable.get(p.id).includes(term));
    });
    results.sort((a, b) => sort.value === 'title' ? a.title.localeCompare(b.title) : (Number(a.year) - Number(b.year)) * (sort.value === 'old' ? 1 : -1) || a.title.localeCompare(b.title));
    const totalPages = Math.max(1, Math.ceil(results.length / pageSize));
    currentPage = Math.min(currentPage, totalPages);
    const from = (currentPage - 1) * pageSize;
    const visible = results.slice(from, from + pageSize);
    list.innerHTML = visible.map(renderPublication).join('') || `<li class="empty">${say('没有匹配的论文。可清除筛选或尝试其他关键词。', 'No matching publications. Reset the filters or try another keyword.')}</li>`;
    count.textContent = results.length ? say(`找到 ${results.length} 条 · 显示 ${from + 1}–${from + visible.length}`, `${results.length} ${results.length===1 ? 'record' : 'records'} · Showing ${from + 1}–${from + visible.length}`) : say('找到 0 条记录', '0 records found');
    pageLabel.textContent = say(`第 ${currentPage} / ${totalPages} 页`, `Page ${currentPage} of ${totalPages}`);
    prev.disabled = currentPage === 1;
    next.disabled = currentPage === totalPages;
    pagination.hidden = results.length <= pageSize;
    download.disabled = !results.length;
    updateUrl();
  }
  let timer;
  search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => render(true), 120); });
  [year, status, sort].filter(Boolean).forEach(control => control.addEventListener('change', () => render(true)));
  document.querySelector('#filter-reset').addEventListener('click', () => {
    clearTimeout(timer); search.value = ''; year.value = 'all'; sort.value = 'new'; if (status) status.value = 'regular'; render(true);
  });
  function changePage(delta) {
    currentPage += delta; render();
    document.querySelector('#filters').scrollIntoView({block:'start', behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  }
  prev.addEventListener('click', () => changePage(-1));
  next.addEventListener('click', () => changePage(1));
  download.addEventListener('click', () => {
    if (!results.length) return;
    const blob = new Blob([results.map(bibtex).join('\n\n') + '\n'], {type:'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'jianming-zhan-publications.bib'; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  render();
})();
