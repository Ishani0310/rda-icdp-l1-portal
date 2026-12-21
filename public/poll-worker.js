let timer = null;

self.addEventListener('message', (event) => {
  const data = event && event.data;
  if (!data || !data.cmd) return;
  if (data.cmd === 'start') {
    if (timer) clearInterval(timer);
    const ms = Math.max(1000, Number(data.intervalMs) || 2500);
    timer = setInterval(() => {
      self.postMessage({ type: 'tick' });
    }, ms);
  } else if (data.cmd === 'stop') {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }
});
