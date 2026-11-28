const artworks=[
 {id:'ART-1',title:'Colour garden',stage:'review',technique:'painting'},
 {id:'ART-2',title:'Butterfly dreams',stage:'review',technique:'drawing'},
 {id:'ART-3',title:'Ocean colours',stage:'review',technique:'painting'},
 {id:'ART-4',title:'Little stars',stage:'review',technique:'drawing'},
 {id:'ART-5',title:'Rainbow sky',stage:'approved',technique:'painting'},
 {id:'ART-6',title:'Paper flowers',stage:'approved',technique:'collage'},
 {id:'ART-7',title:'Happy shapes',stage:'approved',technique:'drawing'},
 {id:'ART-8',title:'New ideas',stage:'draft',technique:'drawing'}
] as const
export const goalIdeas=['Explore a new colour palette','Try a different material','Create something inspired by nature'] as const
export function creativeStudio(role:string){
 if(!['artist','super_admin','ops_admin'].includes(role))return null
 const progress={created:artworks.length,awaitingReview:artworks.filter(a=>a.stage==='review').length,approved:artworks.filter(a=>a.stage==='approved').length}
 return {progress,artworks:artworks.map(a=>({...a})),achievements:[{title:'Creative explorer',description:'Experimented with different artistic techniques.',earned:new Set(artworks.map(a=>a.technique)).size>=2},{title:'First portfolio',description:'Collected artwork to share with family.',earned:progress.approved>=1}],feedback:[{from:'Mum',artwork:'Colour garden',message:'I love how you experimented with colour.'},{from:'Dad',artwork:'Paper flowers',message:'It is lovely to see your own ideas taking shape.'}],goals:[...goalIdeas],milestones:[{title:'Started a creative portfolio',reached:progress.created>0},{title:'Shared artwork for feedback',reached:progress.awaitingReview+progress.approved>0},{title:'Explored different materials',reached:new Set(artworks.map(a=>a.technique)).size>=2}]}
}
export function chooseGoal(role:string,goal:string){
 return role==='artist'&&goalIdeas.some(g=>g===goal)?goal:null
}
