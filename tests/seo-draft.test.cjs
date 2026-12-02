const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),cp=require('node:child_process'),path=require('node:path'),os=require('node:os');
const {applySeo}=require('../scripts/seo-draft.cjs');
test('SEO staging retains noindex and excludes private sitemap',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'butterflii-seo-'));
 try{
 const ctx={window:{}};vm.runInNewContext(fs.readFileSync('catalogue.js','utf8'),ctx);
 const arts=ctx.window.ARTWORKS;
 const pages=['index','gallery','shop','artwork','contact','tracking','customer-care','commissions','partnerships','press'].map(x=>x+'.html').concat(Object.keys(arts).map(x=>'art/'+x+'.html'));
 for(const p of pages){fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.copyFileSync(p,path.join(root,p))}
 const sitemap=applySeo(root,arts);
 for(const p of pages){const html=fs.readFileSync(path.join(root,p),'utf8');assert.equal((html.match(/name="robots"/g)||[]).length,1);assert.match(html,/name="robots" content="noindex, follow"/);assert.equal((html.match(/rel="canonical"/g)||[]).length,1);const data=JSON.parse(html.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)[1]);assert.equal(data.url,'https://butterfliiartstudio.com/'+(p==='index.html'?'':p));assert.ok(!('offers' in data));assert.ok(!('creator' in data));if(p.startsWith('art/')){assert.equal(data['@type'],'VisualArtwork');assert.equal(data.name,arts[path.basename(p,'.html')].name)}}
 assert.equal((sitemap.match(/<loc>/g)||[]).length,17);for(const loc of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g))assert.doesNotMatch(loc[1],/tracking\.html|artwork\.html|\/hq|\?/);assert.equal(fs.existsSync(path.join(root,'sitemap.xml')),false);
 }finally{fs.rmSync(root,{recursive:true,force:true})}
});
test('indexing flag fails closed',()=>{const r=cp.spawnSync(process.execPath,['scripts/build-public.cjs'],{env:{...process.env,BUTTERFLII_ENABLE_INDEXING:'1'},encoding:'utf8'});assert.notEqual(r.status,0);assert.match(r.stderr,/Search indexing requires/)});
