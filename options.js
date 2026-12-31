const $ = s => document.querySelector(s);
const c = await chrome.storage.local.get({ vtKey: '', trusted: [] });
$('#key').value = c.vtKey; $('#trusted').value = c.trusted.join('\n');
$('#save').onclick = async () => {
  const trusted = $('#trusted').value.split(/[\s,]+/).map(x => x.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\.|\/.*$/g, '')).filter(x => x.includes('.'));
  await chrome.storage.local.set({ vtKey: $('#key').value.trim(), trusted }); $('#msg').textContent = 'Saved.';
};
$('#allow').onclick = async () => { $('#msg').textContent = await chrome.permissions.request({ origins: ['https://*/*'] }) ? 'Allowed.' : 'Not allowed.'; };
