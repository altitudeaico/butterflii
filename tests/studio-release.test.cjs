const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
test('public studio release has a live intake, no checkout and no internal draft pages',()=>{
 const root=path.resolve(__dirname,'..');cp.execFileSync(process.execPath,['scripts/build-studio-release.cjs'],{cwd:root});const out=path.join(root,'dist-public');
 for(const p of ['directions.html','illustrated.html','email-preview.html','email-previews'])assert.equal(fs.existsSync(path.join(out,p)),false,p);
 for(const page of ['index.html','selected-works.html','elsie.html','commission-enquiry.html']){
  const pageHtml=fs.readFileSync(path.join(out,page),'utf8'),prefix=pageHtml.slice(0,4096);
  assert.doesNotMatch(pageHtml,/href="selected-works\.html"/,'Internal gallery links must bypass stale cached gallery HTML');
  assert.match(pageHtml,/href="selected-works\.html\?v=[a-f0-9]{12}"/);
  assert.match(prefix,/<meta property="og:image" content="https:\/\/butterfliiartstudio\.com\/assets\/butterflii-social-[a-f0-9]{12}\.jpg">/,'Sharing image must appear in the first 4KB');
  assert.ok(pageHtml.indexOf('property="og:image"')<pageHtml.indexOf('<style>'),'Sharing tags precede inline CSS');
  assert.equal((pageHtml.match(/property="og:image" /g)||[]).length,1,'Exactly one sharing image');
  const image=pageHtml.match(/property="og:image" content="([^"]+)"/)[1],relative=new URL(image).pathname.slice(1),bytes=fs.readFileSync(path.join(out,relative));
  assert.equal(bytes.readUInt16BE(0),0xffd8,'Published sharing image is JPEG');assert.ok(bytes.length<300000,'Keep preview image lightweight');
  assert.ok(prefix.includes('name="twitter:image" content="'+image+'"'));assert.ok(prefix.includes('property="og:image:width" content="1536"'));
 }
 const html=fs.readFileSync(path.join(out,'commission-enquiry.html'),'utf8');assert.doesNotMatch(html,/Your preview enquiry|saved for testing|confirmation email has been sent from this preview/);assert.match(html,/Your enquiry has been received/);
 assert.match(fs.readFileSync(path.join(out,'assets/enquiry.mjs'),'utf8'),/functions\/v1\/butterflii-commission-intake/);
 assert.doesNotMatch(fs.readFileSync(path.join(out,'index.html'),'utf8'),/href="directions.html"/);
 assert.match(fs.readFileSync(path.join(out,'shop.html'),'utf8'),/url=selected-works.html/);
 for(const file of fs.readdirSync(out).filter(p=>p.endsWith('.html'))){for(const m of fs.readFileSync(path.join(out,file),'utf8').matchAll(/(?:src|href)="([^"#]+)"/g)){if(/^[a-z]+:|^\/\//i.test(m[1]))continue;assert.ok(fs.existsSync(path.join(out,m[1].split(/[?#]/)[0])),file+' '+m[1]);}}
});
