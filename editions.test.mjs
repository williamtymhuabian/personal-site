import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {articleIds,projectIds,projectPaths} from './pages.mjs';

const read = file => readFileSync(new URL(file,import.meta.url),'utf8');
const slot={};
runInNewContext(read('assets/site-content.js'),{document:{getElementById:()=>slot}});
const data=JSON.parse(slot.textContent);
const root=new URL(data.profile.siteUrl.replace(/\/?$/,'/'));
function load(protocol){
  const window={};
  runInNewContext(read('assets/editions.js'),{document:{querySelector:()=>slot},window,location:{protocol}});
  return window.Editions;
}

test('sitemap, canonical, structured data and sharing images agree with the explicit public page list',()=>{
  const paths=['','awards/',...articleIds.map(id=>'posts/'+id+'/'),...projectIds.map(id=>'projects/'+projectPaths[id]+'/')];
  const urls=[...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  assert.deepEqual(urls.sort(),paths.map(p=>new URL(p,root).href).sort());
  assert.deepEqual(data.permalinks,articleIds);
  assert.deepEqual(data.projectPages,projectPaths);
  assert.ok(paths.includes('projects/shieldnet/'));
  for(const p of paths){
    const html=read(p+'index.html');
    const url=new URL(p,root).href;
    assert.ok(html.includes('rel="canonical" href="'+url+'"'),p);
    assert.ok(html.includes('property="og:url" content="'+url+'"'),p);
    const meta=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
    assert.equal(meta.url,url);
    assert.ok(meta.image.startsWith(root.href));
    assert.ok(existsSync(new URL(meta.image.slice(root.href.length),import.meta.url)),p);
    assert.ok(html.includes('<h1>')&&html.includes('data-route="/')&&!html.includes('>undefined<'),p);
    assert.ok(html.indexOf('site-content.js?')<html.indexOf('app.js?'));
    if(p)assert.equal(new URL(html.match(/<base href="([^"]+)"/)[1],url).href,root.href);
    if(p.startsWith('posts/'))assert.equal(meta['@type'],'BlogPosting');
  }
});

test('every project has a detail view and local file previews use the legacy routes',()=>{
  const web=load('https:'),disk=load('file:');
  for(const p of data.projects){
    assert.equal(disk.projectLink(p.id),'#/project/'+p.id);
    assert.equal(web.projectLink(p.id),projectIds.includes(p.id)?'./projects/'+projectPaths[p.id]+'/':disk.projectLink(p.id));
    assert.ok(web.detail(p.id,()=>'',key=>key).includes('project:'+p.id));
  }
  for(const slug of articleIds)assert.ok(disk.chapter({slug}).includes('data-read="'+slug+'"'));
  assert.ok(web.shelf().includes('data-public-proof'));
  assert.ok(web.album().includes('city='));
  assert.ok(web.timeline().includes('milestones'));
  const years=new Set(data.posts.map(p=>p.date.slice(0,4)));
  for(const year of years){
    const screen=web.annual(new URLSearchParams({year}));
    assert.ok(screen.includes(year+'年度回顾'));
    for(const p of data.posts.filter(p=>!articleIds.includes(p.slug)))assert.ok(!screen.includes('#/post/'+p.slug));
  }
});

test('the three planners agree on shortest distance, blocked and stationary goals',()=>{
  const window={};
  runInNewContext(read('assets/lab.js'),{window});
  const {findPath}=window.EmbodiedLab;
  for(const method of ['bfs','dijkstra','astar']){
    const wall=new Set(['1,0','1,1','1,2']);
    assert.equal(findPath([0,0],[2,0],wall,method).path.length,9);
    assert.equal(findPath([0,0],[0,0],wall,method).path.length,1);
    wall.add('0,1');
    assert.equal(findPath([0,0],[2,0],wall,method).path.length,0);
  }
});
