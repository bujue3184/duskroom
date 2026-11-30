const folderId = new URLSearchParams(location.search).get('id');
const folder = desktopApps.find(app => app.id === folderId);
document.title = document.querySelector('h1').textContent = folder?.name ?? '目录不存在';
const children = folder ? desktopApps.filter(app => app.group === folderId) : [];
for (const app of children) {
  const link = document.createElement('a');
  link.href = new URL('../' + app.entry, location.href);
  link.textContent = [app.icon, app.name].filter(Boolean).join(' ');
  const item = document.createElement('li');
  item.append(link);
  document.querySelector('ul').append(item);
}
if (folder && !children.length) document.querySelector('p').textContent = '尚未添加应用';
