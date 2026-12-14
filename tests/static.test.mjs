import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
const directory=process.env.BUILD_DIR || 'dist';
const html=readFileSync(join(directory,'index.html'),'utf8');
const read=name=>readFileSync(join(directory,name));
const manifest=JSON.parse(readFileSync('media-audit.json','utf8'));
test('10 sections, all local media and index bundle links resolve',()=>{
  assert.equal((html.match(/<section\b/g)||[]).length,10);
  const local=[...html.matchAll(/(?:src|href|data-motion|data-poster|data-cover-poster|data-launch-src|data-impact-src)="\.\/([^"]+)"/g)];
  assert.ok(local.length>170);
  for(const [,file] of local) assert.ok(existsSync(join(directory,file)),file);
  for(const [,anchor] of html.matchAll(/<a\b[^>]*href="#([^"]+)"/g)){
    assert.ok(html.includes('id="'+anchor+'"')||html.includes('href="#'+anchor+'" data-planned'),anchor);
  }
  assert.ok(Buffer.byteLength(html)<150_000,'Base64 must stay out of HTML');
  assert.doesNotMatch(html,/;base64,/);
});
test('all animated SVG bytes match the verified deployment manifest',()=>{
  assert.equal(Object.keys(manifest.motion).length,55);
  for(const [name,{sha256,svg_bytes}] of Object.entries(manifest.motion)){
    const bytes=read(name);
    assert.equal(bytes.length,svg_bytes,name);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256,name);
  }
});
test('three motion groups never load their SVG statically and the JS parses',()=>{
  const counts={};
  for(const [,tone] of html.matchAll(/data-motion="\.\/assets\/cases\/([^/]+)/g))counts[tone]=(counts[tone]||0)+1;
  assert.deepEqual(counts,{partiya:13,mederi:23,aifort:19});
  assert.doesNotMatch(html,/\bsrc="\.\/assets\/cases\//);
  const [,{1:js}]=[null,html.match(/src="\.\/(js\/site\.[\w]+\.js)"/)];
  new Script(read(js).toString('utf8'));
});
test('pricing appears on homepage with three offers and no placeholder prices',()=>{
  const section=html.match(/<section id="pricing"[\s\S]*?<\/section>/)?.[0];
  assert.ok(section);
  assert.equal((html.match(/id="pricing"/g)||[]).length,1);
  assert.equal((section.match(/data-contact-stage=/g)||[]).length,6);
  assert.match(section,/Только дизайн/);
  assert.match(section,/Дизайн \+ структура/);
  assert.match(section,/Под ключ с нуля/);
  assert.deepEqual([...section.matchAll(/<small>От<\/small> (\d+) 000/g)].map(m=>m[1]),['10','25','70','10','25','50']);
  assert.equal((section.match(/<li>/g)||[]).length,24);
  assert.doesNotMatch(section,/\[\[/);
});

test('polish keeps section ordering, three rocket captions, and a real heading pair',()=>{
  const ids=[...html.matchAll(/<section\b[^>]*\bid="([^"]+)"/g)].map(([,id])=>id);
  assert.equal(ids[ids.indexOf('industries')+1], 'pitch-approach');
  assert.ok(!ids.includes('pitch-example') && !ids.includes('process'));
  assert.equal((html.match(/<div class="founder-launch-copy /g)||[]).length,3);
  assert.doesNotMatch(html,/Укладываем|pitch-sound-toggle/);
  assert.match(html,/<h1 id="hero-title"[^>]+><span class="hero-heading-line">Презентации<\/span> <span class="halo-audience">/);
  assert.equal((html.match(/data-mobius-expand/g)||[]).length,9);
});
test('drawer keeps real destinations and icon-only contact labels',()=>{
  const drawer=html.match(/<dialog class="pitch-drawer"[\s\S]*?<\/dialog>/)?.[0];
  assert.ok(drawer);
  assert.doesNotMatch(drawer,/class="pitch-drawer-close"/);
  assert.equal((drawer.match(/<a href="#/g)||[]).length,5);
  assert.doesNotMatch(drawer,/ambient-background-shapes|shape-element/);
  const icons=[...html.matchAll(/<button[^>]+data-contact-channel="(?:Telegram|MAX)"[^>]*>([\s\S]*?)<\/button>/g)];
  assert.equal(icons.length,5);
  for (const [markup,contents] of icons) {
    assert.match(markup,/aria-label="/);
    assert.doesNotMatch(contents,/>\s*(Telegram|MAX)\s*</u);
  }
  assert.match(html,/class="pp-layout-header[^"]*mobius-heading-stage"|class="mobius-heading-stage[^"]*pp-layout-header"/);
});
