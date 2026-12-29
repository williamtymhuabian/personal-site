import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';

// Promotion is opt-in. Future posts and projects stay on their existing hash routes.
export const articleIds = [
  'hello-world','first-push','reading-history','binary-search','embodied-sandbox',
  'pickgo-lab','pickgo-lab-camera','paper2podium','submission-guide-2027',
  'ai-agents-ch01-loop-and-harness','ai-agents-ch02-context-engineering',
  'ai-agents-ch03-memory-and-rag','ai-agents-ch04-tools-and-events',
  'ai-agents-ch05-coding-and-verification','ai-agents-ch06-evaluation-and-evidence',
  'ai-agents-ch07-post-training-and-rewards','ai-agents-ch08-continuous-evolution',
  'ai-agents-ch09-multimodal-realtime','ai-agents-ch10-collaboration-and-handoffs'
];
export const projectIds=['pickgo-lab','paper2podium','field-notes','national-undergraduate-innovation',
  'shieldnel','ocean-restoration','smart-glasses','uav-traffic'];
// Keep historical topic IDs for discussions and favorites, even where the public spelling differs.
export const projectPaths=Object.fromEntries(projectIds.map(id=>[id,id==='shieldnel'?'shieldnet':id]));
const covers={
  'paper2podium':'paper2podium-two-stages.jpg','pickgo-lab-camera':'pickgo-d435-device.jpg',
  'pickgo-lab':'pickgo-camera-test-stream.png'
};
export async function publishPages({root,profile,posts,projects,awards,html,escapeHtml:esc}){
  const site=profile.siteUrl.replace(/\/?$/,'/');
  const outputs=new Map();
  async function emit(folder,route,title,description,body,slug='',date=''){
    const url=site+folder, name=folder?title+' — '+profile.name:profile.siteTitle;
    const image=site+'assets/projects/'+(covers[slug]||'personal-site-home.png');
    const metadata=`<link rel="canonical" href="${esc(url)}">
  <meta property="og:type" content="${date?'article':'website'}">
  <meta property="og:title" content="${esc(name)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(url)}">
  <meta property="og:image" content="${esc(image)}">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':date?'BlogPosting':folder?'WebPage':'WebSite',
    name,description,url,image,...(date?{headline:title,datePublished:date,author:{'@type':'Person',name:profile.name}}:{})}).replaceAll('<','\\u003c')}</script>`;
    const page=html.replace('<head>',()=>'<head>'+(folder?'<base href="'+('../'.repeat(folder.split('/').length-1))+'">':''))
      .replace('<title>'+esc(profile.siteTitle)+'</title>',()=>'<title>'+esc(name)+'</title>\n  '+metadata)
      .replace('<meta name="description" content="'+esc(profile.description)+'">',()=>'<meta name="description" content="'+esc(description)+'">')
      .replace('<body>',()=>'<body data-route="'+route+'">')
      .replace('<main id="main" tabindex="-1"></main>',()=>'<main id="main" tabindex="-1">'+body+'</main>');
    if(!page.includes('data-route="'+route+'"')||!page.includes(metadata)||!page.includes(body))throw Error('页面入口缺失 '+folder);
    if(folder)await mkdir(path.join(root,folder),{recursive:true});
    await writeFile(path.join(root,folder,'index.html'),page);
    outputs.set('/'+folder,folder+'index.html');
  }
  const entries=posts.filter(p=>articleIds.includes(p.slug));
  const works=projects.filter(p=>projectIds.includes(p.id));
  if(entries.length!==articleIds.length||works.length!==projectIds.length)throw Error('请检查独立页面清单中有无重复或失效的条目。');
  const list=(rows,type)=>rows.map(x=>`<li><a href="./${type}/${x.slug||projectPaths[x.id]}/">${esc(x.title)}</a></li>`).join('');
  await emit('','/',profile.siteTitle,profile.description,`<h1>${esc(profile.name)}的探索手记</h1><ul>${list(works,'projects')}${list(entries,'posts')}</ul>`);
  for(const p of entries){
    const body=`<article><header class="article-header"><h1>${esc(p.title)}</h1><time>${p.date}</time></header><div class="article-body">${p.html}</div></article>`;
    await emit('posts/'+p.slug+'/', '/post/'+p.slug,p.title,p.summary,body,p.slug,p.date);
  }
  for(const p of works){
    const body=`<article class="case-page"><h1>${esc(p.title)}</h1><p>${esc(p.description)}</p><p>${esc(p.status)}</p>
${p.repoUrl?`<a href="${esc(p.repoUrl)}">代码仓库</a>`:''}
${articleIds.includes(p.articleSlug)?`<a href="./posts/${p.articleSlug}/">项目手记</a>`:''}
    ${p.awardIds.map(id=>awards.find(a=>a.id===id)).filter(Boolean).map(a=>`<p>${esc(a.title)} · ${esc(a.prize)}</p>`).join('')}</article>`;
    await emit('projects/'+projectPaths[p.id]+'/','/project/'+p.id,p.title,p.description,body,p.id);
  }
  await emit('awards/','/awards','竞赛荣誉','按赛事和年份整理的个人竞赛记录。',
    '<h1>竞赛荣誉</h1><ul>'+awards.filter(a=>a.kind==='award').map(a=>`<li>${esc(a.year)} · ${esc(a.title)} · ${esc(a.prize)}</li>`).join('')+'</ul>');
  const urls=[...outputs.keys()].map(key=>'<url><loc>'+esc(site+key.slice(1))+'</loc></url>');
  await writeFile(path.join(root,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.join('\n')+'\n</urlset>\n');
  return outputs;
}
