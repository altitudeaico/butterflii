const fs=require('node:fs'),path=require('node:path');
const origin='https://butterfliiartstudio.com';
const pages={
 'index.html':['Original colourful artwork','Discover colourful original artwork from Butterflii Art Studio.'],
 'gallery.html':['Original painting gallery','Explore the studio collection of original paintings.'],
 'shop.html':['Explore original artwork','Browse artwork with availability and prices subject to confirmation.'],
 'artwork.html':['Artwork details','Explore artwork details and enquire about availability.'],
 'contact.html':['Contact the studio','Contact the parent-managed studio about artwork and creative opportunities.'],
 'tracking.html':['Order support','Find information about order support. Online checkout is not enabled.'],
 'customer-care.html':['Customer care','Find information about artwork enquiries, delivery and customer support.'],
 'commissions.html':['Artwork commissions','Enquire about a personalised painting, subject to studio review.'],
 'partnerships.html':['Creative partnerships','Explore artwork-led collaborations with the studio.'],
 'press.html':['Press enquiries','Contact the parent-managed studio for approved artwork and media information.']
};
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function applySeo(out,artworks){
 const entries=Object.entries(pages).map(([file,[title,description]])=>({file,title,description,image:'images/art-lemons.jpg'}));
 for(const [slug,a] of Object.entries(artworks))entries.push({file:'art/'+slug+'.html',title:a.name,description:a.desc,image:a.image,art:a});
 for(const e of entries){
  const url=origin+'/'+(e.file==='index.html'?'':e.file),title=e.title+' | Butterflii Art Studio';
  const file=path.join(out,e.file);let html=fs.readFileSync(file,'utf8');
  const meta=(key,value,attr='name')=>'<meta '+attr+'="'+key+'" content="'+esc(value)+'">';
  let tags='<title>'+esc(title)+'</title>'+meta('robots','noindex, follow')+meta('description',e.description)+'<link rel="canonical" href="'+url+'">'+meta('og:title',title,'property')+meta('og:description',e.description,'property')+meta('og:image',origin+'/'+e.image,'property')+meta('og:url',url,'property');
  const data=e.art?{'@context':'https://schema.org','@type':'VisualArtwork',name:e.art.name,description:e.art.desc,image:origin+'/'+e.image,url}:{'@context':'https://schema.org','@type':'WebPage',name:title,description:e.description,url};
  tags+='<script type="application/ld+json">'+JSON.stringify(data).replace(/</g,'\\u003c')+'</script>';
  html=html.replace(/<head>[\s\S]*?<\/head>/i,h=>h.replace(/<title>[\s\S]*?<\/title>/gi,'').replace(/<meta\s+(?:name="(?:robots|description)"|property="og:(?:title|description|image|url)")[^>]*>/gi,'').replace(/<link\s+rel="canonical"[^>]*>/gi,'').replace('</head>',tags+'</head>'));
  fs.writeFileSync(file,html);
 }
 return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+entries.filter(e=>!['artwork.html','tracking.html'].includes(e.file)).map(e=>'<url><loc>'+esc(origin+'/'+(e.file==='index.html'?'':e.file))+'</loc></url>').join('')+'</urlset>\n';
}
module.exports={applySeo};
