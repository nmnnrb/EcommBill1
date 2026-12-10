'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {onAuthStateChanged,type User} from 'firebase/auth';
import {getDownloadURL,ref,uploadBytes} from 'firebase/storage';
import {ArrowDown,ArrowUp,Flower2,Plus} from 'lucide-react';
import {auth,api,storage} from '@/lib/firebase-client';
import {activeTheme,products,money,statuses,themes,themeDesigns,type Banner,type Category,type Product,type ThemeConfig,type ThemeId} from '@/lib/catalog';
import {type Coupon} from '@/lib/commerce';
import {readSampleAdmin,sampleAdminKey} from '@/lib/sample-admin';
import {Account} from './account';

type AdminOrder={id:string;status:string;payment:string;method:string;totals:{total:number};address:{name:string;pincode:string};awb?:string;shipmentId?:number};
type Delivery={processing:number;zones:{prefix:string;days:number}[]};
type Overview={catalog:Product[];categories:Category[];coupons:Coupon[];banners:Banner[];orders:AdminOrder[];theme:ThemeConfig;delivery:Delivery};
type Suggestion={title:string;description:string;highlights:string[];seoTags:string[]};
const initial:Overview={catalog:products,categories:[],coupons:[],banners:[],orders:[],theme:{activeThemeId:'default'},delivery:{processing:1,zones:[]}};
const tabs=['Inventory','Categories','Orders','Festival themes','Banners','Coupons','Delivery'] as const;
const productDefaults:Product={id:'',name:'',category:'Ceramics',material:'',description:'',price:0,stock:0,image:'/images/market-0.webp'};
const slug=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const keys=(value:string)=>value.split(',').map(v=>v.trim()).filter(Boolean);
const placements={hero:'Homepage hero',announcement:'Announcement bar',category:'Collection strip',checkout:'Checkout'};
function fields(e:FormEvent<HTMLFormElement>){e.preventDefault();return new FormData(e.currentTarget)}
function localDate(value?:string){if(!value)return '';const t=new Date(value);return new Date(t.getTime()-t.getTimezoneOffset()*60000).toISOString().slice(0,16)}
export default function Admin(){
 const [user,setUser]=useState<User|null>(null),[allowed,setAllowed]=useState(false),[data,setData]=useState(initial),[tab,setTab]=useState<typeof tabs[number]>('Inventory'),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [edit,setEdit]=useState<Product|null>(null),[ai,setAi]=useState<Suggestion|null>(null),[specs,setSpecs]=useState(''),[banner,setBanner]=useState<Banner|null>(null),[coupon,setCoupon]=useState<Coupon|null>(null);
 const [category,setCategory]=useState<Category|null>(null),[labels,setLabels]=useState<Record<string,string>>({});
 const [sampleReady,setSampleReady]=useState(false);
 const [clock,setClock]=useState(0);
 useEffect(()=>{setClock(Date.now());const timer=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(timer)},[]);
 useEffect(()=>{
  if(auth)return;
  const saved=readSampleAdmin();
  if(saved)setData({...saved,orders:[]});
  else try{const theme=localStorage.getItem('aangan-demo-theme');if(theme)setData(old=>({...old,theme:JSON.parse(theme)}));}catch{}
  setSampleReady(true);
 },[]);
 useEffect(()=>{
  if(auth||!sampleReady)return;
  const {catalog,categories,coupons,banners,theme,delivery}=data;
  localStorage.setItem(sampleAdminKey,JSON.stringify({catalog,categories,coupons,banners,theme,delivery}));
 },[data,sampleReady]);
 useEffect(()=>{if(!auth)return;return onAuthStateChanged(auth,next=>{setUser(next);setAllowed(false);if(next)void api<Overview>('admin/overview').then(value=>{setData(value);setAllowed(true);setMessage('')}).catch(err=>setMessage(err.message));});},[]);
 async function act(work:()=>Promise<unknown>,success:string){
  setBusy(true);setMessage('');
  try{await work();setMessage(success)}catch(err){setMessage(err instanceof Error?err.message:'The action failed.')}finally{setBusy(false)}
 }
 async function refresh(){if(auth)setData(await api<Overview>('admin/overview'));}
 async function save(path:string,body:unknown,update:()=>void){if(auth){await api('admin/'+path,body);await refresh()}else update()}
 function remove(path:string,id:string){if(!confirm('Remove this entry?'))return;void act(async()=>{if(auth){await api('admin/'+path+'/'+id,undefined,'DELETE');await refresh()}else setData(old=>path==='products'?{...old,catalog:old.catalog.filter(x=>x.id!==id)}:path==='banners'?{...old,banners:old.banners.filter(x=>x.id!==id)}:{...old,coupons:old.coupons.filter(x=>x.code!==id)})},'Removed.')}
 function saveProduct(e:FormEvent<HTMLFormElement>){
  const form=fields(e);if(!edit)return;
  void act(async()=>{const attachments=form.getAll('photos').filter((file):file is File=>file instanceof File&&file.size>0);let image=edit.image;let images=edit.images??[];
   if(attachments.length){if(!storage)throw new Error('Configure Firebase Storage to upload product photos.');if(attachments.length>8||attachments.some(file=>!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5_000_000))throw new Error('Upload up to eight JPG, PNG, or WebP images under 5 MB each.');
    const bucket=storage;images=await Promise.all(attachments.map(async file=>{const loc=ref(bucket,'catalog/'+crypto.randomUUID());await uploadBytes(loc,file,{contentType:file.type});return getDownloadURL(loc)}));image=images[0];
   }
   const record={...edit,id:edit.id||slug(edit.name)+'-'+crypto.randomUUID().slice(0,8),image,images};
   await save('products',record,()=>setData(old=>({...old,catalog:[...old.catalog.filter(p=>p.id!==record.id),record]})));setEdit(null);setAi(null);
  },'Product saved.');
 }
 async function generate(){if(!edit)return;await act(async()=>setAi(await api<Suggestion>('admin/ai/generate-product',{name:edit.name,category:edit.category,specs})), 'Review the suggested product copy.')}
 function merge(mode:'use'|'merge'|'keep'){
  if(ai&&edit&&mode!=='keep')setEdit({...edit,name:mode==='use'?ai.title:edit.name,description:mode==='use'?ai.description:[edit.description,ai.description].filter(Boolean).join('\n\n'),highlights:mode==='use'?ai.highlights:[...new Set([...(edit.highlights??[]),...ai.highlights])],tags:mode==='use'?ai.seoTags:[...new Set([...(edit.tags??[]),...ai.seoTags])]});setAi(null);
 }
 function saveTheme(e:FormEvent<HTMLFormElement>){const f=fields(e),start=String(f.get('start')),end=String(f.get('end')),scheduled=String(f.get('scheduled')) as ThemeId;void act(async()=>{if(scheduled&&(!start||!end||new Date(start)>=new Date(end)))throw new Error('Enter a start and end time for the scheduled theme.');
  const config:ThemeConfig={activeThemeId:String(f.get('active')) as ThemeId,...(scheduled?{scheduledThemeId:scheduled,startDate:new Date(start).toISOString(),endDate:new Date(end).toISOString()}:{} )};
  await save('theme',config,()=>{setData(old=>({...old,theme:config}));localStorage.setItem('aangan-demo-theme',JSON.stringify(config))});},'Theme settings saved.')}
 function activateTheme(id:ThemeId){
  const theme={...data.theme,activeThemeId:id};
  void act(async()=>{await save('theme',theme,()=>setData(old=>({...old,theme})))},'Base theme set to '+themes[id]+'.');
 }
 function toggleBanner(record:Banner){
  const value={...record,active:!record.active};
  void act(async()=>{await save('banners',value,()=>setData(old=>({...old,banners:old.banners.map(item=>item.id===value.id?value:item)})))},value.active?'Banner is visible.':'Banner is hidden.');
 }
 function rankBanner(record:Banner,direction:number){
  const group=data.banners.filter(b=>b.placement===record.placement).sort((a,b)=>a.priority-b.priority||a.id.localeCompare(b.id));
  const i=group.findIndex(b=>b.id===record.id);
  if(!group[i+direction])return;
  [group[i],group[i+direction]]=[group[i+direction],group[i]];
  const values=group.map((b,priority)=>({id:b.id,priority}));
  const rank=new Map(values.map(value=>[value.id,value.priority]));
  void act(async()=>{
   await save('banner-order',values,()=>{
    setData(old=>({...old,banners:old.banners.map(b=>({...b,priority:rank.get(b.id)??b.priority}))}));
   });
  },'Banner order updated.');
 }
 function saveCategory(e:FormEvent<HTMLFormElement>){
  const name=String(fields(e).get('name')).trim();if(!category)return;
  const record={...category,name};
  void act(async()=>{await save('categories',record,()=>setData(old=>({...old,categories:[...old.categories.filter(c=>c.id!==record.id),record],catalog:old.catalog.map(p=>p.category===category.name?{...p,category:name}:p)})));setCategory(null)},'Category saved.');
 }
 function deleteCategory(value:Category){
  if(!confirm('Remove this category?'))return;
  void act(async()=>{if(data.catalog.some(p=>p.category===value.name))throw new Error('Move linked products to another category first.');if(auth){await api('admin/categories/'+value.id,undefined,'DELETE');await refresh();}else setData(old=>({...old,categories:old.categories.filter(c=>c.id!==value.id)}));},'Category removed.');
 }
 function shipping(e:FormEvent<HTMLFormElement>,order:AdminOrder){
  const form=fields(e),operation=String(form.get('operation'));
  void act(async()=>{
   const result=await api<{url?:string}>('admin/shipping/'+order.id,{operation,shipmentId:Number(form.get('shipmentId')),courierId:Number(form.get('courierId'))||undefined});
   if(result.url)setLabels(old=>({...old,[order.id]:result.url!}));else await refresh();
  },operation==='label'?'Label ready.':'AWB assigned.');
 }
 return <main className="shell admin"><div className="admin-top"><a className="brand" href="/"><span className="brand-icon"><Flower2 size={22}/></span>aangan.</a><a className="ghost" href="/">View storefront</a></div><h2>Store dashboard</h2>
 {auth&&!allowed?<section><Account user={user}/>{message&&<p role="alert" className="error">{message}</p>}</section>:<>
 {!auth&&<p className="offer">Sample dashboard. Changes are saved in this browser and shown on the sample storefront. Connect Firebase to publish changes for all shoppers.</p>}
 <div className="admin-card-grid"><div className="admin-box"><small>Catalog</small><h3>{data.catalog.length} products</h3></div><div className="admin-box"><small>Inventory alerts</small><h3>{data.catalog.filter(p=>p.stock<=5).length} low or out of stock</h3></div></div>
 <div className="pills admin-tabs">{tabs.map(name=><button className={tab===name?'selected':''} key={name} onClick={()=>{setTab(name);setMessage('')}}>{name}</button>)}</div>
 {message&&<p role="status" className="offer">{message}</p>}
 {tab==='Inventory'&&<section className="stack"><div className="line"><h3>Products</h3><button className="primary" onClick={()=>{setEdit({...productDefaults});setAi(null)}}><Plus size={16}/> New product</button></div>
 <div className="table-scroll"><table><thead><tr><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Actions</th></tr></thead><tbody>{data.catalog.map(p=><tr key={p.id}><td>{p.name}</td><td>{p.category}</td><td>{money(p.price)}</td><td>{p.stock===0?'Sold out':p.stock<=5?p.stock+' · Low':p.stock}</td><td><button className="text-link" onClick={()=>{setEdit(p);setAi(null)}}>Edit</button> · <button className="text-link" onClick={()=>remove('products',p.id)}>Delete</button></td></tr>)}</tbody></table></div>
 {edit&&<form className="stack" onSubmit={saveProduct}><h3>{edit.id?'Edit product':'New product'}</h3><div className="form-grid">
 <label>Name<input required value={edit.name} onChange={e=>setEdit({...edit,name:e.target.value})}/></label><label>Category<input required value={edit.category} onChange={e=>setEdit({...edit,category:e.target.value})}/></label>
 <label>Price in ₹<input required type="number" min="1" value={edit.price} onChange={e=>setEdit({...edit,price:Number(e.target.value)})}/></label><label>Available stock<input required type="number" min="0" value={edit.stock} onChange={e=>setEdit({...edit,stock:Number(e.target.value)})}/></label>
 <label>Material<input value={edit.material} onChange={e=>setEdit({...edit,material:e.target.value})}/></label><label>Variants, comma separated<input value={edit.variants?.join(', ')??''} onChange={e=>setEdit({...edit,variants:e.target.value.split(',')})} onBlur={()=>setEdit({...edit,variants:(edit.variants??[]).map(x=>x.trim()).filter(Boolean)})}/></label>
 <label>Image URL<input required value={edit.image} onChange={e=>setEdit({...edit,image:e.target.value})}/></label><label>Upload product images<input type="file" name="photos" multiple accept="image/png,image/jpeg,image/webp"/></label></div>
 <label>Description<textarea value={edit.description} onChange={e=>setEdit({...edit,description:e.target.value})}/></label><label>Product specs for Gemini<textarea value={specs} onChange={e=>setSpecs(e.target.value)}/></label>
 <button className="ghost" type="button" disabled={busy||!auth||!edit.name} onClick={()=>void generate()}>Generate with AI</button>
 {ai&&<div className="stack"><div className="comparison"><div><strong>Original</strong><p>{edit.description||'No description yet.'}</p></div><div><strong>{ai.title}</strong><p>{ai.description}</p><ul>{ai.highlights.map(x=><li key={x}>{x}</li>)}</ul></div></div><div className="inline">{(['use','merge','keep'] as const).map(mode=><button className="ghost" type="button" key={mode} onClick={()=>merge(mode)}>{mode==='use'?'Use AI version':mode==='merge'?'Merge':'Keep original'}</button>)}</div></div>}
 <div className="inline"><button className="primary" disabled={busy}>Save product</button><button className="ghost" type="button" onClick={()=>{setEdit(null);setAi(null)}}>Cancel</button></div></form>}</section>}
 {tab==='Categories'&&<section className="stack"><div className="line"><h3>Categories</h3><button className="primary" onClick={()=>setCategory({id:crypto.randomUUID(),name:''})}>New category</button></div>{data.categories.map(c=><div className="line" key={c.id}><span>{c.name}</span><button className="text-link" onClick={()=>setCategory(c)}>Edit</button><button className="text-link" onClick={()=>deleteCategory(c)}>Delete</button></div>)}{category&&<form key={category.id} className="stack" onSubmit={saveCategory}><label>Category name<input name="name" defaultValue={category.name} minLength={2} maxLength={40} required/></label><button className="primary" disabled={busy}>Save category</button></form>}</section>}
 {tab==='Orders'&&<section className="stack"><h3>Orders and tracking</h3>{data.orders.length?data.orders.map(order=><article key={order.id}><form className="admin-box stack" onSubmit={e=>{const f=fields(e);void act(async()=>{await api('admin/orders/'+order.id,{status:f.get('status'),awb:f.get('awb')});await refresh()},'Order updated.')}}><strong>{order.address.name} · {order.address.pincode} · {money(order.totals.total)}</strong><p>{order.id} · {order.payment}</p><div className="form-grid"><label>Status<select name="status" defaultValue={order.status}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label><label>Shiprocket AWB<input name="awb" defaultValue={order.awb}/></label></div><button className="primary" disabled={busy||order.payment==='Pending'}>Save tracking</button></form><form className="admin-box stack" onSubmit={e=>shipping(e,order)}><div className="form-grid"><label>Shiprocket shipment ID<input name="shipmentId" type="number" min="1" required defaultValue={order.shipmentId}/></label><label>Courier ID (optional)<input name="courierId" type="number" min="1"/></label></div><label>Shipment action<select name="operation"><option value="awb">Assign AWB</option><option value="label">Generate label</option></select></label><button className="ghost" disabled={busy||order.payment==="Pending"}>Run shipment action</button>{labels[order.id]&&<a className="text-link" href={labels[order.id]} target="_blank" rel="noreferrer">Open shipping label</a>}</form></article>):<p>No customer orders yet.</p>}</section>}
 {tab==='Festival themes'&&<section className="stack"><div className="line"><div><h3>Festival themes</h3><p>Live now · {themes[activeTheme(data.theme,clock)]}</p></div><a className="ghost" href="/" target="_blank" rel="noreferrer">Open storefront</a></div>
 <div className="theme-grid">{(Object.keys(themes) as ThemeId[]).map(id=><article className="theme-card" key={id}>
 <div className="swatches" aria-hidden="true">{themeDesigns[id].colors.map(color=><i key={color} style={{background:color}}/>)}</div>
 <strong>{themes[id]}</strong><p>{themeDesigns[id].effect}</p>
 <button className={data.theme.activeThemeId===id?'primary':'ghost'} disabled={busy||data.theme.activeThemeId===id} onClick={()=>activateTheme(id)}>{data.theme.activeThemeId===id?'Current base theme':'Activate '+themes[id]}</button>
 </article>)}</div><form className="stack" key={JSON.stringify(data.theme)} onSubmit={saveTheme}><h3>Schedule a theme</h3><p>A scheduled theme overrides the base theme during this window. Times use your device time zone.</p><div className="form-grid"><label>Active theme<select name="active" defaultValue={data.theme.activeThemeId}>{Object.entries(themes).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label><label>Scheduled theme<select name="scheduled" defaultValue={data.theme.scheduledThemeId??''}><option value="">No schedule</option>{Object.entries(themes).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label><label>Start time<input name="start" type="datetime-local" defaultValue={localDate(data.theme.startDate)}/></label><label>End time<input name="end" type="datetime-local" defaultValue={localDate(data.theme.endDate)}/></label></div><button className="primary" disabled={busy}>Save theme</button></form></section>}
 {tab==='Banners'&&<section className="stack"><div className="line"><h3>Promotions</h3><button className="primary" onClick={()=>setBanner({id:crypto.randomUUID(),text:'',url:'/#collection',placement:'hero',priority:Math.max(-1,...data.banners.map(b=>b.priority))+1,active:true})}>New banner</button></div>{(Object.keys(placements) as Banner['placement'][]).map(placement=>{
 const group=data.banners.filter(item=>item.placement===placement).sort((a,b)=>a.priority-b.priority||a.id.localeCompare(b.id));
 return <div className="banner-group" key={placement}><strong>{placements[placement]}</strong>{group.length?group.map((p,i)=><article className="banner-row" key={p.id}><div><strong>{p.text}</strong><p>{p.active?'Visible':'Hidden'} · {p.url}</p></div><div className="banner-actions">
 <button className="icon" aria-label={'Move '+p.text+' up'} disabled={busy||i===0} onClick={()=>rankBanner(p,-1)}><ArrowUp size={16}/></button><button className="icon" aria-label={'Move '+p.text+' down'} disabled={busy||i===group.length-1} onClick={()=>rankBanner(p,1)}><ArrowDown size={16}/></button>
 <button className="ghost" disabled={busy} onClick={()=>toggleBanner(p)}>{p.active?'Hide':'Show'}</button><button className="text-link" onClick={()=>setBanner(p)}>Edit</button><button className="text-link" onClick={()=>remove('banners',p.id)}>Delete</button></div></article>):<p>No promotions in this placement.</p>}</div>;
 })}
 {banner&&<form key={banner.id} className="stack" onSubmit={e=>{const f=fields(e);const value={...banner,text:String(f.get('text')),url:String(f.get('url')),placement:String(f.get('placement')) as Banner['placement'],priority:Number(f.get('priority')),active:f.has('active')};void act(async()=>{if(value.text.trim().length<2||!/^(?:https:\/\/|\/(?![\/\\]))/.test(value.url))throw new Error('Enter banner text and a local or HTTPS target URL.');await save('banners',value,()=>setData(old=>({...old,banners:[...old.banners.filter(x=>x.id!==value.id),value]})));setBanner(null)},'Banner saved.')}}><div className="form-grid"><label>Banner text<input name="text" defaultValue={banner.text} required/></label><label>Target URL<input name="url" defaultValue={banner.url} required/></label><label>Placement<select name="placement" defaultValue={banner.placement}>{Object.entries(placements).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label>Priority<input type="number" name="priority" defaultValue={banner.priority}/></label></div><label className="inline"><input type="checkbox" name="active" defaultChecked={banner.active}/> Visible</label><button className="primary" disabled={busy}>Save banner</button></form>}</section>}
 {tab==='Coupons'&&<section className="stack"><div className="line"><h3>Coupons</h3><button className="primary" onClick={()=>setCoupon({code:'',type:'percent',value:10,minimum:0,cap:0,perUser:1,expires:new Date(Date.now()+86400000).toISOString(),active:true})}>New coupon</button></div>{data.coupons.map(p=><div className="line" key={p.code}><span>{p.code} · {p.type==='flat'?money(p.value):p.value+'%'}</span><button className="text-link" onClick={()=>setCoupon(p)}>Edit</button><button className="text-link" onClick={()=>remove('coupons',p.code)}>Delete</button></div>)}
 {coupon&&<form className="stack" key={coupon.code} onSubmit={e=>{const f=fields(e);void act(async()=>{const value={code:String(f.get('code')).trim().toUpperCase(),type:String(f.get('type')) as Coupon['type'],value:Number(f.get('value')),minimum:Number(f.get('minimum')),cap:Number(f.get('cap')),perUser:Number(f.get('perUser')),expires:new Date(String(f.get('expires'))).toISOString(),active:f.has('active')};await save('coupons',value,()=>setData(old=>({...old,coupons:[...old.coupons.filter(x=>x.code!==value.code),value]})));setCoupon(null)},'Coupon saved.')}}><div className="form-grid"><label>Code<input name="code" defaultValue={coupon.code} required/></label><label>Discount type<select name="type" defaultValue={coupon.type}><option value="percent">Percentage</option><option value="flat">Flat ₹</option></select></label>{([['value','Discount value',1],['minimum','Minimum cart value',0],['cap','Cap (0 for none)',0],['perUser','Uses per user',1]] as const).map(([name,label,min])=><label key={name}>{label}<input type="number" name={name} min={min} defaultValue={coupon[name]} required/></label>)}<label>Expires<input type="datetime-local" name="expires" defaultValue={localDate(coupon.expires)} required/></label></div><label className="inline"><input type="checkbox" name="active" defaultChecked={coupon.active}/> Active</label><button className="primary" disabled={busy}>Save coupon</button></form>}</section>}
 {tab==='Delivery'&&<section className="stack"><h3>Delivery estimates</h3><form className="stack" onSubmit={e=>{const f=fields(e);void act(async()=>{const value={processing:Number(f.get('processing')),zones:keys(String(f.get('zones'))).map(item=>{const [prefix,days]=item.split(':');return {prefix,days:Number(days)}})};await save('delivery',value,()=>setData(old=>({...old,delivery:value})))},'Delivery configuration saved.')}}><label>Processing days<input name="processing" type="number" min="0" max="30" defaultValue={data.delivery.processing} required/></label><label>PIN prefixes and transit days<input name="zones" placeholder="110:3, 400:4" defaultValue={data.delivery.zones.map(z=>z.prefix+':'+z.days).join(', ')}/></label><p>The most specific matching prefix is used. Configure carrier credentials in the server environment.</p><button className="primary" disabled={busy}>Save delivery settings</button></form></section>}
 </>}</main>
}
