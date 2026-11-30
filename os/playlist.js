const playlist = (() => {
  const hiddenKey = 'bujue.playlist.hidden.v1';
  let hidden = new Set();
  try { hidden = new Set(JSON.parse(localStorage.getItem(hiddenKey)) || []); } catch {}
  const order = recordings.map((_, i) => i).filter(i => !hidden.has(recordings[i].file));
  const changes = new EventTarget();
  const key = 'bujue.playlist.v1';
  let db;
  function append(id, blob) {
    const name=blob.name.replace(/\.mp3$/i,'');
    const split=name.indexOf(' - ');
    const track={file:id,title:split<0 ? name : name.slice(split+3),artist:split<0 ? '本地音乐' : name.slice(0,split),blob,seconds:0,punches:'AAQIDBAUGBwgJCgkIBwYFA==' };
    order.push(recordings.length);
    recordings.push(track);
  }
  function changed() {
    changes.dispatchEvent(new Event('change'));
  }
  const ready = new Promise(resolve => {
    try {
      const open = indexedDB.open('bujue.music',1);
      open.onupgradeneeded = () => open.result.createObjectStore('files');
      open.onerror = resolve;
      open.onblocked = resolve;
      open.onsuccess = () => {
        db = open.result;
        const cursor = db.transaction('files').objectStore('files').openCursor();
        cursor.onerror = resolve;
        cursor.onsuccess = () => {
          const row = cursor.result;
          if (row) { append(row.key,row.value); row.continue(); }
          else resolve();
        };
      };
    } catch { resolve(); }
  }).then(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key)) || [];
      const rank = new Map(saved.map((id,i)=>[id,i]));
      order.sort((a,b)=>(rank.get(recordings[a].file) ?? Infinity)-(rank.get(recordings[b].file) ?? Infinity));
    } catch {}
    changed();
  });
  function save() {
    changed();
    localStorage.setItem(key,JSON.stringify(order.map(i=>recordings[i].file)));
  }
  async function add(files) {
    await ready;
    for (const file of files) {
      if (!/\.mp3$/i.test(file.name)) throw Error('请选择 MP3 文件');
      const id = 'local-' + crypto.randomUUID();
      if (!db) throw Error('此浏览器无法保存本地音乐');
      await new Promise((resolve,reject)=>{
        const tx=db.transaction('files','readwrite');
        tx.objectStore('files').put(file,id);
        tx.oncomplete=resolve;
        tx.onabort=()=>reject(Error('未能保存文件，请检查浏览器存储空间'));
      });
      append(id,file);
      save();
    }
  }
  function move(index, direction) {
    const from=order.indexOf(index), to=from+direction;
    if (from<0 || to<0 || to>=order.length) return;
    order.splice(from,1); order.splice(to,0,index); save();
  }
  function remove(index) {
    const at = order.indexOf(index);
    if (at < 0 || recordings[index].blob) return;
    const next = new Set(hidden).add(recordings[index].file);
    localStorage.setItem(hiddenKey, JSON.stringify([...next]));
    hidden = next;
    order.splice(at, 1);
    save();
  }
  async function restore() {
    await ready;
    const response = await fetch('os/recordings.json', {cache:'no-store'});
    if (!response.ok) throw Error('无法读取云端歌单');
    const tracks = await response.json();
    if (!Array.isArray(tracks) || !tracks.every(t => typeof t?.file === 'string' &&
      typeof t.title === 'string' && typeof t.punches === 'string')) throw Error('云端歌单格式有误');
    const local = order.filter(i => recordings[i].blob);
    const byFile = new Map(recordings.map((track,i) => [track.file,i]));
    localStorage.removeItem(hiddenKey);
    hidden.clear();
    const official = tracks.map(track => {
      const i = byFile.get(track.file);
      if (i === undefined) return recordings.push(track)-1;
      Object.assign(recordings[i],track);
      return i;
    });
    order.splice(0,order.length,...official,...local);
    save();
  }
  return {order, changes, ready, add, move, remove, restore};
})();
