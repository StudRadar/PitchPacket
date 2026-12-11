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
test('11 sections, all local media and index bundle links resolve',()=>{
  assert.equal((html.match(/<section\b/g)||[]).length,11);
  const local=[...html.matchAll(/(?:src|href|data-motion|data-poster|data-cover-poster|data-launch-src|data-impact-src)="\.\/([^"]+)"/g)];
  assert.ok(local.length>170);
  for(const [,file] of local) assert.ok(existsSync(join(directory,file)),file);
  for(const [,anchor] of html.matchAll(/<a\b[^>]*href="#([^"]+)"/g)){
    assert.ok(html.includes('id="'+anchor+'"')||html.includes('href="#'+anchor+'" data-planned'),anchor);
  }
  assert.ok(Buffer.byteLength(html)<150_000,'Base64 must stay out of HTML');
  assert.doesNotMatch(html,/;base64,/);
});
test('all animated SVG bytes match the decompressed originals',()=>{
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
