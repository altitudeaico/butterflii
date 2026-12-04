export const galleryWorks = [
 {id:'8870a6a1-ba33-4b0f-870d-ef2494b4cd90',slug:'wedding-gift',
 imageSrc:'assets/art-wedding-gift-prepared.jpg',
 cardImageSrc:'assets/art-wedding-gift-portrait.jpg',title:'Wedding Gift',titleIsWorking:true,description:'An original painting by Elsie, created as a wedding gift. Soft green and gold abstract shapes, scattered white marks and visible painted texture.',orientation:'landscape',cardOrientation:'portrait',imageFit:'contain',cardPosition:'bottom-left',mobileCardPosition:'bottom-left'},
{
  "id": "24cf849e-ea4d-457e-ad33-c34d21bc3032",
  "slug": "golden-hour",
  "imageSrc": "assets/art-golden-hour-prepared.jpg",
  "cardImageSrc": "assets/art-golden-hour-portrait.jpg",
  "imageFit": "contain",
  "title": "Golden Hour",
  "titleIsWorking": true,
  "description": "A figure in white carrying a pot beneath a wide golden sun, with trees silhouetted against an orange and yellow sky.",
  "cardPosition": "top-right",
  "mobileCardPosition": "top-right"
},
  {
    "slug": "lemons",
    "imageSrc": "assets/art-lemons-prepared.jpg",
    "cardImageSrc": "assets/art-lemons-portrait.jpg",
    "imageFit": "contain",
    "title": "Lemons",
    "description": "Yellow lemons and dark green leaves against lilac and white stripes.",
    "cardPosition": "bottom-left",
    "mobileCardPosition": "bottom-left"
  },
  {
    "slug": "purple-abstract",
    "imageSrc": "assets/art-purple-abstract-prepared.jpg",
    "cardImageSrc": "assets/art-purple-abstract-portrait.jpg",
    "imageFit": "contain",
    "title": "Purple abstract",
    "description": "Purple waves beneath a pink and gold sky.",
    "cardPosition": "bottom-left",
    "mobileCardPosition": "bottom-left"
  },
  {
    "slug": "giraffe",
    "imageSrc": "assets/art-giraffe-prepared.jpg",
    "cardImageSrc": "assets/art-giraffe-portrait.jpg",
    "imageFit": "contain",
    "title": "Giraffe",
    "description": "A giraffe set against a colourful evening sky.",
    "cardPosition": "bottom-right",
    "mobileCardPosition": "bottom-right"
  },
  {
    "slug": "turtle-in-the-sea",
    "imageSrc": "assets/art-turtle-in-the-sea-prepared.jpg",
    "cardImageSrc": "assets/art-turtle-in-the-sea-portrait.jpg",
    "imageFit": "contain",
    "title": "Turtle in the sea",
    "description": "A sea turtle moving through blue water.",
    "cardPosition": "top-left",
    "mobileCardPosition": "top-left"
  },
  {
    "slug": "sunset",
    "imageSrc": "assets/art-sunset-prepared.jpg",
    "cardImageSrc": "assets/art-sunset-portrait.jpg",
    "imageFit": "contain",
    "title": "Sunset",
    "description": "Palm trees against a pink and gold horizon.",
    "cardPosition": "top-left",
    "mobileCardPosition": "top-left"
  },
  {
    "slug": "red-sky",
    "imageSrc": "assets/art-red-sky-prepared.jpg",
    "cardImageSrc": "assets/art-red-sky-portrait.jpg",
    "imageFit": "contain",
    "title": "Red Sky",
    "description": "A warm red sky above painted waves.",
    "cardPosition": "bottom-left",
    "mobileCardPosition": "bottom-left"
  },
  {
    "slug": "starfish",
    "imageSrc": "assets/art-starfish-prepared.jpg",
    "cardImageSrc": "assets/art-starfish-portrait.jpg",
    "imageFit": "contain",
    "title": "Starfish",
    "description": "Starfish, leaning palms and a golden shore.",
    "cardPosition": "top-left",
    "mobileCardPosition": "top-left"
  },
  {
    "slug": "bubbles",
    "imageSrc": "assets/art-bubbles-prepared.jpg",
    "cardImageSrc": "assets/art-bubbles-portrait.jpg",
    "imageFit": "contain",
    "title": "Bubbles",
    "description": "Violet bubbles against a pale background.",
    "cardPosition": "bottom-left",
    "mobileCardPosition": "bottom-left"
  },
  {
    "slug": "abstract",
    "imageSrc": "assets/art-abstract-prepared.jpg",
    "cardImageSrc": "assets/art-abstract-portrait.jpg",
    "imageFit": "contain",
    "title": "Abstract",
    "description": "Ribbons of pink, gold and lilac.",
    "cardPosition": "bottom-left",
    "mobileCardPosition": "bottom-left"
  }
];
export function paginate(items,page,size){
 if(!Number.isInteger(size)||size<1)throw Error('Invalid page size');
 const pages=Math.max(1,Math.ceil(items.length/size));
 const current=Math.min(pages,Math.max(1,Number.isFinite(Number(page))?Math.floor(Number(page)):1));
 const start=(current-1)*size;
 return {page:current,pages,start,items:items.slice(start,start+size),total:items.length};
}
export function pageForAnchor(page,oldSize,newSize){return Math.floor(((Math.max(1,page)-1)*oldSize)/newSize)+1;}
