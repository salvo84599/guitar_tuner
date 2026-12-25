/* Is a newer version online? Checked when the page opens or comes back into view. */
{
  const look = () => { if (!document.hidden) fetch('version.json', { cache: 'no-store' }).then(r => r.json()).then(v => {
    if (v.version === 'BUILDID' || document.getElementById('newer')) return;
    const b = document.createElement('button'); b.id = 'newer'; b.textContent = 'New version ready. Tap to refresh';
    b.style.cssText = 'position:fixed;z-index:9;top:8px;left:50%;transform:translateX(-50%);min-height:44px;padding:0 20px;border:0;border-radius:99px;background:#12824a;color:#fff;font:600 15px system-ui,sans-serif;white-space:nowrap;box-shadow:0 4px 14px rgb(0 0 0/.25)';
    b.onclick = () => location.reload(); document.body.append(b);
  }).catch(() => {}); };
  document.addEventListener('visibilitychange', look); look();
}
