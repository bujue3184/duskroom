const list = document.querySelector('#entries');
const buttons = document.querySelectorAll('nav button');

const bodyObserver = new ResizeObserver(records => {
  for (const {target} of records) {
    const button = target.nextElementSibling;
    const limit = parseFloat(getComputedStyle(target).lineHeight) * 5;
    button.hidden = target.scrollHeight <= Math.ceil(limit);
  }
});

function appendBody(card, entry) {
  if (entry.body) {
    const body = document.createElement('p');
    body.className = 'feed-body';
    body.id = 'body-' + entry.id;
    body.textContent = entry.body;
    const toggle = document.createElement('button');
    toggle.className = 'read-more';
    toggle.type = 'button';
    toggle.hidden = true;
    toggle.textContent = '显示更多';
    toggle.setAttribute('aria-controls', body.id);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', () => {
      const expanded = body.classList.toggle('expanded');
      toggle.textContent = expanded ? '收起' : '显示更多';
      toggle.setAttribute('aria-expanded', String(expanded));
    });
    card.append(body, toggle);
    bodyObserver.observe(body);
  }
  for (const src of entry.images || []) {
    const photo = document.createElement('img');
    photo.className = 'feed-photo';
    photo.loading = 'lazy';
    photo.alt = entry.title + '的配图';
    photo.src = src;
    card.append(photo);
  }
}

function showSection(section) {
  for (const button of buttons) button.setAttribute('aria-pressed', button.dataset.section === section);
  bodyObserver.disconnect();
  list.replaceChildren();
  for (const entry of window.journalEntries.filter(item => item.section === section)) {
    const card = document.createElement('article');
    const meta = document.createElement('small');
    meta.textContent = [entry.date, entry.type, entry.source].filter(Boolean).join('　/　');
    const heading = document.createElement('h2');
    const link = document.createElement('a');
    link.textContent = entry.title;
    link.href = entry.href;
    if (section === 'saved' && !entry.localPage) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    heading.append(link);
    card.append(meta, heading);
    appendBody(card, entry);
    list.append(card);
  }
  if (!list.childElementCount) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = '收藏夹还是空的。以后收下的文章、博客和视频会出现在这里。';
    list.append(empty);
  }
}
for (const button of buttons) button.addEventListener('click', () => showSection(button.dataset.section));
function openEntry() {
  const entry = window.journalEntries.find(item => '#' + encodeURIComponent(item.id) === location.hash);
  showSection(entry?.section || 'written');
  if (entry?.localPage || entry?.section === 'written') location.replace(entry.href);
}
window.addEventListener('hashchange', openEntry);
openEntry();

// Send only visible text geometry to the desktop's local opening animation.
// Range measurements preserve the browser's Chinese line wrapping and font metrics.
window.addEventListener('message', event => {
  if (event.source !== parent || event.data !== 'bujue-intro-layout' || parent === window) return;
  const rows = [];
  for (const el of document.querySelectorAll('.mast span,h1,nav button,article small,h2 a,.feed-body,.read-more')) {
    const node = el.firstChild;
    if (node?.nodeType !== Node.TEXT_NODE || !el.getClientRects().length) continue;
    const bounds = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const range = document.createRange();
    let row;
    for (let i = 0; i < Math.min(node.length, 1800); i++) {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      if (r.bottom > Math.min(innerHeight, bounds.bottom + 2)) break;
      if (!r.width || r.top < 0) continue;
      if (!row || Math.abs(row.y - r.y) > 2) {
        row = {x:r.x,y:r.y,h:r.height,text:'',font:style.fontWeight+' '+style.fontSize+' '+style.fontFamily,color:style.color};
        rows.push(row);
      }
      row.text += node.data[i];
    }
  }
  const rules = [...document.querySelectorAll('.mast,nav,article')].map(el => {
    const r = el.getBoundingClientRect();
    return {x:r.left,y:r.bottom-1,w:r.width};
  }).filter(r => r.y < innerHeight);
  parent.postMessage({type:'bujue-intro-layout',rows,rules},location.protocol==='file:'?'*':location.origin);
});
