import 'server-only';
import {FieldValue} from 'firebase-admin/firestore';
import {type Checkout,price,remainingStock,ShopError,type Coupon} from './commerce';
import {type Product,statuses,type OrderStatus} from './catalog';
import {requireDb} from './server';
import {razorpay} from './integrations';
export async function createOrder(uid:string,input:Checkout){
 if(input.method==='online'&&(!process.env.PAYMENT_GATEWAY_KEY_ID||!process.env.PAYMENT_GATEWAY_KEY_SECRET||!process.env.PAYMENT_WEBHOOK_SECRET))throw new ShopError('Online payment is unavailable. Choose COD.',503);
 const db=requireDb(), ref=db.collection('orders').doc(input.requestId);
 const ids=[...new Set(input.items.map(item=>item.id))];
 const refs=ids.map(id=>db.collection('products').doc(id));
 const couponRef=input.code?db.collection('coupons').doc(input.code):null;
 const usageRef=input.code?db.collection('couponUsage').doc(uid+'_'+input.code):null;
 const result=await db.runTransaction(async tx=>{
  const existing=await tx.get(ref);
  if(existing.exists){
   const order=existing.data()!;
   if(order.uid!==uid)throw new ShopError('Invalid checkout request.',409);
   return {order,created:false};
  }
  const snapshots=await tx.getAll(...refs);
  const coupon=couponRef?(await tx.get(couponRef)).data() as Coupon|undefined:undefined;
  const used=usageRef?(await tx.get(usageRef)).data()?.count??0:0;
  if(couponRef&&!coupon)throw new ShopError('Coupon code was not found.');
  const catalog=new Map(snapshots.map(s=>[s.id,s.data() as Product|undefined]));
  const quantities=new Map<string,number>();
  const items=input.items.map(item=>{
   const p=catalog.get(item.id);
   if(!p||(p.variants?.length&&!p.variants.includes(item.variant)))throw new ShopError('An item or variant is no longer available.',409);
   quantities.set(item.id,(quantities.get(item.id)??0)+item.quantity);
   return {...item,name:p.name,price:p.price};
  });
  const totals=price(items.reduce((sum,x)=>sum+x.price*x.quantity,0),coupon,used);
  for(const product of refs){
   const stock=remainingStock(catalog.get(product.id)!.stock,quantities.get(product.id)!);
   tx.update(product,{stock,outOfStock:stock===0});
  }
  if(usageRef)tx.set(usageRef,{count:used+1});
  const order={id:ref.id,uid,items,totals,address:input.address,method:input.method,code:input.code||'',payment:input.method==='cod'?'COD':'Pending',status:'Placed',createdAt:new Date().toISOString()};
  tx.create(ref,order);
  return {order,created:true};
 });
 const order:FirebaseFirestore.DocumentData=result.order;
 if(order.method==='online'&&order.payment==='Pending'){
  if(!order.gatewayOrderId){
   if(!result.created)throw new ShopError('Payment is still being prepared. Retry this order from your account.',409);
   const gateway=await razorpay('orders',{amount:order.totals.total*100,currency:'INR',receipt:ref.id,notes:{storeOrderId:ref.id}});
   await ref.update({gatewayOrderId:gateway.id});
   order.gatewayOrderId=gateway.id;
  }
  return {order,gateway:{key:process.env.PAYMENT_GATEWAY_KEY_ID,order_id:order.gatewayOrderId,amount:order.totals.total*100,currency:'INR'}};
 }
 return {order};
}
export async function recordPayment(orderId:string,gatewayOrderId:string,paymentId:string,amount:number){
 const db=requireDb(),ref=db.collection('orders').doc(orderId);
 await db.runTransaction(async tx=>{
  const order=(await tx.get(ref)).data();
  if(!order||order.method!=='online'||order.gatewayOrderId!==gatewayOrderId||order.totals.total*100!==amount)throw new ShopError('Payment does not match this order.',409);
  if(order.payment==='Paid'){
   if(order.paymentId!==paymentId)throw new ShopError('Order is already paid.',409);
   return;
  }
  if(order.payment!=='Pending')throw new ShopError('Order is no longer payable.',409);
  tx.update(ref,{payment:'Paid',paymentId,paidAt:new Date().toISOString()});
 });
}
export async function advanceOrder(id:string,status:OrderStatus,awb?:string){
 const db=requireDb(),ref=db.collection('orders').doc(id);
 await db.runTransaction(async tx=>{
  const order=(await tx.get(ref)).data();
  if(!order)throw new ShopError('Order not found.',404);
  if(order.payment==='Pending')throw new ShopError('Payment must be confirmed before shipment.',409);
  if(statuses.indexOf(status)<statuses.indexOf(order.status))return;
  tx.update(ref,{status,...(awb?{awb}:{}),...((status!==order.status)?{timeline:FieldValue.arrayUnion({status,at:new Date().toISOString()})}:{})});
 });
}
