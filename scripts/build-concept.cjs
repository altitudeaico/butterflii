// This build is used only by the unmerged commission-studio concept branch.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),source=path.join(root,'concepts/commission-studio'),out=path.join(root,'dist-public');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(path.join(out,'assets'),{recursive:true});
for(const [from,to] of [['purple-studio.html','index.html'],['index.html','directions.html'],['new-salon.html','illustrated.html'],['selected-works.html','selected-works.html'],['elsie.html','elsie.html'],['commission-enquiry.html','commission-enquiry.html'],['email-preview.html','email-preview.html']]){
 let html=fs.readFileSync(path.join(source,from),'utf8').replaceAll('https://butterfliiartstudio.com/images/','assets/').replaceAll('href="new-salon.html"','href="illustrated.html"').replaceAll('href="purple-studio.html"','href="index.html"').replaceAll('href="#works"','href="#selected-works"');
 html=html.replace('</head>','<link rel="stylesheet" href="assets/mobile.css"></head>').replace('</body>','<script type="module" src="assets/mobile-nav.mjs"></script></body>');
 if(from==='purple-studio.html')html=html.replaceAll('href="index.html"','href="directions.html"');
 fs.writeFileSync(path.join(out,to),html);
}
fs.cpSync(path.join(source,'email-previews'),path.join(out,'email-previews'),{recursive:true});
for(const name of ['purple-studio-backdrop.png','butterflii-logo.png','gold-gallery-display.png','hero-frame-light.png','studio-room-desktop.png','studio-room-mobile.png','golden-hour-handover.mp4','golden-hour-handover.png','wedding-gift-handover.mp4','wedding-gift-handover.jpg'])fs.copyFileSync(path.join(source,'assets',name),path.join(out,'assets',name));
for(const name of ['mobile.css','mobile-nav.mjs','gallery.mjs','gallery-data.mjs','feature-slider.mjs','room-layout.mjs','studio-content.mjs','media.mjs','media.css','enquiry.css','enquiry.mjs','enquiry-contract.mjs'])fs.copyFileSync(path.join(source,name),path.join(out,'assets',name));
for(const name of ['art-wedding-gift-portrait.jpg','art-wedding-gift-prepared.jpg','art-lemons-portrait.jpg','art-lemons-prepared.jpg','art-purple-abstract-portrait.jpg','art-purple-abstract-prepared.jpg','art-starfish-portrait.jpg','art-starfish-prepared.jpg','art-turtle-in-the-sea-portrait.jpg','art-turtle-in-the-sea-prepared.jpg','art-bubbles-portrait.jpg','art-bubbles-prepared.jpg','art-red-sky-portrait.jpg','art-red-sky-prepared.jpg','art-abstract-portrait.jpg','art-abstract-prepared.jpg','art-sunset-portrait.jpg','art-sunset-prepared.jpg','art-giraffe-portrait.jpg','art-giraffe-prepared.jpg','art-golden-hour-portrait.jpg','art-golden-hour-prepared.jpg','elsie-1.jpg','elsie-2.jpg'])fs.copyFileSync(path.join(root,'images',name),path.join(out,'assets',name));
for(const slug of ['wedding-gift','golden-hour','lemons','purple-abstract','giraffe','turtle-in-the-sea','sunset','red-sky','starfish','bubbles','abstract'])fs.copyFileSync(path.join(root,'images/art-'+slug+'.jpg'),path.join(out,'assets/art-'+slug+'.jpg'));
for(const name of ['index.html','directions.html','illustrated.html','selected-works.html','elsie.html','commission-enquiry.html']){
 const html=fs.readFileSync(path.join(out,name),'utf8');
 for(const match of html.matchAll(/(?:src|href)="(assets\/[^"]+)"/g))if(!fs.existsSync(path.join(out,match[1].split('?')[0])))throw Error('Missing concept asset: '+match[1]);
 if(name!=='commission-enquiry.html'&&/<form|fetch\(/.test(html))throw Error('Concept must not submit data');
}
console.log('Built studio concept with isolated preview enquiry intake. Checkout remains disabled.');
