// The room and the desktop keep this media element for the entire page lifetime.
const siteMusic = (() => {
  const audio = document.getElementById('desktop-music');
  const desktopButton = document.getElementById('music-toggle');
  const changes = new EventTarget();
  let index = -1, wanted = true, blocked = false, failed = false, attempt = 0;

  function notify() {
    const label = index < 0 ? '歌单为空' : (audio.paused ? '播放' : '暂停') + ' · ' + recordings[index].title;
    desktopButton.title = label;
    desktopButton.setAttribute('aria-label', label);
    desktopButton.classList.toggle('playing', !audio.paused);
    changes.dispatchEvent(new Event('change'));
  }
  function play() {
    if (index < 0) return;
    const request = ++attempt;
    wanted = true;
    blocked = failed = false;
    if (audio.error) audio.load();
    audio.play().catch(error => {
      if (request !== attempt || error.name === 'AbortError') return;
      blocked = error.name === 'NotAllowedError';
      failed = !blocked;
      notify();
    });
  }
  function pause() {
    attempt++;
    wanted = blocked = false;
    audio.pause();
    notify();
  }
  function toggle() { if (audio.paused) play(); else pause(); }
  let objectURL;
  function select(i, autoplay=true) {
    if (!playlist.order.includes(i)) return;
    if (i !== index || !audio.hasAttribute('src')) {
      index = i;
      const track = recordings[i], previousURL = objectURL;
      objectURL = track.blob ? URL.createObjectURL(track.blob) : null;
      audio.src = objectURL || 'music/' + encodeURIComponent(track.file);
      if (previousURL) URL.revokeObjectURL(previousURL);
    }
    if (autoplay) play();
    notify();
  }
  for (const type of ['play','pause','playing','loadedmetadata']) audio.addEventListener(type, notify);
  audio.addEventListener('error', () => { failed = true; notify(); });
  document.addEventListener('click', event => {
    if (event.isTrusted && wanted && blocked && !event.target.closest('#music-toggle,#room-play,#room-records')) play();
  });
  audio.addEventListener('ended', () => {
    const order = playlist.order;
    select(order[(order.indexOf(index)+1) % order.length]);
  });
  desktopButton.addEventListener('click', toggle);
  audio.volume = .46;
  function syncSelection() {
    desktopButton.disabled = !playlist.order.length;
    if (playlist.order.includes(index)) return;
    if (playlist.order.length) { select(playlist.order[0],wanted); return; }
    index = -1;
    attempt++;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = null;
    blocked = failed = false;
    notify();
  }
  playlist.changes.addEventListener('change',syncSelection);
  playlist.ready.then(syncSelection);
  return {audio, changes, select, toggle,
    get index() { return index; },
    get failed() { return failed; },
    // Only the legacy avatar animation requests a temporary audio interruption.
    hold() { attempt++; audio.pause(); },
    resume() { if (wanted && audio.paused) play(); }
  };
})();
