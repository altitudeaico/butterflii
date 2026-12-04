const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
test('public studio release has a live intake, no checkout and no internal draft pages',()=>{
 const root=path.resolve(__dirname,'..');cp.execFileSync(process.execPath,['scripts/build-studio-release.cjs'],{cwd:root});const out=path.join(root,'dist-public');
 for(const p of ['directions.html','illustrated.html','email-preview.html','email-previews'])assert.equal(fs.existsSync(path.join(out,p)),false,p);
 const html=fs.readFileSync(path.join(out,'commission-enquiry.html'),'utf8');assert.doesNotMatch(html,/Your preview enquiry|saved for testing|confirmation email has been sent from this preview/);assert.match(html,/Your enquiry has been received/);
 assert.match(fs.readFileSync(path.join(out,'assets/enquiry.mjs'),'utf8'),/functions\/v1\/butterflii-commission-intake/);
 assert.doesNotMatch(fs.readFileSync(path.join(out,'index.html'),'utf8'),/href="directions.html"/);
 assert.match(fs.readFileSync(path.join(out,'shop.html'),'utf8'),/url=selected-works.html/);
 for(const file of fs.readdirSync(out).filter(p=>p.endsWith('.html'))){for(const m of fs.readFileSync(path.join(out,file),'utf8').matchAll(/(?:src|href)="([^"#]+)"/g)){if(/^[a-z]+:|^\/\//i.test(m[1]))continue;assert.ok(fs.existsSync(path.join(out,m[1].split(/[?#]/)[0])),file+' '+m[1]);}}
});
