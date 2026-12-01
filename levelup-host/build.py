from pathlib import Path
import json,re,sqlite3
P=Path
h=P('.openai/hosting.json')
h.write_text(json.dumps(dict(json.loads(h.read_text()),d1='DB',r2=None)))
code=P('functions/_lib/auth.js').read_text().replace('export ','')
routes=[]
for i,p in enumerate(sorted(P('functions/api').rglob('*.js'))):
 s=re.sub(r'^import\b[^;]*;[ \t]*\r?\n','',p.read_text(),flags=re.M)
 if re.search(r'^import\b',s,flags=re.M):raise SystemExit('Import olib tashlanmadi: '+str(p))
 names=re.findall(r'export (?:async )?function (\w+)',s)
 code+='\nconst module%d=(()=>{\n'%i+s.replace('export ','')+'\nreturn {'+','.join(names)+'};})();\n'
 if p.stem=='_middleware':
  mid='module%d.onRequest'%i
 else:
  parts=p.with_suffix('').as_posix().split('/')[1:]
  routes.append('['+json.dumps(parts)+',module%d]'%i)
html=json.dumps(P('index.html').read_text())
code+='const routes=['+','.join(routes)+'];\nconst html='+html+';\n'
code+="""
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(url.pathname==='/')return new Response(html,{headers:{'content-type':'text/html;charset=utf-8','cache-control':'no-store'}});
 const parts=url.pathname.slice(1).split('/');
 for(const [pattern,module] of routes){
  const params={};
  if(pattern.length!==parts.length || !pattern.every((s,i)=>s.startsWith('[')?(params[s.slice(1,-1)]=parts[i]):s===parts[i]))continue;
  const handler=module['onRequest'+request.method[0]+request.method.slice(1).toLowerCase()];
  if(!handler)return new Response(null,{status:405});
  const ctx={request,env,params,data:{}};ctx.next=()=>handler(ctx);
  return MIDDLEWARE(ctx);
 }
 return new Response(null,{status:404});
}};
""".replace('MIDDLEWARE',mid)
if 'BU_YERGA' in P('wrangler.toml').read_text():print('OGOHLANTIRISH: wrangler.toml da database_id hali placeholder. wrangler d1 create levelup-db natijasidagi ID ni qo\'ying.')
P('dist/server').mkdir(parents=True,exist_ok=True)
P('dist/server/index.js').write_text(code)
P('drizzle/meta').mkdir(parents=True,exist_ok=True)
entries=[]
db=sqlite3.connect(':memory:')
for i,p in enumerate(sorted(P('migrations').glob('*.sql'))):
 sql=p.read_text();db.executescript(sql)
 (P('drizzle')/p.name).write_text(sql.strip().replace(';\n',';\n--> statement-breakpoint\n'))
 entries.append(dict(idx=i,version='6',when=1780000000000+i,tag=p.stem,breakpoints=True))
P('drizzle/meta/_journal.json').write_text(json.dumps(dict(version='7',dialect='sqlite',entries=entries)))
