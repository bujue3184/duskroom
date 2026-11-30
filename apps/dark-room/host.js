// The upstream idle economy continues while the room is open.
let resumeSound = false;
function roomActive(active) {
  const audio = AudioEngine._audioContext;
  if (!active && window.State) Engine.saveGame();
  if (!audio) return;
  if (!active && audio.state === 'running') { resumeSound = true; audio.suspend(); }
  if (active && resumeSound) { resumeSound = false; audio.resume().catch(() => {}); }
}
window.addEventListener('message', e => {
  if (e.source === parent && e.data?.type === 'desktop-game-visibility') roomActive(e.data.active && !document.hidden);
});
window.addEventListener('pagehide', () => { if (window.State) Engine.saveGame(); });
if (parent !== window) parent.postMessage({type:'desktop-game-ready'}, '*');
