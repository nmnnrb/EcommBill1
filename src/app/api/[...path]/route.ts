import {NextResponse} from 'next/server';
import {z} from 'zod';
import {products,themes,statuses} from '@/lib/catalog';
import {addressSchema,checkoutSchema,couponSchema,pin,price,ShopError} from '@/lib/commerce';
import {database,identity,requireDb} from '@/lib/server';
import {createOrder,recordPayment,advanceOrder} from '@/lib/orders';
import {generateCopy,razorpay,shiprocket} from '@/lib/integrations';
import {signatureValid,tokenMatches} from '@/lib/signatures';

export const runtime='nodejs';
const id=z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
const imageUrl=z.string().max(2000).refine(v=>v.startsWith('/images/')||/^https:\/\//.test(v));
const productSchema=z.object({id,name:z.string().min(2).max(140),category:z.string().min(2).max(40),material:z.string().max(100),price:z.number().int().min(1).max(1000000),stock:z.number().int().min(0).max(1000000),image:imageUrl,images:z.array(imageUrl).max(8).optional(),description:z.string().max(8000),tags:z.array(z.string().max(80)).max(30).optional(),highlights:z.array(z.string().max(180)).max(20).optional(),variants:z.array(z.string().max(80)).max(30).optional()});
const categorySchema=z.object({id,name:z.string().trim().min(2).max(40)});
const themeId=z.enum(Object.keys(themes) as [keyof typeof themes,...(keyof typeof themes)[]]);
const themeSchema=z.object({activeThemeId:themeId,scheduledThemeId:themeId.optional(),startDate:z.iso.datetime().optional(),endDate:z.iso.datetime().optional()}).refine(v=>!v.scheduledThemeId||!!v.startDate&&!!v.endDate&&v.startDate<v.endDate,'Enter a valid schedule.');
const bannerSchema=z.object({id,text:z.string().min(2).max(160),url:z.string().max(500).refine(v=>v.startsWith('/')&&!/^\/[\/\\]/.test(v)||/^https:\/\//.test(v)),placement:z.enum(['hero','announcement','category','checkout']),priority:z.number().int(),active:z.boolean()});
const json=(v:unknown)=>NextResponse.json(v);
const context=z.object({wishlist:z.array(id).max(150),cart:checkoutSchema.shape.items.max(30).or(z.tuple([])),addresses:z.array(addressSchema).max(8)});
const settings=z.object({processing:z.number().int().min(0).max(30),zones:z.array(z.object({prefix:z.string().regex(/^[1-9][0-9]{0,5}$/),days:z.number().int().min(1).max(60)})).max(100)});
const defaultProfile={wishlist:[],cart:[],addresses:[]};
async function list(collection:string){return (await requireDb().collection(collection).limit(300).get()).docs.map(doc=>({...doc.data(),id:doc.id}));}
function failure(error:unknown){
 if(error instanceof ShopError)return NextResponse.json({error:error.message},{status:error.status});
 if(error instanceof z.ZodError)return NextResponse.json({error:error.issues[0]?.message??'Please check the submitted values.'},{status:400});
 if(error instanceof SyntaxError)return NextResponse.json({error:'Invalid request body.'},{status:400});
 console.error('Store API error:', error instanceof Error?error.name:'Unknown error');
 return NextResponse.json({error:'The store could not complete this request.'},{status:500});
}
type Params={params:Promise<{path:string[]}>};
async function route(req:Request,{params}:Params){
 const [area,action,target]= (await params).path;
 if(req.method==='GET'){
  if(area==='store'){
   const db=database();
   if(!db)return json({products,theme:{activeThemeId:'default'},banners:[],demo:true});
   const [catalog,theme,banners,categories]=await Promise.all([list('products'),db.doc('settings/storeTheme').get(),list('banners'),list('categories')]);
   return json({products:catalog,theme:theme.data()??{activeThemeId:'default'},banners,categories,demo:false});
  }
  if(area==='delivery'){
   const pincode=pin.parse(new URL(req.url).searchParams.get('pin'));
   const db=database(), config=db?(await db.doc('settings/delivery').get()).data():undefined;
   if(process.env.LOGISTICS_API_EMAIL&&process.env.LOGISTICS_PICKUP_PINCODE){
    const data=await shiprocket('courier/serviceability/?'+new URLSearchParams({pickup_postcode:process.env.LOGISTICS_PICKUP_PINCODE,delivery_postcode:pincode,weight:'0.5',cod:'0'}));
    const options=data.data?.available_courier_companies??[];
    return json({source:'Shiprocket',available:options.length>0,days:options.length?Math.min(...options.map((x:{estimated_delivery_days:string})=>Number(x.estimated_delivery_days)||7))+(config?.processing??1):null});
   }
   const zone=config?.zones?.filter((x:{prefix:string})=>pincode.startsWith(x.prefix)).sort((a:{prefix:string},b:{prefix:string})=>b.prefix.length-a.prefix.length)[0];
   return json({source:'Store estimate',available:true,days:(config?.processing??1)+(zone?.days??(pincode[0]==='1'?3:5))});
  }
  if(area==='reviews'){const db=database();return json(db?(await db.collection('products').doc(id.parse(action)).collection('reviews').limit(50).get()).docs.map(d=>d.data()):[])}
  if(area==='profile'||area==='orders'){
   const user=await identity(req),db=requireDb();
   if(area==='profile')return json((await db.collection('profiles').doc(user.uid).get()).data()??defaultProfile);
   const docs=await db.collection('orders').where('uid','==',user.uid).limit(100).get();
   return json(docs.docs.map(d=>d.data()).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)));
  }
  if(area==='admin'){
   await identity(req,true);
   if(action==='overview'){
    const [catalog,categories,coupons,banners,orders,theme,delivery]=await Promise.all([list('products'),list('categories'),list('coupons'),list('banners'),list('orders'),requireDb().doc('settings/storeTheme').get(),requireDb().doc('settings/delivery').get()]);
    return json({catalog,categories,coupons,banners,orders,theme:theme.data()??{activeThemeId:'default'},delivery:delivery.data()??{processing:1,zones:[]}});
   }
  }
 }
 if(area==='hooks'&&req.method==='POST'){
  const raw=await req.text();
  if(action==='razorpay'){
   const secret=process.env.PAYMENT_WEBHOOK_SECRET;
   if(!secret||!signatureValid(raw,req.headers.get('x-razorpay-signature'),secret))throw new ShopError('Invalid webhook signature.',401);
   const event=JSON.parse(raw);
   if(event.event==='payment.captured'){
    const p=event.payload?.payment?.entity;
    const gateway=await razorpay('orders/'+id.parse(p?.order_id));
    await recordPayment(id.parse(gateway.notes?.storeOrderId),p.order_id,id.parse(p.id),z.number().int().positive().parse(p.amount));
   }
   return json({ok:true});
  }
  if(action==='courier-tracking'||action==='shiprocket'){
   const secret=process.env.LOGISTICS_WEBHOOK_TOKEN;
   if(!secret||!tokenMatches(req.headers.get('x-api-key'),secret))throw new ShopError('Invalid courier token.',401);
   const event=JSON.parse(raw),awb=String(event.awb??'');
   if(!awb)return json({ok:true});
   const codes:Record<string,typeof statuses[number]>={'6':'Shipped','7':'Delivered','17':'Out for delivery','42':'Shipped'};
   const status=codes[String(event.current_status_id)];
   if(!status)return json({ok:true});
   const matches=await requireDb().collection('orders').where('awb','==',awb).limit(1).get();
   if(!matches.empty)await advanceOrder(matches.docs[0].id,status,awb);
   return json({ok:true});
  }
 }
 if(['POST','PUT','DELETE'].includes(req.method)){
  const body=req.method==='DELETE'?null:await req.json();
  if(area==='admin'){
   await identity(req,true);const db=requireDb();
   if(action==='products'){
    if(req.method==='DELETE'){await db.collection('products').doc(id.parse(target)).delete();return json({ok:true})}
    const product=productSchema.parse(body);
    await db.collection('products').doc(product.id).set({...product,outOfStock:product.stock===0},{merge:true});return json(product);
   }
   if(action==='categories'){
    const categoryId=req.method==='DELETE'?id.parse(target):categorySchema.parse(body).id;
    const ref=db.collection('categories').doc(categoryId);
    await db.runTransaction(async tx=>{
     const previous=(await tx.get(ref)).data();
     if(req.method==='DELETE'){
      const linked=previous?await tx.get(db.collection('products').where('category','==',previous.name).limit(1)):null;
      if(linked&&!linked.empty)throw new ShopError('Move products to another category before deleting this category.',409);
      tx.delete(ref);return;
     }
     const category=categorySchema.parse(body);
     const duplicates=await tx.get(db.collection('categories').where('name','==',category.name).limit(2));
     if(duplicates.docs.some(doc=>doc.id!==category.id))throw new ShopError('A category with this name already exists.',409);
     if(previous&&previous.name!==category.name){
      const linked=await tx.get(db.collection('products').where('category','==',previous.name).limit(450));
      if(linked.size>=450)throw new ShopError('Move products to the new category in batches.',409);
      linked.docs.forEach(doc=>tx.update(doc.ref,{category:category.name}));
     }
     tx.set(ref,category);
    });
    return json({ok:true});
   }
   if(action==='coupons'){if(req.method==='DELETE'){await db.collection('coupons').doc(id.parse(target)).delete();return json({ok:true})}
    const coupon=couponSchema.parse(body);await db.collection('coupons').doc(coupon.code).set(coupon);return json(coupon);}
   if(action==='banners'){if(req.method==='DELETE'){await db.collection('banners').doc(id.parse(target)).delete();return json({ok:true})}
    const banner=bannerSchema.parse(body);await db.collection('banners').doc(banner.id).set(banner);return json(banner);}
   if(action==='banner-order'){
    const values=z.array(z.object({id,priority:z.number().int()})).min(1).max(300).parse(body);
    if(new Set(values.map(v=>v.id)).size!==values.length)throw new ShopError('Each banner can appear only once.');
    const batch=db.batch();
    for(const item of values)batch.update(db.collection('banners').doc(item.id),{priority:item.priority});
    await batch.commit();return json({ok:true});
   }
   if(action==='theme'){const theme=themeSchema.parse(body);await db.doc('settings/storeTheme').set(theme);return json(theme);}
   if(action==='delivery'){const config=settings.parse(body);await db.doc('settings/delivery').set(config);return json(config);}
   if(action==='ai'&&target==='generate-product'){const input=z.object({name:z.string().min(2).max(140),category:z.string().max(100),specs:z.string().max(3000)}).parse(body);
    return json(z.object({title:z.string(),description:z.string(),highlights:z.array(z.string()),seoTags:z.array(z.string())}).parse(await generateCopy(input)));}
   if(action==='orders'){const update=z.object({status:z.enum(statuses),awb:z.string().max(40).optional()}).parse(body);await advanceOrder(id.parse(target),update.status,update.awb);return json({ok:true});}
   if(action==='shipping'){
    const input=z.object({operation:z.enum(['awb','label']),shipmentId:z.number().int().positive(),courierId:z.number().int().positive().optional()}).parse(body);
    const ref=db.collection('orders').doc(id.parse(target)),order=(await ref.get()).data();
    if(!order)throw new ShopError('Order not found.',404);
    if(order.payment==='Pending')throw new ShopError('Payment must be confirmed before shipment.',409);
    if(order.shipmentId&&order.shipmentId!==input.shipmentId)throw new ShopError('A different shipment is already linked to this order.',409);
    if(input.operation==='awb'){
     if(order.awb)throw new ShopError('This order already has an AWB.',409);
     const output=await shiprocket('courier/assign/awb',{shipment_id:input.shipmentId,...(input.courierId?{courier_id:input.courierId}:{})});
     const awb=String(output.response?.data?.awb_code??'');
     if(!awb)throw new ShopError('Shiprocket did not return an AWB.',502);
     await ref.update({awb,shipmentId:input.shipmentId});
     return json({awb});
    }
    if(!order.awb)throw new ShopError('Assign an AWB first.',409);
    const output=await shiprocket('courier/generate/label',{shipment_id:[input.shipmentId]});
    const url=z.url({protocol:/^https$/}).safeParse(output.label_url);
    if(!url.success)throw new ShopError('Shiprocket did not return a label URL.',502);
    return json({url:url.data});
   }
  }
  if(area==='profile'){const user=await identity(req);const profile=context.parse(body);await requireDb().collection('profiles').doc(user.uid).set(profile);return json(profile);}
  if(area==='checkout'){const user=await identity(req);return json(await createOrder(user.uid,checkoutSchema.parse(body)));}
  if(area==='coupon'){
   const user=await identity(req),db=requireDb();
   const input=z.object({code:couponSchema.shape.code,items:checkoutSchema.shape.items}).parse(body);
   const [coupon,usage,...items]=await db.getAll(db.collection('coupons').doc(input.code),db.collection('couponUsage').doc(user.uid+'_'+input.code),...input.items.map(i=>db.collection('products').doc(i.id)));
   if(!coupon.exists)throw new ShopError('Coupon code was not found.');
   const totals=price(items.reduce((sum,doc,i)=>{const p=doc.data();if(!p)throw new ShopError('A product is unavailable.');return sum+p.price*input.items[i].quantity;},0),couponSchema.parse(coupon.data()),usage.data()?.count??0);
   return json(totals);
  }
  if(area==='reviews'){
   const user=await identity(req),db=requireDb(),product=id.parse(action);
   const review=z.object({rating:z.number().int().min(1).max(5),text:z.string().trim().min(5).max(1200)}).parse(body);
   const orders=await db.collection('orders').where('uid','==',user.uid).limit(100).get();
   if(!orders.docs.some(doc=>doc.data().status==='Delivered'&&doc.data().items.some((item:{id:string})=>item.id===product))) throw new ShopError('Only verified buyers can review this product.',403);
   await db.collection('products').doc(product).collection('reviews').doc(user.uid).set({...review,name:user.name||'Verified buyer',createdAt:new Date().toISOString()});
   return json({ok:true});
  }
 }
 return NextResponse.json({error:'Endpoint not found.'},{status:404});
}
export const GET=async (...args:Parameters<typeof route>)=>{try{return await route(...args)}catch(err){return failure(err)}};
export const POST=GET;
export const PUT=GET;
export const DELETE=GET;
