let tournament;
let token = sessionStorage.getItem('bracketAdminToken') || '';
const $ = (s) => document.querySelector(s);
const stages = [['Pendahuluan',['1','2']],['16 Besar',['3','4','5','6','7','8','9','10']],['Quarter-final',['11','12','13','14']],['Semi-final',['15','16']],['Grand Final',['17']]];

function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function nameFor(source, data = tournament) {
  if (!source) return 'Menunggu lawan';
  if (source.startsWith('W')) { const id = source.slice(1), match = data.matches[id]; return match.winner ? nameFor(match.winner, data) : `Pemenang Match ${id}`; }
  return data.teams[source] || source;
}
function matchCard(id) {
  const m=tournament.matches[id], left=nameFor(m.left), right=nameFor(m.right);
  const winning=(s)=>m.winner && m.winner===s ? ' winner' : '';
  return `<article class="match"><div class="match-meta"><b>Match ${id}</b><span>${m.format}</span></div><div class="match-meta"><span>${m.date}</span><span>${m.time}</span></div><div class="player${winning(m.left)}"><span>${escapeHtml(left)}</span><span class="score">${m.scores[0] || 0}</span></div><div class="player${winning(m.right)}"><span>${escapeHtml(right)}</span><span class="score">${m.scores[1] || 0}</span></div></article>`;
}
function render() {
  $('#title').textContent=tournament.title;
  $('#bracket').innerHTML=stages.map(([stage,ids])=>`<div class="round"><h3>${stage}</h3>${ids.map(matchCard).join('')}</div>`).join('');
  const days=['26/08/2026','27/08/2026'];
  $('#schedule').innerHTML=days.map(day=>`<article class="day"><h3>${day}</h3>${Object.entries(tournament.matches).filter(([,m])=>m.date===day).map(([id,m])=>`<div class="schedule-row"><small>Match ${id} · ${m.stage} · ${m.format} · ${m.time}</small><strong>${escapeHtml(nameFor(m.left))} <span class="muted">${m.scores[0] || 0}–${m.scores[1] || 0}</span> ${escapeHtml(nameFor(m.right))}</strong></div>`).join('')}</article>`).join('');
  const completed=Object.values(tournament.matches).filter(m=>m.winner).length;
  $('#status').textContent=`Pembaruan terakhir ditampilkan · ${completed}/17 pertandingan selesai`;
}
function teamInput(key) { return `<label>${key}<input data-team="${key}" value="${escapeHtml(tournament.teams[key])}" maxlength="40"></label>`; }
function matchInput(id) {
  const m=tournament.matches[id], options=[m.left,m.right].map(s=>`<option value="${s}" ${m.winner===s?'selected':''}>${escapeHtml(nameFor(s))}</option>`).join('');
  const max=m.format==='BO1'?1:2;
  return `<article class="edit-match"><h4>Match ${id} · ${m.format}</h4><p class="muted">${m.date} · ${m.time}</p><div class="score-inputs"><label>${escapeHtml(nameFor(m.left))}<input data-score="${id}:0" type="number" min="0" max="${max}" value="${m.scores[0] || 0}"></label><label>${escapeHtml(nameFor(m.right))}<input data-score="${id}:1" type="number" min="0" max="${max}" value="${m.scores[1] || 0}"></label></div><label>Pemenang<select data-winner="${id}"><option value="">Belum ditentukan</option>${options}</select></label></article>`;
}
function renderAdmin() { $('#teamInputs').innerHTML=Object.keys(tournament.teams).map(teamInput).join(''); $('#matchInputs').innerHTML=Object.keys(tournament.matches).map(matchInput).join(''); }
async function load() { const r=await fetch('/api/tournament'); tournament=await r.json(); render(); }

$('#adminButton').addEventListener('click',()=> token ? openAdmin() : $('#loginDialog').showModal());
$('#loginForm').addEventListener('submit', async e=>{ e.preventDefault(); $('#loginError').textContent=''; const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:$('#password').value})}); if(!r.ok){$('#loginError').textContent='Password salah.';return;} token=(await r.json()).token;sessionStorage.setItem('bracketAdminToken',token);$('#loginDialog').close();$('#password').value='';openAdmin(); });
function openAdmin(){renderAdmin();$('#adminDialog').showModal();}
$('#closeAdmin').addEventListener('click',()=>$('#adminDialog').close());
$('#adminForm').addEventListener('submit',async e=>{
  e.preventDefault(); $('#saveMessage').textContent='';
  document.querySelectorAll('[data-team]').forEach(i=>tournament.teams[i.dataset.team]=i.value.trim() || i.dataset.team);
  document.querySelectorAll('[data-score]').forEach(i=>{const [id,index]=i.dataset.score.split(':');tournament.matches[id].scores[Number(index)]=Number(i.value)||0;});
  document.querySelectorAll('[data-winner]').forEach(s=>tournament.matches[s.dataset.winner].winner=s.value || null);
  const r=await fetch('/api/tournament',{method:'PUT',headers:{'Content-Type':'application/json','Authorization':`Bearer ${token}`},body:JSON.stringify(tournament)});
  if(!r.ok){$('#saveMessage').textContent='Gagal menyimpan. Login ulang lalu coba lagi.';return;} $('#saveMessage').textContent='Tersimpan. Tampilan publik sudah diperbarui.'; render();
});
load().catch(()=>$('#status').textContent='Server belum dapat dihubungi.');
setInterval(()=>load().catch(()=>{}),25000);
