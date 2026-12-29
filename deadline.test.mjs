import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import Model from './assets/deadline-model.js';
import {validateDeadlines} from './deadline-validation.mjs';
const data=JSON.parse(await readFile(new URL('./data/venue-deadlines.json',import.meta.url),'utf8'));
const catalog=JSON.parse(await readFile(new URL('./data/ccf-catalog.json',import.meta.url),'utf8'));
const ids=new Set(catalog.venues.map(v=>v.id));
const cvpr=data.records.find(r=>r.id==='cvpr-2027-paper');
test('month chart counts the original dates, excluding undated records',()=>{
  const rows=['2027-01-31T23:59','2027-01-18','','2026-12-30T12:00'].map(localDateTime=>({localDateTime}));
  assert.deepEqual(Model.monthCounts(rows),[2,0,0,0,0,0,0,0,0,0,0,1]);
  assert.equal(Model.monthCounts(rows.filter(r=>Model.matchesYear(r,'2027')))[11],0);
});
test('30 day meter uses the exact instant and excludes undated, expired and completed entries',()=>{
  const now=Date.parse('2027-01-01T12:00:00Z');
  const item={localDateTime:'2027-01-16T00:00',zone:'AoE'};
  assert.equal(Model.windowFraction(item,now),.5);
  for(const override of [{done:true},{localDateTime:''},{localDateTime:'2027-01-06',zone:''},{localDateTime:'2027-02-16T00:00'},{localDateTime:'2026-12-31T00:00'}])
    assert.equal(Model.windowFraction({...item,...override},now),null);
});
test('references cover ten CS fields and retain individual verification dates',()=>{
  assert.doesNotThrow(()=>validateDeadlines(data,catalog));
  const inCatalog=data.records.filter(r=>r.venueId);
  assert.equal(new Set(inCatalog.map(r=>catalog.venues.find(v=>v.id===r.venueId).categoryId)).size,10);
  const rss=data.records.find(r=>r.id==='rss-2027-extended-abstract');
  assert.equal(rss.venueId,'');
  assert.equal(new Date(Model.instant(rss)).toISOString(),'2026-12-05T11:59:00.000Z');
  for(const r of data.records)assert.match(r.sourceUrl,/^https:\/\//);
  const journalCalls=data.records.filter(r=>r.type==='journal'&&r.mode==='deadline');
  assert(journalCalls.length>0);
  const historic={...data,records:[{...cvpr,checkedAt:'2026-10-17'}]};
  assert.doesNotThrow(()=>validateDeadlines(historic,catalog));
  const future={...data,records:[{...cvpr,checkedAt:'2099-12-31'}]};
  assert.throws(()=>validateDeadlines(future,catalog));
});
test('AoE and fixed UTC offsets convert independently of the computer timezone',()=>{
  assert.equal(new Date(Model.instant(cvpr)).toISOString(),'2026-11-17T11:59:00.000Z');
  const r={...cvpr,zone:'UTC+8',localDateTime:'2026-11-17T19:59'};assert.equal(Model.instant(cvpr),Model.instant(r));
  assert.equal(new Date(Model.instant({...cvpr,zone:'UTC-7',localDateTime:'2026-09-15T23:59:59'})).toISOString(),'2026-09-16T06:59:59.000Z');
  for(const localDateTime of ['2026-02-30T23:59','2026-13-01T23:59','2026-10-17T24:00','2026-10-17T23:60','2026-10-17T23:59:60'])assert(Number.isNaN(Model.instant({...cvpr,localDateTime})));
});
test('date boundary and record modes do not turn a journal guide into a countdown',()=>{
  const t=Model.instant(cvpr);assert.equal(Model.state(cvpr,t-1),'soon');assert.equal(Model.state(cvpr,t+1),'expired');
  assert.equal(Model.state({...cvpr,done:true},t+1),'done');
  assert.equal(Model.state(data.records.find(r=>r.mode==='rolling')),'rolling');
  assert.equal(Model.state(data.records.find(r=>r.mode==='pending')),'pending');
  assert.throws(()=>Model.validate({...cvpr,mode:'pending'},ids));
});
test('date-only calls stay visible through their publication date and export as all-day events',()=>{
  const call={...data.records.find(r=>r.id==='tkde-agentic-data-engineering'),localDateTime:'2026-12-28'};
  assert(Model.dateOnly(call));
  assert(Number.isNaN(Model.instant(call)));
  assert.equal(Model.state(call,Date.UTC(2026,11,28,23)), 'soon');
  assert.equal(Model.state(call,Date.UTC(2026,11,29,13)), 'expired');
  assert(Model.compare(call,cvpr,Date.UTC(2026,9,1))>0);
  assert.throws(()=>Model.validate({...call,localDateTime:'2027-02-29'},ids));
  assert.throws(()=>Model.validate({...call,zone:'AoE'},ids));
  const personal={...call,id:'note-tkde',checkedAt:'',seedId:call.id};
  assert.deepEqual(Model.parseBackup(JSON.stringify({schema:'william-deadlines-v1',records:[personal]}),ids),[personal]);
  const ics=Model.calendar([personal],Date.UTC(2026,11,2));
  assert.match(ics,/DTSTART;VALUE=DATE:20261228/);
  assert.match(ics,/DTEND;VALUE=DATE:20261229/);
  assert.match(ics,/TRIGGER:-P3D/);
});
test('malformed backup imports and unsafe source links are rejected before records are changed',()=>{
  const text=records=>JSON.stringify({schema:'william-deadlines-v1',records});
  assert.deepEqual(Model.parseBackup(text([cvpr]),ids),[cvpr]);
  for(const sourceUrl of ['javascript:alert(1)','http://example.org','https://user:secret@example.org','https://example.org/\r\nBEGIN:VEVENT'])assert.throws(()=>Model.parseBackup(text([{...cvpr,sourceUrl}]),ids));
  assert.throws(()=>Model.parseBackup(text([cvpr,cvpr]),ids));
  assert.throws(()=>Model.parseBackup(text([{...cvpr,sourcePath:'private.pdf'}]),ids));
  assert.throws(()=>Model.parseBackup(text([{...cvpr,venueId:'unknown'}]),ids));
  assert.throws(()=>Model.parseBackup(text([{...cvpr,zone:'PST-maybe'}]),ids));
});
test('calendar export preserves UTC, notes and alarms, excluding undated and completed items',()=>{
  const r={...cvpr,note:'中文测试；第一行\n第二行,另一个分号;'+('很长的记事'.repeat(40))};
  const ics=Model.calendar([r,{...r,id:'complete',done:true},...data.records.filter(r=>r.mode==='rolling'||r.mode==='pending')],Date.UTC(2026,9,17));
  assert.match(ics,/DTSTART:20261117T115900Z/);assert.match(ics,/TRIGGER:-P3D/);assert.equal((ics.match(/BEGIN:VEVENT/g)||[]).length,1);
  for(const line of ics.split('\r\n'))assert(Buffer.byteLength(line,'utf8')<=75);
  assert.match(ics.replace(/\r\n /g,''),/第一行\\n第二行\\,另一个分号\\;/);
});

test('deadline-year filters distinguish dated deadlines from undated guides',()=>{
  const r={...cvpr,localDateTime:'2027-01-11',zone:''};
  assert(Model.matchesYear(r,'2027'));
  assert(!Model.matchesYear(r,'2026'));
  assert(!Model.matchesYear(r,'undated'));
  const guide={...r,mode:'rolling',localDateTime:''};
  assert(Model.matchesYear(guide,'undated'));
  assert(!Model.matchesYear(guide,'2027'));
  assert(Model.matchesYear(guide,''));
  assert(!Model.matchesYear({...guide,mode:'pending',title:'某会议2027征稿待公布'},'2027'));
});
