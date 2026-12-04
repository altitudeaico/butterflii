import {galleryWorks} from './gallery-data.mjs?v=golden-hour';
// Only explicitly published items appear. Add process, handover and video entries here
// once their real files, captions and artwork associations have been supplied.
export const socialChannels=[
 {name:'YouTube',url:'https://www.youtube.com/@theelsieedit-s8h'},
 {name:'Instagram',url:'https://www.instagram.com/butterflii_artstudio/'},
 {name:'TikTok',url:'https://www.tiktok.com/@butterflii_artstudio'}
];
export const studioMedia=[
 {id:'wedding-gift-handover',type:'video',src:'assets/wedding-gift-handover.mp4',poster:'assets/wedding-gift-handover.jpg',alt:'Delivering Elsie’s wedding gift painting',title:'Wedding Gift: the delivery',caption:'A delivery film accompanying the painting Elsie created as a wedding gift. Wedding Gift is a working title.',category:'handover',artworkSlugs:['wedding-gift'],published:true,featured:true,durationSeconds:34.9},
 {id:'golden-hour-handover',type:'video',src:'assets/golden-hour-handover.mp4',poster:'assets/golden-hour-handover.png',alt:'Elsie delivering Golden Hour',title:'Golden Hour: delivered in the rain',caption:'Elsie delivering the painting to its owner. Golden Hour is a working title.',category:'handover',artworkSlugs:['golden-hour'],published:true,featured:true,durationSeconds:17.733},
 {id:'elsie-portrait-1',type:'image',src:'assets/elsie-1.jpg',alt:'Elsie, the artist behind Butterflii',title:'Meet Elsie',caption:'Elsie, the artist behind Butterflii Art Studio.',category:'artist',artworkSlugs:[],published:true,featured:true},
 {id:'elsie-portrait-2',type:'image',src:'assets/elsie-2.jpg',alt:'Elsie smiling',title:'Elsie',caption:'A portrait of Elsie.',category:'artist',artworkSlugs:[],published:true},
 ...galleryWorks.map((work,i)=>({id:'photo-'+work.slug,type:'image',src:work.imageSrc||'assets/art-'+work.slug+'.jpg',alt:work.title+', original artwork photograph',title:work.title,caption:work.description+' Original artwork photograph.',category:'artwork',artworkSlugs:[work.slug],published:true,featured:i<2}))
];
export function publishedMedia(items=studioMedia){return items.filter(item=>item.published===true)}
export function mediaForWork(slug,items=studioMedia){return publishedMedia(items).filter(item=>item.artworkSlugs.includes(slug))}
export function mediaCategories(items=studioMedia){return [...new Set(publishedMedia(items).map(item=>item.category))]}
