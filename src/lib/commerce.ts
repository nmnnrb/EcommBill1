import {z} from 'zod';
export class ShopError extends Error {constructor(message:string,public status=400){super(message)}}
export const couponSchema=z.object({code:z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,25}$/),type:z.enum(['flat','percent']),value:z.number().int().positive(),minimum:z.number().int().nonnegative(),cap:z.number().int().nonnegative(),perUser:z.number().int().min(1),expires:z.iso.datetime(),active:z.boolean()}).refine(c=>c.type!=='percent'||c.value<=100);
export type Coupon=z.infer<typeof couponSchema>;
export const welcome:Coupon={code:'AANGAN10',type:'percent',value:10,minimum:799,cap:400,perUser:1,expires:'2030-01-01T00:00:00Z',active:true};
export const pin=z.string().regex(/^[1-9][0-9]{5}$/,'Enter a valid 6-digit PIN code');
export const addressSchema=z.object({name:z.string().trim().min(2).max(90),phone:z.string().regex(/^[6-9]\d{9}$/),street:z.string().trim().min(5).max(180),city:z.string().trim().min(2).max(80),state:z.string().trim().min(2).max(80),pincode:pin});
export const checkoutSchema=z.object({items:z.array(z.object({id:z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/),variant:z.string().max(80).default(''),quantity:z.number().int().min(1).max(20)})).min(1).max(30),address:addressSchema,code:z.string().trim().toUpperCase().max(25).optional(),method:z.enum(['cod','online']),requestId:z.uuid()});
export type Checkout=z.infer<typeof checkoutSchema>;
export function price(subtotal:number,coupon?:Coupon,used=0,now=Date.now()){
 let discount=0;
 if(coupon){
  if(!coupon.active||Date.parse(coupon.expires)<=now) throw new ShopError('This coupon has expired.');
  if(subtotal<coupon.minimum) throw new ShopError('The cart does not meet the coupon minimum.');
  if(used>=coupon.perUser) throw new ShopError('This coupon has reached its usage limit.');
  discount=Math.min(subtotal,coupon.type==='flat'?coupon.value:Math.floor(subtotal*coupon.value/100),coupon.cap||Infinity);
 }
 const delivery=subtotal>=1499?0:79;
 return {subtotal,discount,delivery,total:subtotal-discount+delivery};
}
export function remainingStock(stock:number,quantity:number){
 if(!Number.isInteger(quantity)||quantity<1||quantity>stock) throw new ShopError('An item is no longer available in the requested quantity.',409);
 return stock-quantity;
}
