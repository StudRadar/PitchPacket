import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { createGzip } from 'node:zlib';

const root=resolve(process.argv[2] || 'dist');
const port=Number(process.env.PORT || 4173);
const media={'html':'text/html; charset=utf-8','css':'text/css; charset=utf-8','js':'text/javascript; charset=utf-8','svg':'image/svg+xml','webp':'image/webp','webm':'video/webm','woff2':'font/woff2','pdf':'application/pdf','json':'application/json; charset=utf-8'};
const server=createServer((req,res)=>{
  let pathname;
  try { pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname); }
  catch {res.writeHead(400).end();return;}
  if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405,{'Allow':'GET, HEAD'}).end();return;}
  const path=resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''));
  if (!path.startsWith(root+sep)) {res.writeHead(403).end();return;}
  let size;
  try {const file=statSync(path); if(!file.isFile())throw Error('not a file');size=file.size;}
  catch {res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'}).end('Not found');return;}
  const type=extname(path).slice(1);
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Type',media[type] || 'application/octet-stream');
  res.setHeader('Cache-Control','no-store');
  const range=req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
  let streamOptions;
  if(range){
    let start=range[1]?Number(range[1]):Math.max(0,size-Number(range[2]));
    let end=range[1]&&range[2]?Math.min(size-1,Number(range[2])):size-1;
    if(start>end||start>=size){res.writeHead(416,{'Content-Range':'bytes */'+size}).end();return;}
    res.statusCode=206;
    res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`);
    res.setHeader('Content-Length',end-start+1);
    streamOptions={start,end};
  }
  res.setHeader('Accept-Ranges','bytes');
  const encoded=!range&&['html','js','css','svg','json'].includes(type)&&/\bgzip\b/.test(req.headers['accept-encoding']||'');
  if(encoded){res.setHeader('Vary','Accept-Encoding');res.setHeader('Content-Encoding','gzip');}
  else if(!range)res.setHeader('Content-Length',size);
  if(req.method==='HEAD'){res.end();return;}
  const from=createReadStream(path,streamOptions);
  const zipped=encoded?createGzip({level:6}):null;
  res.on('close',()=>{from.destroy();zipped?.destroy();});
  (zipped?from.pipe(zipped):from).pipe(res);
});
server.listen(port,'127.0.0.1',()=>console.log(`Preview: http://127.0.0.1:${port}/`));
