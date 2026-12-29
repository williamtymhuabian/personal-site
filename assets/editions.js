(() => {
  'use strict';
  const data=JSON.parse(document.querySelector('#site-data').textContent);
  const {profile,journeys,posts,projects,publicCertificates}=data;
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const medals=publicCertificates.flatMap(group=>group.items.flatMap((item,index)=>
    item.kind==='medal'?[{item,index,award:profile.awards.find(a=>a.id===group.awardId)}]:[]));
  const won=profile.awards.filter(a=>a.kind==='award');
  const years=[...new Set([...won.map(a=>a.year),...projects.map(p=>p.year),...posts.map(p=>p.date.slice(0,4)),
    ...journeys.flatMap(s=>s.events.map(e=>e.year)),...profile.educationHistory.map(e=>e.start.slice(0,4))])]
    .filter(y=>/^20\d\d$/.test(y)).sort();
  const link=(url,title)=>`<a class="folio-link" href="${esc(url)}">${esc(title)} ↗</a>`;
  const online=location.protocol!=='file:';
  const postLink=slug=>online&&data.permalinks.includes(slug)?'./posts/'+slug+'/':'#/post/'+slug;
  const projectLink=id=>online&&Object.hasOwn(data.projectPages,id)?'./projects/'+data.projectPages[id]+'/':'#/project/'+id;
  const cityLink=s=>'#/journeys?view=travel&city='+s.id;
  const cityYear=(s,y)=>s.events.some(e=>e.year===y);
  const yearLink=y=>'#/year?year='+y;
  const education=y=>profile.educationHistory.flatMap(e=>[
    e.start.startsWith(y)&&e.start+' · '+e.school+e.degree+'入学',
    e.end?.startsWith(y)&&e.end+' · '+e.school+e.degree+'毕业'
  ]).filter(Boolean).sort();
  const yearInfo=y=>({
    awards:won.filter(a=>a.year===y), cities:journeys.filter(s=>cityYear(s,y)),
    works:projects.filter(p=>p.year===y), notes:posts.filter(p=>p.date.startsWith(y))
  });
  function timeline(){
    return `<section class="milestones" id="milestones"><p class="folio-kicker">FIELD NOTES / ${years[0]} — ${years.at(-1)}</p>
      <h2>成长时间线</h2><ol>${years.map(y=>{
        const {awards,cities,works,notes}=yearInfo(y);
        const highlight=education(y).concat(awards.slice(0,1).map(a=>a.title+' · '+a.prize),works.slice(0,1).map(p=>p.title));
        return `<li><a href="${yearLink(y)}"><b>${y}</b><span>${esc(highlight.join(' / ')||'手记与足迹')}
          <small>${awards.length}项获奖 · ${works.length}个项目 · ${cities.length}座有年份记录的城市 · ${notes.length}篇手记</small></span><i>↗</i></a></li>`;
      }).join('')}</ol></section>`;
  }
  function shelf(list=medals){
    if(!list.length)return '';
    return `<div class="medal-case"><div class="folio-label">奖牌陈列 <small>点击查看公开副本</small></div>
      <div>${list.map(({item,index,award})=>`<button type="button" class="honor-image-open" data-public-proof="${award.id}" data-proof-index="${index}">
        <img src="./${esc(item.image)}" alt="${esc(item.alt)}" loading="lazy">
        <span>${esc(award.title)}</span><strong>${esc(award.prize)}</strong></button>`).join('')}</div></div>`;
  }
  function distribution(){
    const counts=years.map(y=>yearInfo(y).awards.length);
    return `<section class="year-band" aria-label="各年竞赛获奖分布"><div class="folio-label">按年回看 <small>晋级赛事按一项计</small></div>
      <div>${years.map((y,i)=>`<a href="${yearLink(y)}">${y}<i style="--share:${100*counts[i]/Math.max(...counts,1)}%"></i>${counts[i]}项</a>`).join('')}</div></section>`;
  }
  const section=(title,links)=>links.length?`<section class="year-list"><h2>${title}</h2>${links.join('')}</section>`:'';
  function annual(query){
    const y=years.includes(query.get('year'))?query.get('year'):years.at(-1);
    const {awards,cities,works,notes}=yearInfo(y);
    return `<header class="page-header"><p class="eyebrow">YEAR IN REVIEW</p><h1>${y}年度回顾</h1>
      <p>${education(y).map(esc).join(' · ')}</p></header><nav class="filter-bar" aria-label="选择回顾年份">${years.map(year=>`<a class="filter ${year===y?'active':''}" href="${yearLink(year)}">${year}</a>`).join('')}</nav>
      <div class="folio-stats">${[[awards,'项竞赛获奖'],[cities,'座城市'],[works,'个项目'],[notes,'篇手记']].map(([a,label])=>`<span><b>${a.length}</b>${label}</span>`).join('')}</div>
      <p class="folio-hint">只统计明确标有年份的公开记录，同一赛事的晋级奖项合并计算。</p>
      ${shelf(medals.filter(m=>m.award.year===y))}
      ${section('到访城市',cities.map(s=>link(cityLink(s),s.city+' · '+s.events.filter(e=>e.year===y).length+'条记录')))}
      ${section('代表作品',works.filter(p=>Object.hasOwn(data.projectPages,p.id)).map(p=>link(projectLink(p.id),p.title)))}
      ${section('竞赛获奖',awards.map(a=>link('#/awards?record='+a.id,a.title+' · '+a.prize)))}
      ${section('精选手记',notes.filter(p=>data.permalinks.includes(p.slug)).sort((a,b)=>b.date.localeCompare(a.date)).map(p=>link(postLink(p.slug),p.date.slice(5)+'　'+p.title)))}
      <div class="folio-actions">${link('#/about?section=milestones','成长时间线')}${link('#/journeys','全部城市')}</div>`;
  }
  const cases={
    'pickgo-lab':[
      ['怎样看懂演示','先看底盘和机械臂在浏览器里的搬运仿真，再打开摄像头手记，对照RGB近景、合成测试流和测距界面。'],
      ['从像素读出距离','RGB画面上的点击位置对应配准后的深度图。取邻域内有效深度的中位数，得到沿相机光轴的距离。'],
      ['结果的边界','单点深度不能直接当作机械臂坐标。实机连通也不能代替精度标定。']
    ],
    paper2podium:[
      ['两套讲法','科研汇报先交代问题、方法和证据。竞赛路演先展示使用场景，再讲方案和实现。'],
      ['从哪里开始','准备一篇有权使用的论文和对应图表，按仓库说明选择科研或竞赛模板，再逐页校对图表来源和讲稿。'],
      ['示例说明','TravelUAV仅作为排版样例，论文与图表成果归原作者。']
    ],
    'field-notes':[
      ['从文章到网页','在content目录写Markdown，用node build.mjs生成页面与订阅源。'],
      ['本地查看','在仓库目录运行node build.mjs --serve，按终端提示打开预览地址。发布之前检查公开文件与图片。']
    ]
  };
  function detail(id,preview,actions){
    const p=projects.find(p=>p.id===id);
    if(!p)return '';
    document.title=p.title+' — '+profile.name;
    const links=[p.repoUrl&&link(p.repoUrl,'代码仓库'),p.demoUrl&&link(p.demoUrl,'在线访问'),p.articleSlug&&link(postLink(p.articleSlug),'项目手记')];
    const records=p.awardIds.map(k=>won.find(a=>a.id===k)).filter(Boolean);
    const related=id==='pickgo-lab'?['pickgo-lab','pickgo-lab-camera']:p.articleSlug?[p.articleSlug]:[];
    return `<div class="case-page">${link('#/projects','全部项目')}<header class="page-header"><p class="eyebrow">${esc(p.year)} / ${esc(p.type)}</p>
      <h1>${esc(p.title)}</h1><p>${esc(p.description)}</p></header><div class="folio-actions">${links.filter(Boolean).join('')}</div>
      ${preview(p)}<div class="case-status"><small>项目记录 · ${esc(p.year)}</small><strong>${esc(p.status)}</strong>
      <div class="project-tags">${p.tags.map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</div></div>
      ${(cases[id]||[]).map(([title,copy])=>`<h2>${title}</h2><p>${copy}</p>`).join('')}
      ${section('相关比赛',records.map(a=>link('#/awards?record='+a.id,a.title+' · '+a.prize)))}
      ${section('开发手记',related.map(slug=>posts.find(p=>p.slug===slug)).filter(Boolean).map(p=>link(postLink(p.slug),p.date+' · '+p.title)))}
      ${actions('project:'+id)}</div>`;
  }
  function album(){
    const photos=journeys.flatMap(s=>s.events.flatMap(e=>e.photos.map(p=>({s,p}))));
    const memories=journeys.flatMap(s=>s.events.map(e=>({s,e,proof:publicCertificates.find(g=>g.awardId===e.awardId)}))).filter(r=>r.proof);
    return `<section class="album" id="city-album"><p class="folio-kicker">POSTCARDS / ${journeys.length} CITIES</p><h2>沿途纪念册</h2>
      <p class="folio-hint">点击一件纪念物，回到它所在的城市，看看那一站的故事。</p>
      <div class="album-grid">${photos.map(({s,p})=>`<a href="${cityLink(s)}"><img src="./${esc(p.image)}" alt="${esc(p.alt)}" loading="lazy">${esc(s.city)} · ${esc(p.caption)}</a>`).join('')}
      ${memories.map(({s,e,proof})=>{const item=proof.items.find(i=>i.kind==='medal')||proof.items[0];return `<a href="${cityLink(s)}"><img src="./${esc(item.image)}" alt="${esc(item.alt)}" loading="lazy"><strong>${esc(s.city)} · ${esc(e.year)}</strong><span>${esc(e.title)}</span></a>`;}).join('')}</div>
      ${section('旅行与探访',journeys.filter(s=>s.events.some(e=>e.kind==='travel')).map(s=>link(cityLink(s),s.city+' · '+s.events.find(e=>e.kind==='travel').title)))}
      ${link(postLink('reading-history'),'历史随笔 · 读历史时，先把事实与解释分开')}</section>`;
  }
  const tracks=[
    ['agents','AI Agent共读','从工具循环到协作评估',data.books.find(b=>b.id==='ai-agents-in-depth')?.chapters.map(c=>c.postSlug)||[]],
    ['build','从代码到作品','开源工具与机器人实践',['first-push','paper2podium','pickgo-lab','pickgo-lab-camera']],
    ['algorithms','算法与实验','从边界条件到路径规划',['binary-search','embodied-sandbox']],
    ['notes','阅读与写作','从历史阅读到投稿准备',['hello-world','reading-history','submission-guide-2027']]
  ];
  const progressKey='william-reading-checks-v1';
  const checked=new Set();
  try{
    const saved=JSON.parse(localStorage.getItem(progressKey)||'[]');
    if(Array.isArray(saved))for(const slug of saved)if(posts.some(p=>p.slug===slug))checked.add(slug);
  }catch{}
  function series(query){
    const id=query.get('series');
    const current=tracks.find(t=>t[0]===id);
    if(!current)return `<section class="track-grid" aria-label="精选专题">${tracks.map(([key,title,note,ids],i)=>`<a href="#/posts?series=${key}">
      <small>专题0${i+1} · 已读${ids.filter(s=>checked.has(s)).length}/${ids.length}篇</small><strong>${title} ↗</strong><span>${note}</span></a>`).join('')}</section>`;
    const items=current[3].map(slug=>posts.find(p=>p.slug===slug)).filter(Boolean);
    return `<section class="series-page">${link('#/posts','全部手记与专题')}<header class="page-header"><p class="eyebrow">READING SERIES</p>
      <h1>${current[1]}</h1><p>${current[2]}。阅读进度由你勾选，只保存在本浏览器。</p></header>
      <p class="folio-hint" data-progress role="status"></p><ol>${items.map(p=>`<li>${link(postLink(p.slug),p.title)}<label><input type="checkbox" data-read="${p.slug}" ${checked.has(p.slug)?'checked':''}>已读</label></li>`).join('')}</ol></section>`;
  }
  function chapter(post){
    const track=tracks.find(t=>t[3].includes(post.slug));
    if(!track)return '';
    const [id,title,,slugs]=track;
    const i=slugs.indexOf(post.slug);
    return `<div class="folio-actions">${link('#/posts?series='+id,title+' · '+(i+1)+'/'+slugs.length)}
      <label><input type="checkbox" data-read="${post.slug}" ${checked.has(post.slug)?'checked':''}>标为已读</label>
      ${slugs[i+1]?link(postLink(slugs[i+1]),'专题下一篇'):''}
      <small data-progress role="status"></small></div>`;
  }
  function quickLinks(){
    return `<div class="folio-actions home-shortcuts">${link('#/about?section=milestones','成长时间线')}${link('#/projects','代表作品')}${link(online?'./awards/':'#/awards','荣誉陈列')}${link('#/community','联系我')}</div>`;
  }
  let controller;
  function mount(root){
    controller?.abort();
    controller=new AbortController();
    const {signal}=controller;
    const progress=root.querySelector('[data-progress]');
    const checks=[...root.querySelectorAll('[data-read]')];
    function report(){
      if(progress)progress.textContent=checks.length>1?'本机已读 '+checks.filter(c=>c.checked).length+' / '+checks.length+' 篇':'仅在本机记录';
    }
    report();
    for(const c of checks)c.addEventListener('change',()=>{
      if(c.checked)checked.add(c.dataset.read);else checked.delete(c.dataset.read);
      try{localStorage.setItem(progressKey,JSON.stringify([...checked]));report();}
      catch{progress.textContent='浏览器存储不可用，本次记录不会长期保存。';}
    },{signal});
    if(online) for(const a of root.querySelectorAll('a[href^="#/post/"]')){
      const slug=a.getAttribute('href').slice(7);
      if(data.permalinks.includes(slug))a.setAttribute('href',postLink(slug));
    }
    const host=root.querySelector('[data-geometry]');
    if(host)window.GeometryLab.mount(host,signal);
  }
  window.Editions={timeline,annual,distribution,shelf,album,chapter,series,detail,projectLink,quickLinks,mount};
})();
