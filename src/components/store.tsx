'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {AnimatePresence,motion} from 'motion/react';
import {ArrowUpRight,ChevronDown,Flower2,Heart,Menu,PackageCheck,Search,ShieldCheck,ShoppingBag,SlidersHorizontal,Truck,UserRound,X} from 'lucide-react';
import {onAuthStateChanged,type User} from 'firebase/auth';
import {collection,doc,limit as queryLimit,onSnapshot,query as firestoreQuery,where} from 'firebase/firestore';
import {api,auth,firestore} from '@/lib/firebase-client';
import {activeTheme,money,products as sample,statuses,themes,themeDesigns,type Banner,type Category,type Product,type ThemeConfig,type ThemeId} from '@/lib/catalog';
import {addressSchema,price,welcome} from '@/lib/commerce';
import {Account} from './account';
import {readSampleAdmin,sampleAdminKey} from '@/lib/sample-admin';

type Line={id:string;variant:string;quantity:number};
type Address=ReturnType<typeof addressSchema.parse>;
type Order={id:string;status:string;payment:string;totals:{total:number};createdAt:string;awb?:string};
type Profile={cart:Line[];wishlist:string[];addresses:Address[]};
type Review={name:string;rating:number;text:string};
type StoreData={products:Product[];theme:ThemeConfig;banners:Banner[];categories?:Category[];demo:boolean};
const categories=['All','Ceramics','Textiles','Decor','Gifting'];
const defaults:StoreData={products:sample,theme:{activeThemeId:'default'},banners:[],demo:true};
const empty:Profile={cart:[],wishlist:[],addresses:[]};
const addressFields=[['name','Full name'],['phone','Mobile number'],['street','Street address'],['city','City'],['state','State'],['pincode','PIN code']] as const;
const errorText=(error:unknown)=>error instanceof Error?error.message:'Something went wrong.';
const keyOf=(line:Line)=>line.id+':'+line.variant;
function withSampleSettings(data:StoreData):StoreData{
 if(!data.demo)return data;
 const settings=readSampleAdmin();
 if(!settings)return data;
 return {...data,products:settings.catalog,theme:settings.theme,banners:settings.banners,categories:settings.categories};
}
function LocalImage({item}:{item:Product}){return <img src={item.image} alt={item.name} loading="lazy"/>}
function Modal({title,close,children}:{title:string;close:()=>void;children:React.ReactNode}){
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=dialog.current;el?.showModal();return()=>el?.close()},[]);
 return <dialog ref={dialog} className="dialog" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}} aria-label={title}><motion.div initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} className="dialog-body"><button className="icon close" aria-label="Close" onClick={close}><X/></button>{children}</motion.div></dialog>;
}
export default function Store(){
 const [store,setStore]=useState<StoreData>(defaults),[user,setUser]=useState<User|null>(null),[profile,setProfile]=useState<Profile>(empty),[ready,setReady]=useState(false),[synced,setSynced]=useState(false);
 const [category,setCategory]=useState('All'),[query,setQuery]=useState(''),[sort,setSort]=useState('featured'),[limit,setLimit]=useState(3000),[filters,setFilters]=useState(false),[search,setSearch]=useState(false),[mobile,setMobile]=useState(false);
 const [panel,setPanel]=useState(''),[detail,setDetail]=useState<Product|null>(null),[variant,setVariant]=useState(''),[theme,setTheme]=useState<ThemeId>('default'),[preview,setPreview]=useState<ThemeId|null>(null),[heroIndex,setHeroIndex]=useState(0);
 const [photo,setPhoto]=useState(0);
 const [orders,setOrders]=useState<Order[]>([]),[reviews,setReviews]=useState<Review[]>([]),[notice,setNotice]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[delivery,setDelivery]=useState(''),[coupon,setCoupon]=useState(''),[applied,setApplied]=useState<{code:string;discount:number}|null>(null),[selectedAddress,setSelectedAddress]=useState<Address|null>(null);
 const catalogRef=useRef<HTMLElement>(null), checkoutId=useRef(''), profileRef=useRef(profile);
 profileRef.current=profile;
 useEffect(()=>{try{const saved=localStorage.getItem('aangan-profile');if(saved)setProfile(JSON.parse(saved));const history=localStorage.getItem('aangan-orders');if(history)setOrders(JSON.parse(history));}catch{}setReady(true);if(new URLSearchParams(location.search).has('account'))setPanel('account');},[]);
 useEffect(()=>{
  if(!ready)return;
  const load=()=>api<StoreData>('store').then(data=>{
   const updated=withSampleSettings(data);
   setStore(updated);setLimit(previous=>previous===3000?Math.max(3000,...updated.products.map(p=>p.price)):previous);
  }).catch(err=>setError(errorText(err)));
  const update=(event:StorageEvent)=>{if(event.key===sampleAdminKey)setStore(current=>current.demo?withSampleSettings(defaults):current)};
  void load();window.addEventListener('storage',update);
  const timer=setInterval(load,30000);
  return()=>{clearInterval(timer);window.removeEventListener('storage',update)};
 },[ready]);
 useEffect(()=>{
  if(store.demo||!firestore)return;
  const db=firestore;
  const fallback=()=>{}; // The store API refreshes periodically if listeners are unavailable.
  const productListener=onSnapshot(firestoreQuery(collection(db,'products'),queryLimit(300)),data=>{
   const next=data.docs.map(item=>({...item.data(),id:item.id}) as Product);
   setStore(old=>({...old,products:next}));
   setDetail(old=>old?next.find(p=>p.id===old.id)??old:null);
  },fallback);
  const themeListener=onSnapshot(doc(db,'settings/storeTheme'),snap=>{if(snap.exists())setStore(old=>({...old,theme:snap.data() as ThemeConfig}));},fallback);
  const bannerListener=onSnapshot(firestoreQuery(collection(db,'banners'),queryLimit(300)),data=>setStore(old=>({...old,banners:data.docs.map(item=>({...item.data(),id:item.id}) as Banner)})),fallback);
  return ()=>{productListener();themeListener();bannerListener();};
 },[store.demo]);
 useEffect(()=>{if(!auth||!ready)return;return onAuthStateChanged(auth,next=>{setUser(next);setSynced(false);if(!next){setProfile(JSON.parse(localStorage.getItem('aangan-profile')??JSON.stringify(empty)));setOrders([]);return;}
   api<Profile>('profile').then(remote=>{const local=profileRef.current;setProfile({...remote,cart:remote.cart.length?remote.cart:local.cart,wishlist:[...new Set([...remote.wishlist,...local.wishlist])]});setSynced(true);}).catch(()=>{});
 })},[ready]);
 useEffect(()=>{if(!ready)return;if(!user)localStorage.setItem('aangan-profile',JSON.stringify(profile));else if(synced){const timer=setTimeout(()=>void api('profile',profile).catch(err=>setError(errorText(err))),500);return()=>clearTimeout(timer)}},[profile,ready,synced,user]);
 useEffect(()=>{const refresh=()=>{const next=preview??activeTheme(store.theme);setTheme(next);document.documentElement.dataset.theme=next;};refresh();const timer=setInterval(refresh,1000);return()=>clearInterval(timer)},[store.theme,preview]);
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),2700);return()=>clearTimeout(timer)},[notice]);
 useEffect(()=>{if(!user||panel!=='account')return;const load=()=>api<Order[]>('orders').then(setOrders).catch(err=>setError(errorText(err)));void load();const timer=setInterval(load,12000);return()=>clearInterval(timer)},[user,panel]);
 useEffect(()=>{
  if(!user||panel!=='account'||!firestore)return;
  return onSnapshot(firestoreQuery(collection(firestore,'orders'),where('uid','==',user.uid),queryLimit(100)),snap=>setOrders(snap.docs.map(item=>item.data() as Order).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))),()=>{});
 },[user,panel]);
 const detailId=detail?.id;
 useEffect(()=>{if(!detailId)return;setReviews([]);setDelivery('');void api<Review[]>('reviews/'+detailId).then(setReviews).catch(()=>{});},[detailId]);
 const listed=useMemo(()=>{const list=store.products.filter(p=>(category==='All'||p.category===category)&&p.price<=limit&&[p.name,p.material,p.category,...p.tags??[]].join(' ').toLowerCase().includes(query.toLowerCase().trim()));return sort==='low'?list.sort((a,b)=>a.price-b.price):sort==='high'?list.sort((a,b)=>b.price-a.price):sort==='name'?list.sort((a,b)=>a.name.localeCompare(b.name)):list},[store.products,category,query,sort,limit]);
 const banner=(placement:Banner['placement'])=>store.banners.filter(b=>b.active&&b.placement===placement).sort((a,b)=>a.priority-b.priority);
 const heroBanners=banner('hero'),hero=heroBanners[heroIndex%Math.max(1,heroBanners.length)];
 const cartItems=profile.cart.flatMap(line=>{const product=store.products.find(p=>p.id===line.id);return product?[{line,product}]:[]});
 const subtotal=cartItems.reduce((sum,{line,product})=>sum+line.quantity*product.price,0),base=price(subtotal);
 const quantity=profile.cart.reduce((sum,line)=>sum+line.quantity,0);
 function jump(next='All'){setCategory(next);setMobile(false);catalogRef.current?.scrollIntoView({behavior:'smooth'});}
 function open(name:string){setError('');setDetail(null);setPanel(name);}
 function view(p:Product){setError('');setDetail(p);setPhoto(0);setVariant(p.variants?.[0]??'');setPanel('detail');}
 function change(p:Product,selection:string,delta:number){
  const total=profile.cart.filter(line=>line.id===p.id).reduce((sum,line)=>sum+line.quantity,0);
  if(delta>0&&total>=p.stock){setNotice('No more stock available.');return;}
  setApplied(null);checkoutId.current='';
  setProfile(old=>{const key=p.id+':'+selection;const previous=old.cart.find(line=>keyOf(line)===key);return {...old,cart:previous?old.cart.map(line=>keyOf(line)===key?{...line,quantity:line.quantity+delta}:line).filter(line=>line.quantity>0):[...old.cart,{id:p.id,variant:selection,quantity:1}]};});
  if(delta>0)setNotice(p.name+' added to bag');
 }
 function wishlist(p:Product){setProfile(old=>({...old,wishlist:old.wishlist.includes(p.id)?old.wishlist.filter(id=>id!==p.id):[...old.wishlist,p.id]}));}
 async function checkDelivery(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setDelivery('Checking…');try{const data=await api<{available:boolean;days:number;source:string}>('delivery?pin='+encodeURIComponent(String(new FormData(e.currentTarget).get('pin'))));setDelivery(data.available?data.days+' business days · '+data.source:'Delivery is unavailable for this PIN code.');}catch(err){setDelivery(errorText(err))}
 }
 async function applyCoupon(){
  setError('');const code=coupon.trim().toUpperCase();if(!code){setApplied(null);return;}
  try{
   const local=store.demo?(readSampleAdmin()?.coupons.find(c=>c.code===code)??(code===welcome.code?welcome:undefined)):undefined;
   const priced=store.demo?(local?price(subtotal,local):null):await api<{discount:number}>('coupon',{code,items:profile.cart});
   if(!priced)throw new Error('Coupon code was not found.');setApplied({code,discount:priced.discount});checkoutId.current='';
  }catch(err){setApplied(null);setError(errorText(err))}
 }
 async function checkout(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setError('');setBusy(true);
  try{
   const fields=new FormData(e.currentTarget),address=addressSchema.parse(Object.fromEntries(addressFields.map(([key])=>[key,String(fields.get(key)??'')]))),method=fields.get('method')==='online'?'online':'cod';
   if(!cartItems.length)throw new Error('Your bag is empty.');
   const verify=await api<{available:boolean}>('delivery?pin='+encodeURIComponent(address.pincode));if(!verify.available)throw new Error('This PIN code is not serviceable.');
   let order:Order;
   if(store.demo){order={id:'PREVIEW-'+Date.now().toString(36).toUpperCase(),status:'Placed',payment:'Preview',totals:{total:base.total-(applied?.discount??0)},createdAt:new Date().toISOString()};const updated=[order,...orders];setOrders(updated);localStorage.setItem('aangan-orders',JSON.stringify(updated));}
   else{
    if(!user)throw new Error('Sign in before checkout.');
    checkoutId.current||=crypto.randomUUID();
    const data=await api<{order:Order;gateway?:Record<string,unknown>}>('checkout',{items:profile.cart,address,method,requestId:checkoutId.current,code:applied?.code});
    order=data.order;if(data.gateway){await checkoutPayment(data.gateway);setNotice('Payment submitted. Check your order for confirmation.');}
    setOrders(old=>[order,...old.filter(o=>o.id!==order.id)]);
   }
   setProfile(old=>({...old,cart:[],addresses:fields.get('save')&&user?[address,...old.addresses.filter(a=>a.street!==address.street)].slice(0,8):old.addresses}));setApplied(null);checkoutId.current='';open('account');
  }catch(err){setError(errorText(err));}finally{setBusy(false)}
 }
 return <div className="site">
 <div className="announcement">{banner('announcement')[0]?<a href={banner('announcement')[0].url}>{banner('announcement')[0].text}</a>:<>Complimentary shipping on orders over ₹1,499 <span>✦</span> Thoughtfully made in India</>}</div>
 <header className="header"><div className="shell navbar"><button className="icon mobile-only" aria-label="Menu" onClick={()=>setMobile(!mobile)}><Menu/></button><a className="brand" href="/"><span className="brand-icon"><Flower2 size={23}/></span><span>aangan<span className="brand-dot">.</span><small>MARKET</small></span></a>
 <nav aria-label="Main navigation"><button onClick={()=>jump()}>Shop all</button><button onClick={()=>jump('Ceramics')}>Ceramics</button><button onClick={()=>jump('Textiles')}>Textiles</button><button onClick={()=>jump('Decor')}>Home décor</button><button onClick={()=>jump('Gifting')}>Gifting</button></nav>
 <div className="actions"><button className="icon" aria-label="Search" onClick={()=>setSearch(!search)}><Search/></button><button className="icon hide-mobile" aria-label="Account" onClick={()=>open('account')}><UserRound/></button><button className="icon hide-mobile" aria-label="Wishlist" onClick={()=>open('wishlist')}><Heart/></button><button className="icon bag-icon" aria-label={quantity+' items in shopping bag'} onClick={()=>open('bag')}><ShoppingBag/>{quantity>0&&<b>{quantity}</b>}</button></div></div>
 {mobile&&<div className="mobile-menu">{categories.map(cat=><button onClick={()=>jump(cat)} key={cat}>{cat==='All'?'Shop all':cat}</button>)}<button onClick={()=>{setMobile(false);open('account')}}>Account</button><button onClick={()=>{setMobile(false);open('wishlist')}}>Wishlist</button></div>}
 <AnimatePresence>{search&&<motion.div className="searchbar shell" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}><Search size={18}/><input autoFocus aria-label="Search products" placeholder="Search mugs, cushions, gifts…" value={query} onChange={e=>{setQuery(e.target.value);setCategory('All')}} onKeyDown={e=>{if(e.key==='Enter'){jump();setSearch(false)}}}/>{query&&<div className="suggestions">{listed.slice(0,5).map(p=><button key={p.id} onClick={()=>{view(p);setSearch(false)}}>{p.name}</button>)}{!listed.length&&<span>No matches</span>}</div>}</motion.div>}</AnimatePresence></header>
 <main className="shell">
 <section className="hero">
 <div className="hero-shade"/>{theme!=='default'&&<div className="festive" data-effect={theme} key={theme} aria-hidden="true">{Array.from({length:15},(_,i)=><i key={i} style={{left:(7+i*6)+'%',animationDelay:(i*.47)+'s',top:(i*19%87)+'%'}}>{themeDesigns[theme].marks[i%3]}</i>)}</div>}
 <motion.div className="hero-content" initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{duration:.65}}><span className="hero-label">{theme==='default'?'THE ART OF EVERYDAY LIVING':themes[theme].toUpperCase()+' COLLECTION'}</span><h1 className={hero?'promo-headline':undefined}>{hero?hero.text:<>Make home<br/>feel <em>like you.</em></>}</h1>{!hero&&<p>Thoughtful objects for slow mornings, shared tables, and the rituals in between.</p>}{hero?<a className="light-button promo-button" href={hero.url}>Explore offer</a>:<button className="light-button" onClick={()=>jump()}>Explore the collection <ArrowUpRight size={17}/></button>}</motion.div>
 <div className="hero-index">{heroBanners.length>1?<div className="hero-dots">{heroBanners.map((b,i)=><button aria-label={'Promotion '+(i+1)} data-active={i===heroIndex%heroBanners.length} key={b.id} onClick={()=>setHeroIndex(i)}/>)}</div>:<>THE HOME EDIT <span>01 / 01</span></>}</div>
 </section>
 <div className="benefits"><div><Flower2/><span>Rooted in craft<small>Small batches, made with care</small></span></div><div><Truck/><span>Ships across India<small>Free delivery above ₹1,499</small></span></div><div><ShieldCheck/><span>Flexible checkout<small>UPI, cards and cash on delivery</small></span></div><div><PackageCheck/><span>Track your order<small>Updates from checkout to doorstep</small></span></div></div>
 <section id="collection" className="collection" ref={catalogRef}>
 <div className="collection-heading"><div><div className="eyebrow">THE AANGAN COLLECTION</div><h2>Objects with a story</h2></div><span>{listed.length} {listed.length===1?'piece':'pieces'}</span></div>
 {banner('category')[0]&&<a className="offer" href={banner('category')[0].url}>{banner('category')[0].text}</a>}
 <div className="collection-tools"><div className="pills" aria-label="Categories">{[...new Set([...categories,...(store.categories??[]).map(c=>c.name),...store.products.map(p=>p.category)])].map(cat=><button key={cat} aria-pressed={category===cat} className={category===cat?'selected':''} onClick={()=>setCategory(cat)}>{cat==='All'?'All pieces':cat}</button>)}</div><div className="sort"><button className="ghost" onClick={()=>setFilters(!filters)} aria-expanded={filters}><SlidersHorizontal size={15}/> Filters</button><label aria-label="Sort products"><select aria-label="Sort products" value={sort} onChange={e=>setSort(e.target.value)}><option value="featured">Featured</option><option value="low">Price low to high</option><option value="high">Price high to low</option><option value="name">Name A–Z</option></select><ChevronDown size={14}/></label></div></div>
 {filters&&<div className="filter-panel"><label>Maximum price {money(limit)}<input type="range" min={500} max={Math.max(3000,...store.products.map(p=>p.price))} step={50} value={limit} onChange={e=>setLimit(Number(e.target.value))}/></label><button className="text-link" onClick={()=>{setLimit(Math.max(3000,...store.products.map(p=>p.price)));setQuery('');setCategory('All')}}>Reset filters</button></div>}
 {query&&<p>Results for “{query}” <button className="text-link" onClick={()=>setQuery('')}>Clear</button></p>}
 {error&&!panel&&<p role="alert" className="error">{error}</p>}
 <motion.div layout className="product-grid">{listed.map(p=><motion.article layout key={p.id} className="product" initial={{opacity:0}} animate={{opacity:1}}><div className="product-photo"><button className="image-button" onClick={()=>view(p)}><LocalImage item={p}/></button>{p.badge&&<span className="product-badge">{p.badge}</span>}<button className="heart icon" aria-label={(profile.wishlist.includes(p.id)?'Remove from':'Add to')+' wishlist'} aria-pressed={profile.wishlist.includes(p.id)} onClick={()=>wishlist(p)}><Heart fill={profile.wishlist.includes(p.id)?'currentColor':'none'}/></button></div><div className="product-info"><button className="product-name" onClick={()=>view(p)}>{p.name}</button><p>{p.material}</p><div className="product-bottom"><strong>{money(p.price)} {p.compare&&<del>{money(p.compare)}</del>}</strong><button className="add-button" disabled={!p.stock} aria-label={'Add '+p.name+' to bag'} onClick={()=>p.variants?.length&&p.variants.length>1?view(p):change(p,p.variants?.[0]??'',1)}>{p.stock?'+':'Sold out'}</button></div></div></motion.article>)}</motion.div>
 {!listed.length&&<div className="empty"><h3>No pieces found</h3><p>Try another category, search term, or price range.</p></div>}
 </section></main>
 <footer><div className="shell footer-grid"><div><a className="brand" href="/"><span className="brand-icon"><Flower2 size={23}/></span>aangan.</a><p>Homewares from across India.</p></div><div><button onClick={()=>open('account')}>My orders</button><a href="/admin">Store admin</a></div><label>Festival preview<select value={preview??''} onChange={e=>setPreview(e.target.value as ThemeId||null)}><option value="">Store theme</option>{Object.entries(themes).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label></div></footer>
 {notice&&<div role="status" className="toast">{notice}</div>}
 {panel&&<Modal title={panel} close={()=>{setPanel('');setDetail(null)}}>
 {panel==='detail'&&detail&&<div className="stack"><div className="detail-photo"><LocalImage item={{...detail,image:detail.images?.[photo]??detail.image}}/></div>{detail.images&&detail.images.length>1&&<div className="pills">{detail.images.map((_,i)=><button key={i} aria-pressed={photo===i} onClick={()=>setPhoto(i)}>Photo {i+1}</button>)}</div>}<h2>{detail.name}</h2><strong>{money(detail.price)}</strong><p>{detail.description}</p>{detail.highlights?.length?<ul>{detail.highlights.map(x=><li key={x}>{x}</li>)}</ul>:null}<p className="stock">{detail.stock?detail.stock+' in stock':'Sold out'}</p>{detail.variants?.length?<label>Option<select value={variant} onChange={e=>setVariant(e.target.value)}>{detail.variants.map(x=><option key={x}>{x}</option>)}</select></label>:null}<button className="primary" disabled={!detail.stock} onClick={()=>change(detail,variant,1)}>Add to bag</button><form className="inline" onSubmit={checkDelivery}><input aria-label="Delivery PIN code" name="pin" placeholder="Delivery PIN code" pattern="[1-9][0-9]{5}" inputMode="numeric" required/><button className="ghost">Check</button></form>{delivery&&<p role="status">{delivery}</p>}<h3>Reviews</h3>{reviews.length?reviews.map((r,i)=><div key={i}><strong>{r.name} · {r.rating}/5</strong><p>{r.text}</p></div>):<p>No reviews yet.</p>}{user&&<form className="stack" onSubmit={async e=>{e.preventDefault();const data=new FormData(e.currentTarget);try{await api('reviews/'+detail.id,{rating:Number(data.get('rating')),text:data.get('text')});setReviews(await api('reviews/'+detail.id));setNotice('Review saved.');}catch(err){setError(errorText(err));}}}><label>Rating<select name="rating">{[5,4,3,2,1].map(n=><option key={n}>{n}</option>)}</select></label><textarea aria-label="Review" name="text" minLength={5} required/><button className="ghost">Post review</button></form>}</div>}
 {panel==='wishlist'&&<div className="stack"><h2>Wishlist</h2>{profile.wishlist.length?store.products.filter(p=>profile.wishlist.includes(p.id)).map(p=><div className="line" key={p.id}><button className="text-link" onClick={()=>view(p)}>{p.name}</button><button className="icon" aria-label={'Remove '+p.name} onClick={()=>wishlist(p)}><X size={16}/></button></div>):<p>Save something you love with the heart button.</p>}</div>}
 {(panel==='bag'||panel==='checkout')&&<div className="stack"><h2>{panel==='bag'?'Your bag':'Checkout'}</h2>{!cartItems.length?<p>Your bag is empty.</p>:<>{cartItems.map(({line,product})=><div className="line" key={keyOf(line)}><span>{product.name}<small>{line.variant} {money(product.price)}</small></span><div className="quantity"><button aria-label={'Remove one '+product.name} onClick={()=>change(product,line.variant,-1)}>−</button><span>{line.quantity}</span><button aria-label={'Add one '+product.name} onClick={()=>change(product,line.variant,1)}>+</button></div></div>)}<div className="inline"><input aria-label="Coupon code" value={coupon} placeholder="Coupon code" onChange={e=>setCoupon(e.target.value)}/><button className="ghost" onClick={()=>void applyCoupon()}>Apply</button></div>{store.demo&&<small>Sample store coupon: AANGAN10</small>}<div className="line"><span>Subtotal</span><strong>{money(base.subtotal)}</strong></div><div className="line"><span>Delivery</span><strong>{base.delivery?money(base.delivery):'Free'}</strong></div>{applied&&<div className="line"><span>{applied.code}</span><strong>−{money(applied.discount)}</strong></div>}<div className="line total"><span>Total</span><strong>{money(base.total-(applied?.discount??0))}</strong></div>
 {panel==='bag'?<button className="primary" onClick={()=>open(!store.demo&&!user?'account':'checkout')}>Continue to checkout</button>:<>{banner('checkout')[0]&&<a className="offer" href={banner('checkout')[0].url}>{banner('checkout')[0].text}</a>}{store.demo&&<p className="offer">Sample checkout. No payment, shipment, or real order will be created.</p>}{profile.addresses.length>0&&<label>Saved address<select aria-label="Use saved address" onChange={e=>setSelectedAddress(profile.addresses[Number(e.target.value)]??null)}><option value="">Enter a new address</option>{profile.addresses.map((a,i)=><option value={i} key={i}>{a.street}, {a.city}</option>)}</select></label>}<form key={selectedAddress?.street??'new'} className="stack" onSubmit={checkout}>{addressFields.map(([key,label])=><label key={key}>{label}<input name={key} defaultValue={selectedAddress?.[key]} required minLength={key==='street'?5:2} pattern={key==='pincode'?'[1-9][0-9]{5}':key==='phone'?'[6-9][0-9]{9}':undefined}/></label>)}{user&&<label className="inline"><input type="checkbox" name="save"/> Save address</label>}<label>Payment<select name="method"><option value="cod">Cash on delivery</option>{!store.demo&&<option value="online">UPI, cards, wallets or net banking</option>}</select></label><button className="primary" disabled={busy}>{busy?'Processing…':store.demo?'Place sample order':'Place order'}</button></form></>}</>}</div>}
 {panel==='account'&&<div className="stack"><Account user={user}/>{(user||store.demo)&&<><h3>Order history</h3>{orders.length?orders.map(order=><article className="order-card" key={order.id}><strong>{order.id.startsWith('PREVIEW')?order.id:order.id.slice(0,8).toUpperCase()} · {money(order.totals.total)}</strong><p>{order.payment} {order.awb&&'· AWB '+order.awb}</p><ol className="timeline">{statuses.map((stage,i)=><li data-done={i<=statuses.indexOf(order.status as typeof statuses[number])} key={stage}>{stage}</li>)}</ol></article>):<p>No orders yet.</p>}</>}</div>}
 {error&&<p className="error" role="alert">{error}</p>}
 </Modal>}
 </div>
}
async function checkoutPayment(options:Record<string,unknown>){
 type Razorpay = new(options:Record<string,unknown>)=>{open():void};
 const gatewayWindow=window as Window & {Razorpay?:Razorpay};
 if(!gatewayWindow.Razorpay)await new Promise<void>((resolve,reject)=>{const script=document.createElement('script');script.src='https://checkout.razorpay.com/v1/checkout.js';script.onload=()=>resolve();script.onerror=()=>reject(new Error('Razorpay checkout could not load.'));document.head.appendChild(script)});
 await new Promise<void>((resolve,reject)=>{const Gateway=gatewayWindow.Razorpay;if(!Gateway){reject(new Error('Checkout is unavailable.'));return;}new Gateway({...options,name:'Aangan Market',handler:()=>resolve(),modal:{ondismiss:()=>reject(new Error('Payment was closed. Your reserved order remains pending.'))}}).open()});
}
