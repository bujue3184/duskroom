const mobile = matchMedia('(max-width: 740px), (pointer: coarse) and (max-height: 600px)');
const apps = new Map(desktopApps.map(app => [app.id, app]));
const windows = new Map();
const menu = document.querySelector('#start-menu');
const start = document.querySelector('#start');
const mobileBar = document.querySelector('.mobile-bar');
const tasks = document.querySelector('.tasks');

function syncGames() {
  for (const [id, win] of windows) {
    if (!apps.get(id).game) continue;
    const active = !document.documentElement.dataset.room && !document.hidden && !win.min && (!mobile.matches || location.hash === '#' + id);
    const frame = win.body.querySelector('iframe');
    frame.contentWindow?.postMessage({type: 'desktop-game-visibility', active}, location.protocol === 'file:' ? '*' : location.origin);
  }
}
window.addEventListener('message', event => {
  if (event.data?.type !== 'desktop-game-ready') return;
  for (const [id, win] of windows) {
    if (apps.get(id).game && win.body.querySelector('iframe').contentWindow === event.source) {
      syncGames();
      break;
    }
  }
});
document.addEventListener('visibilitychange', syncGames);

function appButton(app, compact = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.app = app.id;
  button.title = app.name;
  button.setAttribute('aria-label', app.name);
  const image = document.createElement('img');
  image.src = app.iconSrc;
  image.alt = '';
  button.append(image);
  if (!compact) {
    const label = document.createElement('span');
    label.textContent = app.name;
    button.append(label);
  }
  button.addEventListener('click', () => launch(app));
  return button;
}

function folderContents(folder) {
  const grid = document.createElement('section');
  grid.className = 'project-grid';
  grid.setAttribute('aria-label', folder.name);
  for (const project of desktopApps.filter(item => item.parent === folder.id)) {
    const card = document.createElement('article');
    const author = document.createElement('span');
    author.textContent = '原作者 · ' + project.author;
    const links = document.createElement('div');
    for (const [label, href] of [['源码', project.source], [project.license, project.licensePath]]) {
      const link = document.createElement('a');
      link.href = href;
      link.textContent = label;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      links.append(link);
    }
    card.append(appButton(project), author, links);
    grid.append(card);
  }
  return grid;
}

function openWindow(app) {
  let win = windows.get(app.id);
  if (win) {
    if (win.min) win.restore();
    win.focus();
    return win;
  }
  const task = tasks.querySelector('[data-app="' + app.id + '"]') || appButton(app, true);
  if (!task.isConnected) tasks.append(task);
  task.classList.add('running');
  win = new WinBox(app.name, {
    root: document.querySelector('#desktop-surface'), id: 'win-' + app.id, class: ['app-window', 'no-full'],
    icon: app.iconSrc, ...(app.folder ? { mount: folderContents(app) } : { url: app.entry }), x: 'center', y: 'center',
    width: Math.min(880, innerWidth - 24), height: Math.min(600, innerHeight - 84), bottom: 54,
    onminimize: syncGames,
    onrestore: syncGames,
    onfocus() { task.classList.add('active'); },
    onblur() { task.classList.remove('active'); },
    onclose() { windows.delete(app.id); task.classList.remove('running', 'active'); if (app.parent) task.remove(); }
  });
  if (!app.folder) win.body.querySelector('iframe').title = app.name;
  if (app.openMode === 'embed') {
    const link = document.createElement('a');
    link.href = app.entry;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = '在新标签页打开';
    win.body.classList.add('embedded-profile');
    win.body.prepend(link);
  }
  for (const [selector, label] of [['.wb-min','最小化'],['.wb-max','最大化或还原'],['.wb-close','关闭']]) {
    const control = document.getElementById(win.id).querySelector(selector);
    control.title = label;
    control.setAttribute('aria-label', label);
    control.setAttribute('role', 'button');
    control.tabIndex = 0;
    control.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        control.click();
      }
    });
  }
  windows.set(app.id, win);
  return win;
}

function syncMobile() {
  const candidate = apps.get(location.hash.slice(1));
  const app = mobile.matches && candidate?.openMode !== 'tab' && candidate;
  document.body.classList.toggle('mobile', mobile.matches);
  document.body.classList.toggle('in-app', !!app);
  mobileBar.hidden = !app;
  document.querySelector('#exit-game').hidden = !app?.game;
  document.querySelectorAll('.mobile-current').forEach(el => el.classList.remove('mobile-current'));
  if (app) {
    const win = openWindow(app);
    document.getElementById(win.id).classList.add('mobile-current');
    mobileBar.querySelector('strong').textContent = app.name;
  }
  syncGames();
  menu.hidePopover();
}

function launch(app) {
  menu.hidePopover();
  if (app.openMode === 'tab') {
    window.open(app.entry, '_blank', 'noopener,noreferrer');
    return;
  }
  if (mobile.matches) {
    if (location.hash !== '#' + app.id) history.pushState({ app: app.id }, '', '#' + app.id);
    syncMobile();
  } else {
    openWindow(app);
  }
}

for (const app of desktopApps) {
  if (app.parent) continue;
  document.querySelector('.icons').append(appButton(app));
  menu.querySelector('nav').append(appButton(app));
  tasks.append(appButton(app, true));
}
start.addEventListener('click', () => menu.togglePopover());
menu.addEventListener('toggle', () => start.setAttribute('aria-expanded', menu.matches(':popover-open')));
function returnHome() {
  if (location.hash === '#journal') {
    windows.get('journal')?.close();
    history.replaceState(null, '', location.href.split('#')[0]);
    syncMobile();
  } else if (history.state?.app) history.back();
  else {
    history.replaceState(null, '', location.href.split('#')[0]);
    syncMobile();
  }
}
document.querySelector('#back').addEventListener('click', returnHome);
document.querySelector('#exit-game').addEventListener('click', () => {
  windows.get(location.hash.slice(1))?.close();
  returnHome();
});
mobile.addEventListener('change', syncMobile);
window.addEventListener('hashchange', syncMobile);
syncMobile();
const journal = apps.get('journal');
let music;
function showDesktop(openJournal) {
  delete document.documentElement.dataset.room;
  document.querySelector('#desktop-surface').inert = false;
  if (openJournal && !location.hash) launch(journal);
  if (music) music.enterDesktop();
  else music = startDesktopMusic();
  syncGames();
}
if (document.documentElement.dataset.room) {
  // Mount the actual journal once. Its iframe stays alive through the camera move.
  openWindow(journal);
  if (window.startRoom) startRoom({
    enter: showDesktop,
    prepare(first) { if (first && mobile.matches && !location.hash) launch(journal); },
    leave() { music?.leaveDesktop(); syncGames(); }
  });
  else showDesktop(true);
} else showDesktop(!location.hash);
const recentNote = document.querySelector('.recent-note');
const latestEntry = window.journalEntries[0];
if (latestEntry) {
  recentNote.hidden = false;
  recentNote.querySelector('strong').textContent = latestEntry.title;
  recentNote.addEventListener('click', () => {
    launch(journal);
    windows.get(journal.id).body.querySelector('iframe').src = journal.entry + '#' + encodeURIComponent(latestEntry.id);
  });
}

function updateClock() {
  const now = new Date();
  document.querySelectorAll('.hours').forEach(el => el.textContent = now.toLocaleTimeString('zh-CN', {hour:'2-digit', minute:'2-digit'}));
  document.querySelectorAll('.date').forEach(el => el.textContent = now.toLocaleDateString('zh-CN', {month:'long',day:'numeric',weekday:'short'}));
}
updateClock();
setInterval(updateClock, 15000);

