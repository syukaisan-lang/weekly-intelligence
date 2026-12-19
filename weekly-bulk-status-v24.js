// Weekly v24: explicit per-article multi-selection; never select unseen articles.
(() => {
  const TRUSTED_STATUS_ORIGIN='human_v10';
  const DIRTY_SINCE_KEY='weekly_intelligence_dirty_since_v1';
  const selected=new Set();
  const STATUS_LABELS={new:'未处理',later:'稍后看',read:'已读',save:'保存状态',skip:'跳过'};

  function toast(text){
    let box=document.getElementById('weeklyStateToast');
    if(!box){box=document.createElement('div');box.id='weeklyStateToast';box.className='save-toast';document.body.appendChild(box);}
    box.textContent=text;box.classList.add('show');clearTimeout(box._timer);box._timer=setTimeout(()=>box.classList.remove('show'),4200);
  }

  function allRows(){return Array.isArray(data?.articles)?data.articles:[];}
  function currentRows(){
    return allRows().filter(a=>{try{return typeof visible==='function'?visible(a):true;}catch(_){return true;}});
  }
  function currentIds(){return currentRows().map(a=>String(a.id));}
  function articleFromCard(card){
    const id=card?.dataset?.bulkArticleId;if(id)return allRows().find(a=>String(a.id)===id)||null;
    const link=card?.querySelector('.article-title');if(!link)return null;
    const href=link.getAttribute('href'),title=link.textContent.trim();
    return allRows().find(a=>a.url===href)||allRows().find(a=>a.title===title)||null;
  }

  function ensureStyle(){
    if(document.getElementById('weeklyBulkStatusStyle'))return;
    const style=document.createElement('style');style.id='weeklyBulkStatusStyle';style.textContent=`
      .bulk-status-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 14px;padding:10px 12px;border:1px solid var(--border,#d9dde5);border-radius:12px;background:var(--card,#fff)}
      .bulk-card-check input{width:20px;height:20px;accent-color:var(--accent,currentColor);margin:0;cursor:pointer}
      .bulk-status-bar select{min-height:34px;border:1px solid var(--border,#d9dde5);border-radius:8px;padding:4px 28px 4px 9px;background:inherit;color:inherit}
      .bulk-status-count{min-width:72px}.bulk-status-note{flex-basis:100%}
      body.weekly-priority-mode .bulk-card-check,.bulk-card-check{display:inline-flex;align-items:center;justify-content:center;width:42px;height:42px;margin:-7px 2px -5px -7px;cursor:pointer;flex:0 0 auto}.article.bulk-selected{outline:2px solid var(--accent,#4f46e5);outline-offset:1px}
      #weeklyBulkStatusBar{grid-template-columns:auto minmax(145px,1fr) auto auto!important;background:var(--panel,#fff)}
      body.weekly-priority-mode:not(.weekly-bulk-open):not(.weekly-bulk-has-selection) #weeklyBulkStatusBar{display:none!important}
      body.weekly-bulk-has-selection #weeklyBulkStatusBar{display:grid!important;position:fixed;bottom:12px;left:50%;transform:translateX(-50%);width:min(calc(100% - 24px),820px);box-sizing:border-box;z-index:10001;margin:0;box-shadow:0 5px 24px #0003}
      body.weekly-bulk-has-selection #weeklyStickyStatus{display:none!important}
      body.weekly-bulk-has-selection{padding-bottom:160px}
      @media(max-width:700px){#weeklyBulkStatusBar{grid-template-columns:1fr 1fr!important}.bulk-status-bar .btn{min-height:40px}.bulk-status-note{font-size:11px}#weeklyBulkStatusBar select{grid-column:1/-1}#weeklyBulkStatusBar .bulk-status-count{grid-column:1/-1}body.weekly-bulk-has-selection #weeklyBulkStatusBar{bottom:max(8px,env(safe-area-inset-bottom))}}
    `;document.head.appendChild(style);
  }

  function ensureBar(){
    let bar=document.getElementById('weeklyBulkStatusBar');if(bar)return bar;
    const list=document.getElementById('articleList');if(!list)return null;
    ensureStyle();
    bar=document.createElement('div');bar.id='weeklyBulkStatusBar';bar.className='bulk-status-bar';
    bar.innerHTML=`
      <span id="bulkSelectedCount" class="pill bulk-status-count" aria-live="polite">已选 0 篇</span>
      <select id="bulkStatusTarget" aria-label="批量设定状态">
        <option value="read">设为：已读</option>
        <option value="later">设为：稍后看</option>
        <option value="skip">设为：跳过</option>
        <option value="new">设为：未处理</option>
        <option value="save">设为：保存状态</option>
      </select>
      <button id="bulkApplyStatus" class="btn" type="button">应用到已选</button>
      <button id="bulkClearSelection" class="btn secondary" type="button">取消选择</button>
      <span class="muted small bulk-status-note">逐篇勾选，可同时选择多篇。只修改已勾选的文章；未勾选的不变。“保存状态”不会批量写入 Notion。</span>
    `;
    list.insertAdjacentElement('beforebegin',bar);

    bar.querySelector('#bulkClearSelection').addEventListener('click',()=>{selected.clear();annotateCards();updateBar();});
    bar.querySelector('#bulkApplyStatus').addEventListener('click',applyBulkStatus);
    return bar;
  }

  function updateBar(prune=true){
    const bar=ensureBar();if(!bar)return;
    if(prune&&selected.size){const idSet=new Set(currentIds());for(const id of [...selected])if(!idSet.has(id))selected.delete(id);}
    const n=selected.size;
    document.body.classList.toggle('weekly-bulk-has-selection',n>0);
    bar.querySelector('#bulkSelectedCount').textContent=`已选 ${n} 篇`;
    bar.querySelector('#bulkApplyStatus').disabled=n===0;
    bar.querySelector('#bulkClearSelection').disabled=n===0;
  }

  function annotateCards(){
    document.querySelectorAll('#articleList .article').forEach(card=>{
      const a=articleFromCard(card);if(!a)return;
      const id=String(a.id);card.dataset.bulkArticleId=id;
      let label=card.querySelector('.bulk-card-check');
      if(!label){
        label=document.createElement('label');label.className='bulk-card-check';label.title='选择这篇文章';label.innerHTML='<input type="checkbox" aria-label="选择这篇文章">';
        const top=card.querySelector('.article-top');if(top)top.insertAdjacentElement('afterbegin',label);else card.insertAdjacentElement('afterbegin',label);
        label.querySelector('input').addEventListener('change',e=>{
          if(e.currentTarget.checked)selected.add(id);else selected.delete(id);
          card.classList.toggle('bulk-selected',selected.has(id));updateBar(false);
        });
      }
      const input=label.querySelector('input');input.setAttribute('aria-label',`选择文章：${a.title||id}`);input.checked=selected.has(id);card.classList.toggle('bulk-selected',selected.has(id));
    });
  }

  function markDirty(now){
    if(!localStorage.getItem(DIRTY_SINCE_KEY))localStorage.setItem(DIRTY_SINCE_KEY,String(now));
    const cloud=document.getElementById('weeklyCloudStatus');if(cloud)cloud.textContent='本机已自动保存 · 建议每周备份一次';
  }

  function applyBulkStatus(){
    const ids=currentIds().filter(id=>selected.has(id));if(ids.length!==selected.size){updateBar();annotateCards();toast('当前视图已变化，请确认剩余已勾选文章后再应用。');return;}if(!ids.length)return;
    const bar=ensureBar(),target=bar?.querySelector('#bulkStatusTarget')?.value||'read',label=STATUS_LABELS[target]||target;
    if(ids.length>=25&&!confirm(`把当前选中的 ${ids.length} 篇文章批量设为“${label}”？`))return;
    const now=Date.now();
    for(const id of ids){
      const cur=state?.[id]&&typeof state[id]==='object'?state[id]:{status:'new',feedback:null};
      cur.status=target;cur.status_origin=TRUSTED_STATUS_ORIGIN;cur.status_action='status';cur.status_updated_at=now;cur.updated_at=Math.max(Number(cur.updated_at||0),now);state[id]=cur;
    }
    if(typeof save==='function')save();markDirty(now);selected.clear();
    window.weeklyMobilePerformanceV18?.resetLimit?.();
    window.weeklyReadingTimeV21?.invalidate?.();
    if(typeof rebuildPrefs==='function')rebuildPrefs();
    if(typeof render==='function')render();else if(typeof renderArticles==='function')renderArticles();
    if(typeof updateProgressTabs==='function')updateProgressTabs();
    toast(`已将 ${ids.length} 篇文章设为“${label}”。`);
  }

  function clearOnViewChange(){selected.clear();setTimeout(()=>{annotateCards();updateBar();},0);}
  ['gradeFilter','statusFilter','sourceFilter'].forEach(id=>document.getElementById(id)?.addEventListener('change',clearOnViewChange,{capture:true}));
  document.querySelectorAll('[data-progress]').forEach(btn=>btn.addEventListener('click',clearOnViewChange,{capture:true}));

  if(typeof renderArticles==='function'){
    const previousRender=renderArticles;
    renderArticles=function(){const out=previousRender();updateBar();annotateCards();return out;};
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{ensureBar();updateBar();annotateCards();});
  else {ensureBar();updateBar();annotateCards();}

  window.weeklyBulkStatusV24={currentRows,selected,updateBar};
})();
