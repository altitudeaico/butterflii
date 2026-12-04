// Explicit public release build; legacy storefront builds remain available for rollback.
const fs=require('node:fs'),path=require('node:path');
require('./build-concept.cjs');
const out=path.resolve(__dirname,'../dist-public');
const socialSource=path.join(__dirname,'../concepts/commission-studio/assets/butterflii-social.jpg');
const socialVersion=require('node:crypto').createHash('sha256').update(fs.readFileSync(socialSource)).digest('hex').slice(0,12);
const socialImage='butterflii-social-'+socialVersion+'.jpg';
fs.copyFileSync(socialSource,path.join(out,'assets',socialImage));
const moduleFiles=fs.readdirSync(path.join(out,'assets')).filter(p=>p.endsWith('.mjs')).sort();
const moduleVersion=require('node:crypto').createHash('sha256').update(moduleFiles.map(p=>fs.readFileSync(path.join(out,'assets',p),'utf8')).join('')).digest('hex').slice(0,12);
for(const file of moduleFiles){const target=path.join(out,'assets',file);fs.writeFileSync(target,fs.readFileSync(target,'utf8').replace(/(\.\/[\w-]+\.mjs)(?:\?[^'"]*)?/g,'$1?v='+moduleVersion));}
for(const p of ['directions.html','illustrated.html','email-preview.html','email-previews'])fs.rmSync(path.join(out,p),{recursive:true,force:true});
for(const p of fs.readdirSync(out).filter(p=>p.endsWith('.html'))){
 let html=fs.readFileSync(path.join(out,p),'utf8').replaceAll('href="directions.html"','href="index.html"').replaceAll('https://brand-commission-studio-concepts-butterflii.olatoyefirm.workers.dev','https://butterfliiartstudio.com');
 if(p==='commission-enquiry.html')html=html.replace('Preview enquiries are saved for testing. No payment is taken or confirmation email sent.','No payment is due when you enquire. We’ll review your idea and reply with the next steps.').replace('Your preview enquiry has been saved.','Your enquiry has been received.').replace('No payment has been taken and no confirmation email has been sent from this preview.','No payment has been taken. We’ll review your idea and get back to you with the next steps.');
 html=html.replaceAll('href="selected-works.html"','href="selected-works.html?v='+moduleVersion+'"');
 html=html.replace(/assets\/([\w-]+\.mjs)(?:\?[^"<>]*)?/g,'assets/$1?v='+moduleVersion);
 for(const asset of ['gallery.mjs','mobile.css']){const version=require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(out,'assets',asset))).digest('hex').slice(0,12);html=html.replace(new RegExp('assets/'+asset.replace('.','\\.')+'(?:\\?[^\"<>]*)?','g'),'assets/'+asset+'?v='+version);}
 const title=html.match(/<title>(.*?)<\/title>/)?.[1]||'Butterflii Art Studio';
 const description='Original paintings by Elsie. Explore the studio, discover her work and enquire about a private commission.';
 const image='https://butterfliiartstudio.com/assets/'+socialImage;
 html=html.replace('<meta charset="utf-8">',`<meta charset="utf-8"><meta property="og:type" content="website"><meta property="og:site_name" content="Butterflii Art Studio"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="https://butterfliiartstudio.com/${p==='index.html'?'':p}"><meta property="og:image" content="${image}"><meta property="og:image:secure_url" content="${image}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1536"><meta property="og:image:height" content="804"><meta property="og:image:alt" content="Butterflii Art Studio by Elsie, with a purple butterfly in an illuminated gold frame"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${description}"><meta name="twitter:image" content="${image}"><meta name="twitter:image:alt" content="Butterflii Art Studio by Elsie, with a purple butterfly in an illuminated gold frame">`);
 fs.writeFileSync(path.join(out,p),html);
}
const enquiry=path.join(out,'assets/enquiry.mjs');fs.writeFileSync(enquiry,fs.readFileSync(enquiry,'utf8').replace('/functions/v1/butterflii-commission-preview','/functions/v1/butterflii-commission-intake'));
const redirects={'gallery.html':'selected-works.html','shop.html':'selected-works.html','artwork.html':'selected-works.html','commissions.html':'commission-enquiry.html','contact.html':'commission-enquiry.html'};
for(const [from,to] of Object.entries(redirects))fs.writeFileSync(path.join(out,from),'<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta http-equiv="refresh" content="0;url='+to+'"><title>Butterflii Art Studio</title></head><body><a href="'+to+'">Continue to Butterflii Art Studio</a></body></html>');
console.log('Built commission studio release: live enquiry endpoint; no checkout or internal email previews.');

(async()=>{
 const {galleryWorks}=await import('../concepts/commission-studio/gallery-data.mjs');
 const {publishedMedia}=await import('../concepts/commission-studio/studio-content.mjs');
 const origin='https://butterfliiartstudio.com';
 const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function page(kind,id,title,description,image,target){
  if(!/^[a-z0-9-]+$/.test(id))throw Error('Invalid share ID: '+id);
  if(!image||!fs.existsSync(path.join(out,image)))throw Error('Missing share image: '+image);
  const name='share-'+kind+'-'+id+'.html',url=origin+'/'+name,img=new URL(image,origin+'/').href;
  const meta=(key,value,attr='property')=>'<meta '+attr+'="'+key+'" content="'+escape(value)+'">';
  const heading=title+' | Butterflii Art Studio';
  const tags=[meta('og:type','website'),meta('og:site_name','Butterflii Art Studio'),meta('og:title',heading),meta('og:description',description),meta('og:url',url),meta('og:image',img),meta('og:image:alt',title),meta('twitter:card','summary_large_image','name'),meta('twitter:title',heading,'name'),meta('twitter:description',description,'name'),meta('twitter:image',img,'name')].join('');
  fs.writeFileSync(path.join(out,name),'<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(heading)+'</title>'+tags+'<meta http-equiv="refresh" content="0;url='+escape(target)+'"></head><body><a href="'+escape(target)+'">View '+escape(title)+' at Butterflii Art Studio</a></body></html>');
 }
 for(const w of galleryWorks)page('work',w.slug,w.title,w.description,w.imageSrc||'assets/art-'+w.slug+'.jpg','selected-works.html?work='+encodeURIComponent(w.slug));
 for(const m of publishedMedia()){const slug=m.artworkSlugs[0];page('media',m.id,m.title,m.caption,m.poster||m.src,(slug?'selected-works.html?work='+encodeURIComponent(slug)+'&':'elsie.html?')+'media='+encodeURIComponent(m.id))}
 console.log('Generated individual artwork and media social preview pages.');
})().catch(e=>{console.error(e);process.exitCode=1});
