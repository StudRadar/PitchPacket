import { readFile, writeFile, mkdir, cp, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';

const project = fileURLToPath(new URL('../', import.meta.url));
const dest = resolve(project, process.argv[2] || 'dist');
if (dest !== resolve(project, 'dist') && !dest.startsWith(resolve(project, 'builds') + '/')
    && !dest.startsWith(resolve(project, 'builds') + '\\')) {
  throw new Error('Build into dist or a child directory of builds/.');
}
const read = path => readFile(join(project, 'src', path), 'utf8');
const parts = async (dir, names, extension, boundary) => (
  await Promise.all(names.map(async name => boundary(name) + (await read(dir + '/' + name + extension)).trim()))
).join('\n\n');
const styles = await parts('styles',
  ['fonts','foundation','hero-launch','entry-scenarios','portfolio','mederi','aifort','partiya','impact-layout','before-after','pricing'],
  '.css', name => '/* ' + name + ' */\n');
const scriptBody = await parts('scripts',
  ['case-motion','entry-heading','entry-feedback','pricing','impact-layout','before-after','hero','services','founder','portfolio-motion','scroll','sound','shell','halo','portfolio'],
  '.js', name => ';\n/* ' + name + ' */\n');
const code = '(() => {\n' + scriptBody + '\n})();\n';
new Script(code, { filename:'site.js' });
const sections = await parts('sections',
  ['opening','founder','portfolio','industries','stages','impact','pricing','comparison','services','example','process','faq'],
  '.html', () => '');
const fingerprint = content => createHash('sha256').update(content).digest('hex').slice(0,12);
const css = 'css/site.' + fingerprint(styles) + '.css';
const js = 'js/site.' + fingerprint(code) + '.js';
const shell = await read('shell.html');
const html = shell.replace('<!-- sections -->', () => sections)
  .replace('./css/site.css','./'+css).replace('./js/site.js','./'+js);
// An incomplete extraction must fail the build, not render broken graphics.
const references = new Set([...(`${html}\n${styles}\n${code}`).matchAll(/\.\.?(\/assets\/[A-Za-z0-9._/-]+)/g)]
  .map(([, path]) => path.slice(1)));
const missing = (await Promise.all([...references].map(async name => {
  try {
    const file = await stat(join(project,'src','public',name));
    return file.isFile() && file.size > 0 ? null : name;
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return name;
    throw error;
  }
}))).filter(Boolean).sort();
if (missing.length) {
  throw new Error(`Missing ${missing.length} site assets. Extract all source archive parts into the same folder.\n`
    + missing.slice(0, 12).join('\n'));
}
await Promise.all(['css','js'].map(sub => mkdir(join(dest,sub), { recursive:true })));
await cp(join(project,'src','public'), dest, { recursive:true });
await Promise.all([
  writeFile(join(dest,css),styles),
  writeFile(join(dest,js),code),
  writeFile(join(dest,'index.html'),html),
]);
console.log('Build ready:', dest);
