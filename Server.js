// server.js
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const DIR = path.join(__dirname, 'uploads');
fs.mkdirSync(DIR, { recursive: true });
const msgs = [];
const types = { jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', gif:'image/gif', webp:'image/webp', mp4:'video/mp4', webm:'video/webm', mp3:'audio/mpeg' };

const page = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<title>Sohbet</title>
<style>
body{font-family:sans-serif;margin:0;display:flex;flex-direction:column;height:100vh;background:#eee}
#log{flex:1;overflow:auto;padding:10px}
.m{background:#fff;border-radius:8px;padding:6px 10px;margin:6px 0;max-width:80%;width:fit-content}
.m b{color:#07a}
img,video{max-width:300px;display:block}
#bar{display:flex;gap:6px;padding:8px;background:#ccc}
#t{flex:1;padding:8px}
</style>
<div id=log></div>
<div id=bar>
<input type=file id=f hidden>
<button onclick="f.click()">📎</button>
<input id=t placeholder="Mesaj yaz...">
<button id=s>Gönder</button>
</div>
<script>
let me = '';
while(!me) me = (prompt('Adın ne?')||'').trim();
let last = 0;
const log = document.getElementById('log'), t = document.getElementById('t');

function show(m){
  const d = document.createElement('div'); d.className = 'm';
  const b = document.createElement('b'); b.textContent = m.name; d.appendChild(b);
  if(m.text){ const p = document.createElement('div'); p.textContent = m.text; d.appendChild(p); }
  if(m.file){
    const u = '/files/' + encodeURIComponent(m.file), e = m.file.split('.').pop().toLowerCase();
    let el;
    if(['jpg','jpeg','png','gif','webp'].includes(e)){ el = document.createElement('img'); el.src = u; }
    else if(['mp4','webm'].includes(e)){ el = document.createElement('video'); el.src = u; el.controls = true; }
    else { el = document.createElement('a'); el.href = u; el.textContent = '📄 ' + m.file.slice(9); el.download = ''; }
    d.appendChild(el);
  }
  log.appendChild(d); log.scrollTop = log.scrollHeight;
}
async function poll(){
  try{
    const r = await (await fetch('/msgs?after=' + last)).json();
    r.forEach(m => { show(m); last = m.id; });
  }catch(e){}
  setTimeout(poll, 1000);
}
async function send(text, file){
  await fetch('/send', { method:'POST', body: JSON.stringify({ name: me, text, file }) });
}
document.getElementById('s').onclick = async () => {
  if(!t.value.trim()) return;
  const v = t.value; t.value = ''; await send(v);
};
t.onkeydown = e => { if(e.key === 'Enter') document.getElementById('s').click(); };
document.getElementById('f').onchange = async e => {
  const f = e.target.files[0]; if(!f) return;
  const r = await fetch('/upload?name=' + encodeURIComponent(f.name), { method:'POST', body: f });
  await send('', (await r.json()).file);
  e.target.value = '';
};
poll();
</script>`;

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.end(page); }
  if (u.pathname === '/msgs') {
    const after = +u.searchParams.get('after') || 0;
    return res.end(JSON.stringify(msgs.filter(m => m.id > after)));
  }
  if (u.pathname === '/send' && req.method === 'POST') {
    let b = ''; req.on('data', c => b += c);
    return req.on('end', () => {
      try {
        const j = JSON.parse(b);
        msgs.push({ id: msgs.length + 1, name: String(j.name).slice(0, 30), text: String(j.text || '').slice(0, 5000), file: j.file ? path.basename(String(j.file)) : '' });
      } catch (e) {}
      res.end('{}');
    });
  }
  if (u.pathname === '/upload' && req.method === 'POST') {
    const name = crypto.randomBytes(4).toString('hex') + '_' + path.basename(u.searchParams.get('name') || 'dosya');
    const out = fs.createWriteStream(path.join(DIR, name));
    req.pipe(out);
    return out.on('finish', () => res.end(JSON.stringify({ file: name })));
  }
  if (u.pathname.startsWith('/files/')) {
    const f = path.join(DIR, path.basename(decodeURIComponent(u.pathname.slice(7))));
    if (!fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type', types[f.split('.').pop().toLowerCase()] || 'application/octet-stream');
    return fs.createReadStream(f).pipe(res);
  }
  res.statusCode = 404; res.end();
}).listen(3000, () => console.log('Hazır: http://localhost:3000'));
