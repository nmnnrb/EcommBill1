export type Product = {id:string;name:string;category:string;material:string;price:number;stock:number;image:string;images?:string[];tile?:number;description:string;compare?:number;badge?:string;tags?:string[];highlights?:string[];variants?:string[]};
export const products:Product[] = [
{id:'forest-mug',name:'Forest Glaze Mug',category:'Ceramics',material:'Hand-glazed stoneware',price:649,stock:14,image:'/images/market-0.webp',tile:0,badge:'Bestseller',description:'A quietly irregular stoneware mug with an earthy forest-green glaze. A generous handle and smooth rim make it an everyday favourite.',variants:['Forest green']},
{id:'gul-cushion',name:'Gul Block Print Cushion',category:'Textiles',material:'Hand-block printed cotton',price:1199,compare:1499,stock:8,image:'/images/market-1.webp',tile:1,badge:'Small batch',description:'A hand-printed cotton cushion with a trailing floral pattern and a warm rust palette. Includes a concealed zip.',variants:['45 × 45 cm','50 × 50 cm']},
{id:'surya-bowl',name:'Surya Brass Bowl',category:'Decor',material:'Hammered solid brass',price:1899,stock:5,image:'/images/market-2.webp',tile:2,description:'A footed brass bowl with a softly hammered finish. Use it to display petals, hold keepsakes, or style an entryway.'},
{id:'mitti-vases',name:'Mitti Vase Duo',category:'Decor',material:'Hand-shaped ceramic',price:2299,stock:11,image:'/images/market-3.webp',tile:3,badge:'New',description:'Two hand-shaped vases that pair naturally on a shelf. Their warm earth tones and simple silhouettes make room for dried stems.'},
{id:'chai-set',name:'Forest Chai Gift Set',category:'Gifting',material:'Hand-glazed stoneware',price:1399,stock:6,image:'/images/market-0.webp',tile:0,description:'Two glazed stoneware cups for sharing a slow chai.'},
{id:'gul-cotton',name:'Gul Cotton Cover',category:'Textiles',material:'Block-printed cotton',price:899,stock:10,image:'/images/market-1.webp',tile:1,description:'A patterned cotton cover with a soft, washed finish.'},
];
export const themes = {default:'Modern luxury',diwali:'Diwali',holi:'Holi',janmashtami:'Janmashtami',eid:'Eid',republic_day:'Republic Day',independence_day:'Independence Day',winter:'New Year / Winter Sale',sale:'Seasonal sale'};
export type ThemeId = keyof typeof themes;
export const themeDesigns:Record<ThemeId,{colors:[string,string,string];effect:string;marks:string[]}> = {
 default:{colors:['#264536','#ad783b','#f9f7f1'],effect:'Warm ivory and forest green',marks:[]},
 diwali:{colors:['#741b3c','#eebc65','#fff6e7'],effect:'Golden sparks over royal maroon',marks:['✦','✧','✴']},
 holi:{colors:['#9b255f','#25aab3','#f7ad3f'],effect:'Magenta, saffron and cyan colour bursts',marks:['●','◉','✺']},
 janmashtami:{colors:['#13646b','#83f3d5','#b7863b'],effect:'Peacock blue and teal accents',marks:['◉','◈','✧']},
 eid:{colors:['#13553d','#ffe6a0','#f2f7ed'],effect:'Emerald, crescents and warm gold',marks:['☾','✦','·']},
 republic_day:{colors:['#ea8b43','#fffaf2','#337b55'],effect:'Tiranga with navy accents',marks:['✦','▪','·']},
 independence_day:{colors:['#337b55','#fffaf2','#ea8b43'],effect:'Saffron, ivory and green ribbons',marks:['▪','✦','▪']},
 winter:{colors:['#273e70','#c4e7ff','#f0f3fb'],effect:'Midnight blue and silver confetti',marks:['❄','✧','✦']},
 sale:{colors:['#993329','#ffd59c','#fff6e9'],effect:'Rust red and champagne confetti',marks:['▪','✦','◇']},
};
export type ThemeConfig = {activeThemeId:ThemeId;scheduledThemeId?:ThemeId;startDate?:string;endDate?:string};
export type Banner = {id:string;text:string;url:string;placement:'hero'|'announcement'|'category'|'checkout';priority:number;active:boolean};
export type Category = {id:string;name:string};
export const statuses = ['Placed','Packed','Shipped','Out for delivery','Delivered'] as const;
export type OrderStatus = typeof statuses[number];
export function activeTheme(config:ThemeConfig,now=Date.now()):ThemeId {
 return config.scheduledThemeId && now>=Date.parse(config.startDate??'') && now<Date.parse(config.endDate??'') ? config.scheduledThemeId : config.activeThemeId;
}
export const money = (value:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(value);
