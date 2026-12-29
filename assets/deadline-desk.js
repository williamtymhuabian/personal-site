(() => {
  'use strict';
  const {ccfCatalog:catalog,venueDeadlines:reference}=JSON.parse(document.querySelector('#site-data').textContent),model=window.DeadlineModel;
  const venues=new Map(catalog.venues.map(v=>[v.id,v])),ids=new Set(venues.keys()),key='william-deadline-notebook-v1';
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const category=record=>catalog.categories.find(c=>c.id===venues.get(record.venueId)?.categoryId)?.name||(record.personal?'自定义场所':'目录外场所');
  const names={soon:'临近截止',open:'尚未截止',expired:'已截止',pending:'日期待核对',rolling:'常规投稿 / 查指南',done:'已完成'};
  const remaining=ms=>{const total=Math.max(0,Math.floor(ms/60000)),days=Math.floor(total/1440),hours=Math.floor(total%1440/60),minutes=total%60;return (days?days+' 天 ':'')+hours+' 小时 '+minutes+' 分';};
  const beijing=ms=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(ms);
  function deadlineTime(record,time){
    if(model.dateOnly(record)){
      return `<p class="ddl-time"><strong>${esc(record.localDateTime)}</strong> · 官网仅公布日期</p>`;
    }
    if(Number.isFinite(time)){
      const zone=model.zones.find(z=>z[0]===record.zone)[1];
      return `<p class="ddl-time">${esc(record.localDateTime.replace('T',' '))} · ${esc(zone)}<br><strong>北京时间 ${esc(beijing(time))}</strong></p>`;
    }
    const description=record.mode==='rolling'?'常规稿件按作者指南准备，专刊另查 CFP。':'未录入确定日期，请到官网核对。';
    return `<p class="ddl-time">${description}</p>`;
  }
  let controller,timer,api=null;
  function read(){const raw=localStorage.getItem(key);return raw?model.parseBackup(raw,ids):[];}
  const primary=id=>reference.records.find(r=>r.venueId===id&&r.mode==='rolling')||
    reference.records.filter(r=>r.venueId===id&&r.mode==='deadline'&&model.state(r)!=='expired').sort((a,b)=>model.compare(a,b))[0];
  function officialLink(id){const row=primary(id);return row?`<a href="${esc(row.sourceUrl)}" target="_blank" rel="noopener noreferrer">官网 / 征稿指南 ↗</a>`:'';}
  function markup(){return `<section class="ddl-notebook" id="deadline-notebook" aria-labelledby="ddl-heading"><div class="ddl-heading"><div><p class="tiny-label">DEADLINES / NOTES / NEXT STEPS</p><h2 id="ddl-heading">DDL · 投稿记事本</h2></div><button class="primary-link" type="button" data-ddl-new>＋ 新增记事</button></div><p class="ddl-intro">按时间梳理投稿、专刊和个人计划，点击事项名称或官网按钮核对原文。参考数据最近更新 ${esc(reference.checkedAt)}。每条事项附有核对日期。官网只公布日期时，卡片按原日期展示。</p><div class="ddl-shortcuts"><a href="#/notebook?type=journal&year=2027">2027期刊截稿</a><a href="#/notebook?type=conference&year=2027">2027会议截稿</a><a href="#/notebook?type=journal&scope=rolling">常规期刊投稿</a><a href="#/post/submission-guide-2027">选刊与准备建议</a></div><div class="ddl-tools"><label>查找事项<input id="ddl-search" type="search" maxlength="100" placeholder="会议、期刊或备注"></label><label>方向<select id="ddl-category"><option value="">全部计算机方向</option>${catalog.categories.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}<option value="custom">目录外与自定义场所</option></select></label><label>范围<select id="ddl-scope"><option value="active">当前关注</option><option value="rolling">常规投稿指南</option><option value="mine">我的记事</option><option value="all">全部参考与记事</option><option value="expired">已截止</option><option value="done">已完成</option></select></label><label>截止年份<select id="ddl-year"><option value="">全部年份</option></select></label><label>类型<select id="ddl-type"><option value="">期刊与会议</option><option value="conference">会议</option><option value="journal">期刊</option></select></label></div><div class="folio-actions" data-exact-venue hidden></div><section class="ddl-months" aria-label="按月份筛选" hidden></section><p id="ddl-status" class="ddl-status" role="status"></p><p id="ddl-count" class="ddl-count" role="status"></p><div id="ddl-cards" class="ddl-cards"></div><div class="ddl-pagination"><button type="button" data-ddl-page="prev">上一页</button><span id="ddl-page"></span><button type="button" data-ddl-page="next">下一页</button></div><div class="ddl-backup"><button type="button" class="text-link" data-ddl-export>导出我的记事 JSON ↓</button><button type="button" class="text-link" data-ddl-import>导入备份 ↑</button><input id="ddl-import-file" type="file" accept=".json,application/json" hidden><button type="button" class="text-link" data-ddl-calendar>导出我的 DDL 日历 ↓</button></div><p class="ddl-footnote">个人记录仅保存在本浏览器，可导出备份；清理浏览器数据会清除记录。日历提醒需导入日历应用并启用通知，网页不会在后台推送。期刊常规投稿与专刊截止分别记录，个人计划不代表官方 DDL。</p><dialog id="ddl-dialog" class="ddl-dialog" aria-labelledby="ddl-dialog-heading"><div class="ddl-heading"><h2 id="ddl-dialog-heading">新增投稿记事</h2><button type="button" class="icon-button" data-ddl-close aria-label="关闭记事编辑">×</button></div><form id="ddl-form"><label>期刊或会议<select id="ddl-venue"><option value="">自定义场所（目录外也可记录）</option>${catalog.venues.map(v=>`<option value="${v.id}">${esc(v.abbr||v.name)} · ${v.type==='journal'?'期刊':'会议'} · ${v.rank}</option>`).join('')}</select></label><label>事项名称（含年份、轮次或专刊名）<input id="ddl-title" maxlength="160" required placeholder="如：SIGMOD 2027 第四轮正稿"></label><div class="ddl-form-grid"><label>类型<select id="ddl-edit-type"><option value="conference">会议</option><option value="journal">期刊</option></select></label><label>事项性质<select id="ddl-mode"><option value="deadline">投稿 / 专刊截止</option><option value="pending">日期待核对</option><option value="rolling">常规投稿 / 查指南</option><option value="plan">个人准备计划</option></select></label></div><div id="ddl-date-fields" class="ddl-form-grid"><label>官网所用日期<input id="ddl-date" type="date" min="2000-01-01" max="2099-12-31"></label><label>官网所用时间<input id="ddl-time" type="time" step="1"></label><label>当日时区<select id="ddl-zone">${model.zones.map(z=>`<option value="${z[0]}">${esc(z[1])}</option>`).join('')}<option value="">官网仅公布日期</option></select></label></div><p id="ddl-time-preview" class="ddl-time-preview"></p><label>对应官网 / 征稿来源<input id="ddl-source" type="url" required maxlength="1000" placeholder="https://"></label><label>记事与前置要求<textarea id="ddl-note" maxlength="2000" placeholder="摘要注册、目标专刊、实验计划、共同作者确认事项……"></textarea></label><div class="ddl-form-grid"><label>日历提醒<select id="ddl-reminder"><option value="3">提前 3 天</option><option value="7">提前 7 天</option><option value="1">提前 1 天</option><option value="0">不添加提醒</option></select></label><label class="ddl-completed"><input type="checkbox" id="ddl-done">这项已完成</label></div><p id="ddl-form-status" role="status"></p><div class="hero-actions"><button type="submit" class="primary-link">保存记事</button><button type="button" class="text-link" data-ddl-close>取消</button></div></form></dialog></section>`;}
  function mount(root,query=new URLSearchParams()){
    if(!root.querySelector('#deadline-notebook'))return;
    controller=new AbortController();const signal=controller.signal,$=s=>root.querySelector(s),on=(el,event,fn)=>el.addEventListener(event,fn,{signal});
    let exact=venues.get(query.get('venue')),day='',calendarYear='';
    let records=[],page=0,month=0,editing=null,deleted=null;const pageSize=6;
    const status=message=>$('#ddl-status').textContent=message;
    try{records=read();}catch{status('未能读取本机记事，原存储未清除。可以先导入已有备份。');}
    const save=()=>{try{localStorage.setItem(key,JSON.stringify({schema:'william-deadlines-v1',records}));return true;}catch{return false;}};
    const rows=()=>{const replaced=new Set(records.map(r=>r.seedId));return [...reference.records.filter(r=>!replaced.has(r.id)).map(r=>({...r,personal:false})),...records.map(r=>({...r,personal:true}))];};
    function updateYears(){
      const selected=$('#ddl-year').value;
      const years=[...new Set(rows().map(r=>r.localDateTime.slice(0,4)).filter(Boolean))].sort();
      $('#ddl-year').innerHTML='<option value="">全部年份</option>'+years.map(year=>`<option value="${year}">${year}年</option>`).join('')+'<option value="undated">未定日期 / 常规投稿</option>';
      if(years.includes(selected)||selected==='undated')$('#ddl-year').value=selected;
    }
    const timeline=$('.ddl-months');
    function calendar(rows){
      if(!month)return '';
      const years=[...new Set(rows.map(r=>r.localDateTime.slice(0,4)))].sort();
      if(!years.includes(calendarYear))calendarYear=years[0];
      const stamp=calendarYear+'-'+String(month).padStart(2,'0')+'-';
      const offset=(new Date(stamp+'01T00:00Z').getUTCDay()+6)%7;
      const length=new Date(Date.UTC(Number(calendarYear),month,0)).getUTCDate();
      if(!rows.some(r=>r.localDateTime.startsWith(day)))day='';
      const days=Array.from({length},(_,i)=>{
        const date=stamp+String(i+1).padStart(2,'0');
        const count=rows.filter(r=>r.localDateTime.startsWith(date)).length;
        return `<button type="button" data-day="${date}" aria-pressed="${day===date}" aria-label="${date}，${count}项" ${count?'':'disabled'} style="${i===0?'grid-column:'+(offset+1):''}">${i+1}${count?`<b>${count}</b>`:''}</button>`;
      });
      return `<div class="calendar-head">${years.map(y=>`<button type="button" aria-pressed="${y===calendarYear}" data-cal-year="${y}">${y}年${month}月</button>`).join('')}<button type="button" data-day="">本月全部</button></div>
        <div class="day-grid">${[...'一二三四五六日'].map(n=>`<small>周${n}</small>`).join('')}${days.join('')}</div>`;
    }
    function byMonth(rows,year){
      const counts=model.monthCounts(rows);
      const max=Math.max(...counts);
      timeline.hidden=!max;
      if(!counts[month-1]){month=0;day='';}
      if(!max)return rows;
      const active=timeline.contains(document.activeElement)?document.activeElement.getAttribute('aria-label'):null;
      const subset=month?rows.filter(row=>Number(row.localDateTime.slice(5,7))===month):rows;
      timeline.innerHTML=`<div><strong>${year?year+'年':'全部年份'} · 月份分布</strong><button type="button" data-month="0" aria-pressed="${!month}">全部月份</button></div>
        <div class="ddl-bars">${counts.map((n,i)=>`<button type="button" data-month="${i+1}" aria-label="${i+1}月，${n}项" aria-pressed="${month===i+1}" ${n?'':'disabled'}>
          <small>${n||'·'}</small><i style="height:${Math.round(32*n/max)+2}px"></i>${i+1}月</button>`).join('')}</div>
        <small>按记录原日期统计，含不同投稿节点。点击月份筛选，未定日期的事项不计入图中。</small>${calendar(subset)}`;
      if(active)[...timeline.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')===active)?.focus({preventScroll:true});
      return month?subset.filter(r=>r.localDateTime.startsWith(day||calendarYear)):rows;
    }
    on(timeline,'click',event=>{
      const date=event.target.closest('[data-day]'),yearButton=event.target.closest('[data-cal-year]');
      if(date||yearButton){
        day=date&&day!==date.dataset.day?date.dataset.day:'';
        if(yearButton)calendarYear=yearButton.dataset.calYear;
        page=0;paint();return;
      }
      const button=event.target.closest('[data-month]');
      if(!button)return;
      const value=Number(button.dataset.month);
      day='';month=month===value?0:value;
      page=0;paint();
    });
    function meter(row,now){
      const fraction=model.windowFraction(row,now);
      if(fraction===null)return '';
      return `<div class="ddl-meter"><span>近30天 · 剩余时间</span><meter value="${fraction}" min="0" max="1" aria-label="30天内剩余时间比例"></meter></div>`;
    }
    function paint(){
      updateYears();
      const now=Date.now(),query=$('#ddl-search').value.trim().toLowerCase(),scope=$('#ddl-scope').value,field=$('#ddl-category').value,type=$('#ddl-type').value,year=$('#ddl-year').value;
      const matching=rows().filter(r=>{const state=model.state(r,now),v=venues.get(r.venueId);return (!exact||r.venueId===exact.id)&&model.matchesYear(r,year)&&(!query||[r.title,r.note,v?.name].join(' ').toLowerCase().includes(query))&&(!field||(field==='custom'?!v:v?.categoryId===field))&&(!type||r.type===type)&&(scope==='all'||scope==='rolling'&&state==='rolling'||scope==='mine'&&r.personal||scope==='expired'&&state==='expired'||scope==='done'&&state==='done'||scope==='active'&&!['expired','done'].includes(state));}).sort((a,b)=>model.compare(a,b,now));
      const filtered=byMonth(matching,year);
      page=Math.min(page,Math.max(0,Math.ceil(filtered.length/pageSize)-1));$('#ddl-count').textContent=`${filtered.length} 项匹配 · 我的记事 ${records.length} 项`;
      $('#ddl-cards').innerHTML=filtered.slice(page*pageSize,(page+1)*pageSize).map(r=>{const state=model.state(r,now),v=venues.get(r.venueId),ms=model.instant(r),count=Number.isFinite(ms)&&!['expired','done'].includes(state)?` · 剩余 ${remaining(ms-now)}`:'';return `<article class="ddl-card" data-ddl-state="${state}"><div class="ddl-card-meta"><span>${r.type==='journal'?'期刊':'会议'}${v?' · CCF '+v.rank:''}</span><span>${r.personal?'个人记事':'官网参考'}</span></div><h3><a href="${esc(r.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(r.title)} ↗</a></h3><span class="ddl-state">${names[state]}${count}</span>${meter(r,now)}${deadlineTime(r,ms)}${r.personal&&r.seedId&&reference.records.some(seed=>seed.id===r.seedId&&(seed.localDateTime!==r.localDateTime||seed.zone!==r.zone||seed.mode!==r.mode))?'<p class="ddl-update-note">官网参考日期已变更，请重新核对；你的个人记事保留原值。</p>':''}${r.mode==='plan'?'<p class="ddl-plan-label">个人计划 · 非官方截止时间</p>':''}<p class="ddl-note">${esc(r.note||'尚无备注。')}</p><p class="ddl-provenance">${esc(category(r))}${r.personal?' · 仅保存在本浏览器':' · 官网核对 '+esc(r.checkedAt)}</p><div class="ddl-card-actions"><a href="${esc(r.sourceUrl)}" target="_blank" rel="noopener noreferrer">访问官网 ↗</a>${r.personal?`<button type="button" data-ddl-edit="${r.id}">编辑记事</button><button type="button" data-ddl-done="${r.id}">${r.done?'恢复待办':'标记完成'}</button><button type="button" data-ddl-delete="${r.id}">删除</button>`:`<button type="button" data-ddl-copy="${r.id}">加入我的记事</button>`}</div></article>`;}).join('')||'<p class="ddl-empty">这里还没有匹配的事项。可以调整筛选，或新增自己的投稿记事。</p>';
      $('#ddl-page').textContent=`${filtered.length?page+1:0} / ${Math.ceil(filtered.length/pageSize)} 页`;$('[data-ddl-page="prev"]').disabled=page===0;$('[data-ddl-page="next"]').disabled=(page+1)*pageSize>=filtered.length;
    }
    function deadlineInput(){
      const mode=$('#ddl-mode').value,date=$('#ddl-date').value,zone=$('#ddl-zone').value;
      if(mode==='deadline'&&zone==='')return date;
      return ['deadline','plan'].includes(mode)?date+'T'+$('#ddl-time').value:'';
    }
    function preview(){
      const mode=$('#ddl-mode').value,dated=['deadline','plan'].includes(mode);
      const zone=$('#ddl-zone');
      zone.options[zone.options.length-1].disabled=mode!=='deadline';
      if(mode!=='deadline'&&zone.value==='')zone.value='AoE';
      const dateOnly=mode==='deadline'&&zone.value==='';
      $('#ddl-date-fields').hidden=!dated;
      $('#ddl-date').required=dated;
      $('#ddl-time').disabled=dateOnly;
      $('#ddl-time').required=dated&&!dateOnly;
      const message=$('#ddl-time-preview');
      if(dateOnly){
        message.textContent='按官网日期展示，导出日历时作为全天事件。';
        return;
      }
      const ms=model.instant({localDateTime:deadlineInput(),zone:zone.value});
      message.textContent=dated?(Number.isFinite(ms)?'换算：北京时间 '+beijing(ms)+'。请按官网当日 UTC 偏移选择时区；夏令时地区需另行核对。':'填写官网日期、时间和时区后，将在这里换算北京时间。'):'此类记录不设置数值 DDL。';
    }
    function open(record=null,venueId=''){
      editing=record;const v=venues.get(record?.venueId||venueId),source=primary(v?.id);
      $('#ddl-form').reset();$('#ddl-dialog-heading').textContent=record?'编辑投稿记事':'新增投稿记事';$('#ddl-venue').value=v?.id||'';$('#ddl-title').value=record?.title||(v?(v.abbr||v.name)+' · 投稿事项':'');$('#ddl-edit-type').value=v?.type||record?.type||'conference';$('#ddl-edit-type').disabled=!!v;$('#ddl-mode').value=record?.mode||(v?.type==='journal'?'rolling':'deadline');$('#ddl-date').value=record?.localDateTime.slice(0,10)||'';$('#ddl-time').value=record?.localDateTime.slice(11)||'';$('#ddl-zone').value=record?.zone??'AoE';$('#ddl-source').value=record?.sourceUrl||source?.sourceUrl||'';$('#ddl-note').value=record?.note||'';$('#ddl-reminder').value=record?.reminderDays??3;$('#ddl-done').checked=record?.done||false;$('#ddl-form-status').textContent='';preview();$('#ddl-dialog').showModal();$('#ddl-title').focus();
    }
    function download(filename,text,type){const blob=new Blob([text],{type}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
    on($('#ddl-form'),'submit',event=>{
      event.preventDefault();if(!editing&&records.length>=500){$('#ddl-form-status').textContent='最多保存 500 条记事，请先整理或导出备份。';return;}
      const mode=$('#ddl-mode').value,zone=$('#ddl-zone').value,record={id:editing?.id||'note-'+(crypto.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)),venueId:$('#ddl-venue').value,title:$('#ddl-title').value.trim(),type:venues.get($('#ddl-venue').value)?.type||$('#ddl-edit-type').value,mode,localDateTime:deadlineInput(),zone:['deadline','plan'].includes(mode)?zone:zone||'AoE',sourceUrl:$('#ddl-source').value.trim(),note:$('#ddl-note').value,checkedAt:'',seedId:editing?.seedId||'',done:$('#ddl-done').checked,reminderDays:Number($('#ddl-reminder').value)};
      try{model.validate(record,ids);}catch(error){$('#ddl-form-status').textContent=error.message;return;}
      records=[...records.filter(r=>r.id!==record.id),record];status(save()?'已保存到本浏览器。':'浏览器存储不可用，本次记事暂存于当前页面，请立即导出备份。');$('#ddl-dialog').close();page=0;paint();
    });
    on($('#ddl-venue'),'change',()=>{const v=venues.get($('#ddl-venue').value);$('#ddl-edit-type').disabled=!!v;if(v){$('#ddl-title').value=(v.abbr||v.name)+' · 投稿事项';$('#ddl-edit-type').value=v.type;const source=primary(v.id);$('#ddl-source').value=source?.sourceUrl||'';$('#ddl-mode').value=v.type==='journal'?'rolling':'deadline';preview();}});
    for(const id of ['ddl-mode','ddl-date','ddl-time','ddl-zone'])on($('#'+id),'input',preview);
    for(const id of ['ddl-search','ddl-scope','ddl-category','ddl-type','ddl-year'])on($('#'+id),id==='ddl-search'?'input':'change',()=>{day='';month=0;page=0;paint();});
    on(root,'click',event=>{
      const target=event.target;if(target.closest('[data-ddl-new]'))open(null,exact?.id||'');if(target.closest('[data-ddl-close]'))$('#ddl-dialog').close();
      const edit=target.closest('[data-ddl-edit]');if(edit)open(records.find(r=>r.id===edit.dataset.ddlEdit));
      const copy=target.closest('[data-ddl-copy]');if(copy){const seed=reference.records.find(r=>r.id===copy.dataset.ddlCopy);if(records.length>=500){status('最多保存 500 条记事，请先整理或备份。');return;}const r={...seed,id:'note-'+(crypto.randomUUID?.()||Date.now().toString(36)),seedId:seed.id,checkedAt:''};records.push(r);status(save()?'已加入我的记事，可继续编辑备注和提醒。':'记录暂存于当前页面，请导出备份。');paint();}
      const done=target.closest('[data-ddl-done]');if(done){const r=records.find(r=>r.id===done.dataset.ddlDone);r.done=!r.done;status(save()?'已更新完成状态。':'状态暂存于本页，请导出备份。');paint();}
      const remove=target.closest('[data-ddl-delete]');if(remove){deleted=records.find(r=>r.id===remove.dataset.ddlDelete);records=records.filter(r=>r.id!==deleted.id);const stored=save();$('#ddl-status').innerHTML=(stored?'已删除这条个人记事。':'已从本页移除，浏览器未能保存。')+' <button type="button" class="text-link" data-ddl-undo>撤销删除</button>';paint();}
      if(target.closest('[data-ddl-undo]')&&deleted){records.push(deleted);deleted=null;status(save()?'已恢复记事。':'记事已恢复到本页，请导出备份。');paint();}
      const pager=target.closest('[data-ddl-page]');if(pager){page+=pager.dataset.ddlPage==='next'?1:-1;paint();$('#ddl-count').scrollIntoView({behavior:'instant',block:'start'});}
      if(target.closest('[data-ddl-export]'))download('william-deadlines.json',JSON.stringify({schema:'william-deadlines-v1',records},null,2),'application/json;charset=utf-8');
      if(target.closest('[data-ddl-import]'))$('#ddl-import-file').click();
      if(target.closest('[data-ddl-calendar]')){if(!records.some(r=>!r.done&&(model.dateOnly(r)||Number.isFinite(model.instant(r))))){status('先添加带日期的个人记事，再导出 DDL 日历。');return;}download('william-deadlines.ics',model.calendar(records),'text/calendar;charset=utf-8');status('日历已导出。仅有日期的事项按全天事件导出，请在日历应用里核对提醒。');}
    });
    on($('#ddl-import-file'),'change',async()=>{const file=$('#ddl-import-file').files[0];if(!file)return;try{if(file.size>8*1024*1024)throw new Error('备份不能超过 8 MB。');const incoming=model.parseBackup(await file.text(),ids);if(signal.aborted)return;const merged=new Map(records.map(r=>[r.id,r]));for(const r of incoming)merged.set(r.id,r);if(merged.size>500)throw new Error('合并后超过 500 条，请先整理。');records=[...merged.values()];status(save()?`已合并 ${incoming.length} 条个人记事。`:'备份已载入本页，浏览器未能保存，请重新导出。');page=0;paint();}catch(error){if(!signal.aborted)status('导入失败，现有记事未变更：'+error.message);}finally{if(!signal.aborted)$('#ddl-import-file').value='';}});
    on(window,'focus',paint);on(window,'storage',event=>{if(event.key===key)try{records=read();paint();status('已同步本浏览器另一标签页的记事。');}catch{status('另一标签页的记事格式无法读取，保留当前页面记录。');}});
    updateYears();
    if([...$('#ddl-year').options].some(option=>option.value===query.get('year')))$('#ddl-year').value=query.get('year');
    if(query.get('scope')==='rolling')$('#ddl-scope').value='rolling';
    if(['journal','conference'].includes(query.get('type')))$('#ddl-type').value=query.get('type');
    if(catalog.categories.some(c=>c.id===query.get('category')))$('#ddl-category').value=query.get('category');
    if(exact){
      const filter=$('[data-exact-venue]');
      filter.hidden=false;
      filter.innerHTML=`<strong>仅看${esc(exact.abbr||exact.name)}</strong><a href="#/notebook">取消限定 ×</a>`;
      $('#ddl-scope').value='all';
    }
    api={openVenue:id=>open(null,id)};paint();timer=setInterval(paint,60000);
  }
  function pageMarkup(){return `<section class="page-header"><p class="eyebrow">DEADLINES / MY NOTEBOOK</p><h1>DDL 记事本</h1><p>把投稿截止、专刊事项和自己的准备计划放在一处，按时间逐项推进。</p><a class="text-link" href="#/venues">浏览 CCF 期刊与会议目录 ↗</a></section>${markup()}`;}
  window.DeadlineDesk={markup,pageMarkup,mount,officialLink,openVenue:id=>api?.openVenue(id),unmount(){controller?.abort();controller=null;clearInterval(timer);api=null;document.querySelector('#ddl-dialog')?.close();}};
})();
