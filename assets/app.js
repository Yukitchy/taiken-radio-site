/* Shared logic for the onboarding quiz and the result page.
   Both pages are driven entirely by data/routing.json + data/episodes.json,
   which the admin (admin.html) edits and publishes. */

const DATA = (async function loadData(){
  // Preview mode: the admin can save an unpublished draft to localStorage and
  // open the pages with ?preview=1 to see changes before publishing.
  const isPreview = new URLSearchParams(location.search).get('preview') === '1';
  if(isPreview){
    try{
      const r = JSON.parse(localStorage.getItem('taiken_preview_routing'));
      const e = JSON.parse(localStorage.getItem('taiken_preview_episodes')) || {episodes:[]};
      if(r){
        const byNum={}; (e.episodes||[]).forEach(x=>byNum[String(x.number)]=x);
        return { routing:r, episodesByNumber:byNum, preview:true };
      }
    }catch(_){}
  }
  const bust = 'v=' + Date.now();
  const [routing, eps] = await Promise.all([
    fetch('data/routing.json?'+bust).then(r=>r.json()),
    fetch('data/episodes.json?'+bust).then(r=>r.json()).catch(()=>({episodes:[]}))
  ]);
  const byNum = {};
  (eps.episodes||[]).forEach(e=> byNum[String(e.number)] = e);
  return { routing, episodesByNumber: byNum };
})();

function applyMeta(m){
  if(!m) return;
  const set=(id,val)=>{const el=document.getElementById(id); if(el&&val!=null)el.textContent=val;};
  set('brandEmoji', m.brandEmoji);
  set('diagTitle', m.diagnosisTitle);
  set('heroTitle', m.heroTitle);
  set('heroSubtitle', m.heroSubtitle);
  document.querySelectorAll('#showName').forEach(el=>{ if(m.showName)el.textContent=m.showName; });
}

/* ---------------- Quiz ---------------- */
const Quiz = {
  async init(){
    const { routing } = await DATA;
    this.cfg = routing;
    applyMeta(routing.meta);
    this.maxDepth = this._depth(routing.start);
    this.history = [];
    this.current = routing.start;
    this.render();
  },
  _depth(qid, seen){
    seen = seen || new Set();
    if(seen.has(qid)) return 0;
    seen.add(qid);
    const q = this.cfg.questions[qid];
    if(!q) return 0;
    let max = 0;
    (q.options||[]).forEach(o=>{
      if(o.next && !o.next.startsWith('result:')){
        max = Math.max(max, this._depth(o.next, new Set(seen)));
      }
    });
    return 1 + max;
  },
  render(){
    const q = this.cfg.questions[this.current];
    const root = document.getElementById('quiz');
    if(!q){ root.innerHTML = '<p class="center muted">質問が見つかりませんでした。</p>'; return; }

    const answered = this.history.length;
    const frac = this.maxDepth>0 ? (answered + 0.5)/this.maxDepth : 0.5;
    document.getElementById('progressBar').style.width = Math.min(100, Math.round(frac*100)) + '%';

    const opts = (q.options||[]).map((o,i)=>
      `<button class="option" data-i="${i}">${escapeHtml(o.label)}</button>`).join('');
    root.innerHTML =
      `<h2 class="q-title">${escapeHtml(q.title||'')}</h2>
       <div class="options">${opts}</div>
       <div class="q-foot">${ this.history.length ? '<button class="btn btn-ghost" id="backBtn">‹ 戻る</button>' : '' }</div>`;

    root.querySelectorAll('.option').forEach(btn=>{
      btn.addEventListener('click',()=> this.choose(q.options[+btn.dataset.i]));
    });
    const back = document.getElementById('backBtn');
    if(back) back.addEventListener('click',()=> this.back());
    window.scrollTo({top:0,behavior:'smooth'});
  },
  choose(opt){
    if(!opt || !opt.next) return;
    if(opt.next.startsWith('result:')){
      const outcome = opt.next.slice('result:'.length);
      document.getElementById('progressBar').style.width='100%';
      location.href = 'result.html?outcome=' + encodeURIComponent(outcome);
      return;
    }
    this.history.push(this.current);
    this.current = opt.next;
    this.render();
  },
  back(){
    if(!this.history.length) return;
    this.current = this.history.pop();
    this.render();
  }
};

/* ---------------- Result ---------------- */
const Result = {
  async init(){
    const { routing, episodesByNumber } = await DATA;
    applyMeta(routing.meta);
    const meta = routing.meta||{};
    const params = new URLSearchParams(location.search);
    const key = params.get('outcome');
    const res = routing.results && routing.results[key];
    const root = document.getElementById('result');

    if(!res){
      root.innerHTML =
        `<div class="result-top"><h1>結果が見つかりませんでした</h1>
         <p>もう一度診断をお試しください。</p></div>
         <div class="center"><a class="btn btn-primary" href="onboarding.html">診断をやり直す</a></div>`;
      return;
    }

    const cards = (res.episodes||[]).map(ref=>{
      const ep = episodesByNumber[String(ref.number)] || {};
      const title = ep.title || ('#'+ref.number);
      const reason = ref.reason || ep.desc || '';
      const listenUrl = ep.spotify || meta.showSpotifyUrl || '#';
      const duration = ep.duration ? `<p class="ep-meta">再生時間: ${escapeHtml(ep.duration)}</p>` : '';
      return `
        <div class="ep-card">
          <div class="ep-icon">🎧</div>
          <div class="ep-body">
            <div class="ep-title">#${escapeHtml(ref.number)}_${escapeHtml(title)}</div>
            <div class="ep-tags"><span class="tag rec">おすすめ</span><span class="tag">#${escapeHtml(ref.number)}</span></div>
            ${reason ? `<p class="ep-reason">${escapeHtml(reason)}</p>` : ''}
            ${duration}
            <a class="btn btn-cta" href="${escapeAttr(listenUrl)}" target="_blank" rel="noopener">おすすめのエピソードを聴いてみる &nbsp;🎧</a>
            <p class="ep-listen-note">Spotifyで聴く</p>
          </div>
        </div>`;
    }).join('');

    root.innerHTML = `
      <div class="result-top">
        <div class="result-check">✓</div>
        <h1>🎉 診断完了！</h1>
        <p>あなたの状況に基づいて、おすすめの回をご案内します</p>
      </div>
      <div class="category-banner">
        <div class="cat">${escapeHtml(res.category||'')}</div>
        ${res.lead ? `<div class="lead">${escapeHtml(res.lead)}</div>` : ''}
      </div>
      <div class="section-head">
        <span class="pill">🎧 おすすめ</span>
        <h2>おすすめポッドキャストエピソード</h2>
      </div>
      <p class="section-sub">あなたの状況に最適なエピソードをピックアップしました</p>
      ${cards}
      <div class="center" style="margin-top:26px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
        <a class="btn btn-ghost" href="onboarding.html">‹ もう一度診断する</a>
        <a class="btn btn-primary" href="index.html">ホームに戻る</a>
      </div>`;
    window.scrollTo({top:0});
  }
};

/* ---------------- utils ---------------- */
function escapeHtml(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function escapeAttr(s){return escapeHtml(s);}
