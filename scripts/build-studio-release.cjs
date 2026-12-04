// Explicit public release build; legacy storefront builds remain available for rollback.
const fs=require('node:fs'),path=require('node:path');
require('./build-concept.cjs');
const out=path.resolve(__dirname,'../dist-public');
for(const p of ['directions.html','illustrated.html','email-preview.html','email-previews'])fs.rmSync(path.join(out,p),{recursive:true,force:true});
for(const p of fs.readdirSync(out).filter(p=>p.endsWith('.html'))){
 let html=fs.readFileSync(path.join(out,p),'utf8').replaceAll('href="directions.html"','href="index.html"').replaceAll('https://brand-commission-studio-concepts-butterflii.olatoyefirm.workers.dev','https://butterfliiartstudio.com');
 if(p==='commission-enquiry.html')html=html.replace('Preview enquiries are saved for testing. No payment is taken or confirmation email sent.','No payment is due when you enquire. We’ll review your idea and reply with the next steps.').replace('Your preview enquiry has been saved.','Your enquiry has been received.').replace('No payment has been taken and no confirmation email has been sent from this preview.','No payment has been taken. We’ll review your idea and get back to you with the next steps.');
 fs.writeFileSync(path.join(out,p),html);
}
const enquiry=path.join(out,'assets/enquiry.mjs');fs.writeFileSync(enquiry,fs.readFileSync(enquiry,'utf8').replace('/functions/v1/butterflii-commission-preview','/functions/v1/butterflii-commission-intake'));
const redirects={'gallery.html':'selected-works.html','shop.html':'selected-works.html','artwork.html':'selected-works.html','commissions.html':'commission-enquiry.html','contact.html':'commission-enquiry.html'};
for(const [from,to] of Object.entries(redirects))fs.writeFileSync(path.join(out,from),'<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta http-equiv="refresh" content="0;url='+to+'"><title>Butterflii Art Studio</title></head><body><a href="'+to+'">Continue to Butterflii Art Studio</a></body></html>');
console.log('Built commission studio release: live enquiry endpoint; no checkout or internal email previews.');
