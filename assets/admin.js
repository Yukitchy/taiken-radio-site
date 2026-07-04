/* Admin editor for the 体験ツアーガイド診断 site.
   Loads data/routing.json + data/episodes.json, lets you edit them in the
   browser, and publishes back to GitHub (which redeploys GitHub Pages). */

const state = { routing:null, episodes:null, gh:loadGh(), dirty:false };

function loadGh(){ try{ return JSON.parse(localStorage.getItem('taiken_gh'))||{}; }catch(_){ return {}; } }
function saveGh(){ localStorage.setItem('taiken_gh', JSON.stringify(state.gh)); }

const $ = s=>document.querySelector(s);
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function setStatus(msg,isErr){ const el=$('#status'); el.textContent=msg; el.style.color=isErr?'#c0392b':'var(--muted)'; }
function markDirty(){ state.dirty=true; setStatus('未公開の変更があります'); }

/* ---- boot ---- */
(async function boot(){
  try{
    const bust='v='+Date.now();
    state.routing = await fetch('data/routing.json?'+bust).then(r=>r.json());
    state.episodes = await fetch('data/episodes.json?'+bust).then(r=>r.json()).catch(()=>({show:'',episodes:[]}));
  }catch(e){ setStatus('データ読み込み失敗: '+e.message,true); return; }
  if(!state.routing.results) state.routing.results={};
  if(!state.routing.questions) state.routing.questions={};
  if(!state.episodes.episodes) state.episodes.episodes=[];
  renderAll();
  setStatus('読み込み完了');
  bindGlobal();
})();

function epList(){ return state.episodes.episodes.slice().sort((a,b)=>(+a.number)-(+b.number)); }
function epByNum(n){ return state.episodes.episodes.find(e=>String(e.number)===String(n)); }
function epTitle(n){ const e=epByNum(n); return e?('#'+e.number+'_'+e.title):('#'+n+'（未登録）'); }

/* ================= render ================= */
function renderAll(){ renderMeta(); renderTree(); renderResults(); renderEpisodes(); renderPublish(); }

function renderMeta(){
  const m=state.routing.meta||(state.routing.meta={});
  $('#panel-meta').innerHTML=`
    <div class="box">
      <h3>番組・表示設定</h3>
      <label class="f">番組名</label>
      <input class="t" data-scope="meta" data-field="showName" value="${esc(m.showName)}">
      <label class="f">診断のタイトル（ヘッダー中央）</label>
      <input class="t" data-scope="meta" data-field="diagnosisTitle" value="${esc(m.diagnosisTitle)}">
      <label class="f">アイコン絵文字</label>
      <input class="t" data-scope="meta" data-field="brandEmoji" value="${esc(m.brandEmoji)}" style="max-width:120px">
      <label class="f">ヒーロー見出し</label>
      <input class="t" data-scope="meta" data-field="heroTitle" value="${esc(m.heroTitle)}">
      <label class="f">ヒーロー説明文（改行可）</label>
      <textarea class="t" data-scope="meta" data-field="heroSubtitle">${esc(m.heroSubtitle)}</textarea>
    </div>
    <div class="box">
      <h3>配信リンク</h3>
      <p class="hint">結果画面の「聴いてみる」ボタンは、各エピソードにSpotify URLが未設定の場合ここの番組URLに飛びます。</p>
      <label class="f">Spotify 番組URL</label>
      <input class="t" data-scope="meta" data-field="showSpotifyUrl" value="${esc(m.showSpotifyUrl)}">
      <label class="f">Apple Podcast URL（任意）</label>
      <input class="t" data-scope="meta" data-field="showApplePodcastUrl" value="${esc(m.showApplePodcastUrl)}">
      <label class="f">YouTube URL（任意）</label>
      <input class="t" data-scope="meta" data-field="showYouTubeUrl" value="${esc(m.showYouTubeUrl)}">
    </div>`;
}

function nextOptionsHtml(selected){
  const qs=Object.keys(state.routing.questions).map(id=>{
    const t=state.routing.questions[id].title||id;
    return `<option value="${esc(id)}" ${selected===id?'selected':''}>質問: ${esc(t)}</option>`;
  }).join('');
  const rs=Object.keys(state.routing.results).map(k=>{
    const c=state.routing.results[k].category||k;
    const v='result:'+k;
    return `<option value="${esc(v)}" ${selected===v?'selected':''}>結果: ${esc(c)}</option>`;
  }).join('');
  return `<option value="">— 遷移先を選択 —</option><optgroup label="質問へ">${qs}</optgroup><optgroup label="結果画面へ">${rs}</optgroup>`;
}

function renderTree(){
  const startSel=Object.keys(state.routing.questions).map(id=>{
    const t=state.routing.questions[id].title||id;
    return `<option value="${esc(id)}" ${state.routing.start===id?'selected':''}>${esc(t)}</option>`;
  }).join('');
  let html=`<div class="box"><h3>最初の質問</h3>
    <select class="t" data-scope="start">${startSel}</select>
    <p class="hint">診断を開始したときに最初に表示する質問です。</p></div>`;

  Object.keys(state.routing.questions).forEach(id=>{
    const q=state.routing.questions[id];
    const opts=(q.options||[]).map((o,i)=>`
      <div class="opt-row">
        <div class="row">
          <div style="flex:2">
            <label class="f">選択肢のラベル</label>
            <input class="t" data-scope="qopt" data-id="${esc(id)}" data-idx="${i}" data-field="label" value="${esc(o.label)}">
          </div>
          <div style="flex:2">
            <label class="f">この選択肢を選んだら →</label>
            <select class="t" data-scope="qopt" data-id="${esc(id)}" data-idx="${i}" data-field="next">${nextOptionsHtml(o.next)}</select>
          </div>
        </div>
        <div style="margin-top:8px;text-align:right">
          <button class="btn-mini danger" data-act="delOpt" data-id="${esc(id)}" data-idx="${i}">選択肢を削除</button>
        </div>
      </div>`).join('');
    html+=`
      <div class="box">
        <h3><span>質問</span><span class="k">${esc(id)}${state.routing.start===id?' ・最初':''}</span></h3>
        <label class="f">質問文</label>
        <input class="t" data-scope="q" data-id="${esc(id)}" data-field="title" value="${esc(q.title)}">
        ${opts}
        <button class="btn-add" data-act="addOpt" data-id="${esc(id)}">＋ 選択肢を追加</button>
        <div style="margin-top:12px;text-align:right">
          <button class="btn-mini danger" data-act="delQ" data-id="${esc(id)}">この質問を削除</button>
        </div>
      </div>`;
  });
  html+=`<button class="btn-add" data-act="addQ">＋ 質問を追加</button>`;
  $('#panel-tree').innerHTML=html;
}

function renderResults(){
  let html=`<p class="hint">それぞれの結果画面に、カテゴリ名と「おすすめの回」を設定します。おすすめの回は上から順に表示されます。</p>`;
  Object.keys(state.routing.results).forEach(key=>{
    const r=state.routing.results[key];
    const eps=(r.episodes||[]).map((e,i)=>{
      const opts=epList().map(x=>`<option value="${esc(x.number)}" ${String(x.number)===String(e.number)?'selected':''}>${esc('#'+x.number+' '+x.title)}</option>`).join('');
      return `<div class="ep-row">
        <div class="row">
          <div class="num-badge" style="flex:2">
            <label class="f">おすすめする回</label>
            <select class="t" data-scope="resep" data-id="${esc(key)}" data-idx="${i}" data-field="number">${opts}</select>
          </div>
          <div style="flex:0 0 auto;display:flex;align-items:flex-end;gap:6px">
            <button class="btn-mini" data-act="epUp" data-id="${esc(key)}" data-idx="${i}">↑</button>
            <button class="btn-mini" data-act="epDown" data-id="${esc(key)}" data-idx="${i}">↓</button>
            <button class="btn-mini danger" data-act="delResEp" data-id="${esc(key)}" data-idx="${i}">削除</button>
          </div>
        </div>
        <label class="f">おすすめ理由（結果画面に表示）</label>
        <textarea class="t" data-scope="resep" data-id="${esc(key)}" data-idx="${i}" data-field="reason">${esc(e.reason)}</textarea>
      </div>`;
    }).join('');
    html+=`
      <div class="box">
        <h3><span>結果画面</span><span class="k">${esc(key)}</span></h3>
        <label class="f">カテゴリ名（結果ページ上部の帯）</label>
        <input class="t" data-scope="res" data-id="${esc(key)}" data-field="category" value="${esc(r.category)}">
        <label class="f">リード文（カテゴリの下の説明）</label>
        <textarea class="t" data-scope="res" data-id="${esc(key)}" data-field="lead">${esc(r.lead)}</textarea>
        <div style="margin-top:12px;font-weight:800;font-size:.9rem;color:#374151">おすすめの回</div>
        ${eps}
        <button class="btn-add" data-act="addResEp" data-id="${esc(key)}">＋ おすすめの回を追加</button>
        <div style="margin-top:12px;text-align:right">
          <button class="btn-mini danger" data-act="delRes" data-id="${esc(key)}">この結果画面を削除</button>
        </div>
      </div>`;
  });
  html+=`<button class="btn-add" data-act="addRes">＋ 結果画面を追加</button>`;
  $('#panel-results').innerHTML=html;
}

function renderEpisodes(term){
  term=(term||'').trim();
  const used=new Set();
  Object.values(state.routing.results).forEach(r=>(r.episodes||[]).forEach(e=>used.add(String(e.number))));
  let list;
  if(term){
    const t=term.toLowerCase();
    list=epList().filter(e=>String(e.number)===term || (e.title||'').toLowerCase().includes(t) || ('#'+e.number).includes(term));
  }else{
    list=epList().filter(e=>used.has(String(e.number)));
  }
  const rows=list.map(e=>`
    <div class="box" style="padding:14px">
      <h3 style="margin-bottom:8px"><span>#${esc(e.number)}</span></h3>
      <label class="f">タイトル</label>
      <input class="t" data-scope="ep" data-num="${esc(e.number)}" data-field="title" value="${esc(e.title)}">
      <div class="row">
        <div><label class="f">Spotify エピソードURL</label>
          <input class="t" data-scope="ep" data-num="${esc(e.number)}" data-field="spotify" value="${esc(e.spotify)}" placeholder="https://open.spotify.com/episode/..."></div>
        <div style="flex:0 0 auto;max-width:160px"><label class="f">再生時間</label>
          <input class="t" data-scope="ep" data-num="${esc(e.number)}" data-field="duration" value="${esc(e.duration)}" placeholder="00:36:07"></div>
      </div>
    </div>`).join('');
  $('#panel-episodes').innerHTML=`
    <div class="box">
      <h3>エピソード検索</h3>
      <input class="t" id="epSearch" placeholder="番号やタイトルで検索（例: 108 / 集客 / レビュー）" value="${esc(term)}">
      <p class="hint">${term?`「${esc(term)}」の検索結果`:'現在おすすめに使われている回のみ表示しています。全'+state.episodes.episodes.length+'回から検索して編集できます。'} ／ Spotify URL・再生時間を入れると結果画面のボタンと表示に反映されます。</p>
    </div>
    ${rows||'<p class="hint">該当する回がありません。</p>'}
    <button class="btn-add" data-act="addEp">＋ 新しいエピソードを追加</button>`;
  const s=$('#epSearch');
  if(s){ s.addEventListener('input',ev=>{ const v=ev.target.value; renderEpisodes(v); const n=$('#epSearch'); if(n){n.focus();n.setSelectionRange(v.length,v.length);} }); }
}

function renderPublish(){
  const g=state.gh;
  $('#panel-publish').innerHTML=`
    <div class="warn">⚠️ GitHubトークンはこのブラウザ内（localStorage）にのみ保存されます。共用PCでは使わないでください。トークンは <b>Contents: Read and write</b> 権限のfine-grained personal access tokenを、この1リポジトリだけに絞って発行してください。</div>
    <div class="box">
      <h3>公開先リポジトリ</h3>
      <label class="f">GitHubユーザー名（owner）</label>
      <input class="t" data-scope="gh" data-field="owner" value="${esc(g.owner)}" placeholder="Yukitchy">
      <label class="f">リポジトリ名</label>
      <input class="t" data-scope="gh" data-field="repo" value="${esc(g.repo)}" placeholder="taiken-radio-site">
      <label class="f">ブランチ</label>
      <input class="t" data-scope="gh" data-field="branch" value="${esc(g.branch||'main')}" placeholder="main">
      <label class="f">アクセストークン（ghp_ / github_pat_…）</label>
      <input class="t" data-scope="gh" data-field="token" value="${esc(g.token)}" type="password" placeholder="github_pat_...">
      <p class="hint">入力内容は自動保存されます。設定後、下部の「🚀 公開する」で <code>data/routing.json</code> と <code>data/episodes.json</code> をコミットします（約1分でサイト反映）。</p>
    </div>`;
}

/* ================= events ================= */
function bindGlobal(){
  document.querySelectorAll('.tab').forEach(t=>t.addEventListener('click',()=>{
    document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(x=>x.classList.remove('active'));
    t.classList.add('active');
    $('#panel-'+t.dataset.tab).classList.add('active');
  }));

  document.querySelector('.admin').addEventListener('input',onField);
  document.querySelector('.admin').addEventListener('change',e=>{
    if(e.target.tagName==='SELECT'){
      const sc=e.target.dataset.scope;
      if(sc==='resep'||sc==='qopt'||sc==='start') rerenderActive();
    }
  });
  document.querySelector('.admin').addEventListener('click',onAct);

  $('#btnPreview').addEventListener('click',doPreview);
  $('#btnDownload').addEventListener('click',doDownload);
  $('#btnPublish').addEventListener('click',doPublish);
  window.addEventListener('beforeunload',e=>{ if(state.dirty){ e.preventDefault(); e.returnValue=''; } });
}

function rerenderActive(){
  const tab=document.querySelector('.tab.active').dataset.tab;
  if(tab==='tree')renderTree();
  else if(tab==='results')renderResults();
}

function onField(e){
  const d=e.target.dataset; if(!d.scope) return;
  const v=e.target.value;
  switch(d.scope){
    case 'meta': state.routing.meta[d.field]=v; markDirty(); break;
    case 'start': state.routing.start=v; markDirty(); break;
    case 'q': state.routing.questions[d.id][d.field]=v; markDirty(); break;
    case 'qopt': state.routing.questions[d.id].options[+d.idx][d.field]=v; markDirty(); break;
    case 'res': state.routing.results[d.id][d.field]=v; markDirty(); break;
    case 'resep': state.routing.results[d.id].episodes[+d.idx][d.field]=v; markDirty(); break;
    case 'ep': { const ep=epByNum(d.num); if(ep)ep[d.field]=v; markDirty(); break; }
    case 'gh': state.gh[d.field]=v; saveGh(); break;
  }
}

function onAct(e){
  const b=e.target.closest('[data-act]'); if(!b) return;
  const a=b.dataset.act, id=b.dataset.id, idx=+b.dataset.idx;
  const R=state.routing;
  if(a==='addQ'){
    const nid='q_'+Math.random().toString(36).slice(2,7);
    R.questions[nid]={title:'新しい質問',options:[{label:'選択肢1',next:''}]};
    renderTree();
  }else if(a==='delQ'){
    if(!confirm('この質問を削除しますか？')) return;
    delete R.questions[id];
    Object.values(R.questions).forEach(q=>(q.options||[]).forEach(o=>{ if(o.next===id)o.next=''; }));
    if(R.start===id) R.start=Object.keys(R.questions)[0]||'';
    renderTree();
  }else if(a==='addOpt'){
    R.questions[id].options.push({label:'新しい選択肢',next:''}); renderTree();
  }else if(a==='delOpt'){
    R.questions[id].options.splice(idx,1); renderTree();
  }else if(a==='addRes'){
    let key=prompt('結果画面のID（英数字。例: marketing）を入力してください','');
    if(!key) return; key=key.trim().replace(/[^a-zA-Z0-9_]/g,'');
    if(!key){alert('英数字で入力してください');return;}
    if(R.results[key]){alert('そのIDは既に存在します');return;}
    R.results[key]={category:'新しいカテゴリ',lead:'',episodes:[]};
    renderResults(); renderTree();
  }else if(a==='delRes'){
    if(!confirm('この結果画面を削除しますか？（この結果に繋がる選択肢の遷移先は空になります）')) return;
    delete R.results[id];
    Object.values(R.questions).forEach(q=>(q.options||[]).forEach(o=>{ if(o.next==='result:'+id)o.next=''; }));
    renderResults(); renderTree();
  }else if(a==='addResEp'){
    const first=epList()[0]; R.results[id].episodes.push({number:first?first.number:'',reason:''}); renderResults();
  }else if(a==='delResEp'){
    R.results[id].episodes.splice(idx,1); renderResults();
  }else if(a==='epUp'||a==='epDown'){
    const arr=R.results[id].episodes; const j=a==='epUp'?idx-1:idx+1;
    if(j<0||j>=arr.length) return; [arr[idx],arr[j]]=[arr[j],arr[idx]]; renderResults();
  }else if(a==='addEp'){
    let n=prompt('エピソード番号を入力してください（例: 129）',''); if(!n) return; n=n.trim();
    if(epByNum(n)){alert('その番号は既に存在します');return;}
    state.episodes.episodes.push({number:n,title:'新しいエピソード',desc:'',duration:'',spotify:''});
    renderEpisodes(n);
  }
  markDirty();
}

/* ================= toolbar actions ================= */
function doPreview(){
  localStorage.setItem('taiken_preview_routing',JSON.stringify(state.routing));
  localStorage.setItem('taiken_preview_episodes',JSON.stringify(state.episodes));
  window.open('onboarding.html?preview=1','_blank');
  setStatus('プレビューを別タブで開きました（未公開の下書き）');
}
function doDownload(){
  dl('routing.json',JSON.stringify(state.routing,null,2));
  setTimeout(()=>dl('episodes.json',JSON.stringify(state.episodes,null,2)),300);
  setStatus('routing.json と episodes.json を保存しました');
}
function dl(name,text){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));
  a.download=name; a.click(); URL.revokeObjectURL(a.href);
}

function utf8ToB64(str){
  const bytes=new TextEncoder().encode(str); let bin='';
  const chunk=0x8000;
  for(let i=0;i<bytes.length;i+=chunk) bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+chunk));
  return btoa(bin);
}
function ghHeaders(){ return {'Authorization':'Bearer '+state.gh.token,'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}; }

async function doPublish(){
  const {owner,repo,token}=state.gh; const branch=state.gh.branch||'main';
  if(!owner||!repo||!token){
    document.querySelector('.tab[data-tab="publish"]').click();
    setStatus('公開設定（owner / repo / token）を入力してください',true); return;
  }
  if(!confirm('現在の内容をサイトに公開します。よろしいですか？')) return;
  $('#btnPublish').disabled=true;
  try{
    setStatus('公開中… routing.json');
    await putFile(owner,repo,branch,'data/routing.json',JSON.stringify(state.routing,null,2));
    setStatus('公開中… episodes.json');
    await putFile(owner,repo,branch,'data/episodes.json',JSON.stringify(state.episodes,null,2));
    state.dirty=false;
    setStatus('✅ 公開しました。1分ほどでサイトに反映されます。');
  }catch(err){
    setStatus('❌ 公開失敗: '+err.message,true);
  }finally{ $('#btnPublish').disabled=false; }
}
async function putFile(owner,repo,branch,path,content){
  const base=`https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
  let sha;
  const g=await fetch(base+'?ref='+encodeURIComponent(branch),{headers:ghHeaders()});
  if(g.status===200){ sha=(await g.json()).sha; }
  else if(g.status!==404){ throw new Error('取得エラー '+g.status+'（'+((await g.json().catch(()=>({}))).message||'')+'）'); }
  const body={message:'admin: update '+path,content:utf8ToB64(content),branch};
  if(sha) body.sha=sha;
  const p=await fetch(base,{method:'PUT',headers:ghHeaders(),body:JSON.stringify(body)});
  if(!(p.status===200||p.status===201)){
    const j=await p.json().catch(()=>({}));
    throw new Error((j.message||('HTTP '+p.status))+(path?' ['+path+']':''));
  }
}
