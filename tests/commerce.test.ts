import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {activeTheme} from '../src/lib/catalog';
import {checkoutSchema,price,remainingStock,welcome} from '../src/lib/commerce';
import {signatureValid,tokenMatches} from '../src/lib/signatures';

test('coupon validates minimum, expiry, limits, and maximum discount',()=>{
 assert.throws(()=>price(700,welcome),/minimum/);
 assert.throws(()=>price(1000,welcome,0,Date.parse('2030-01-01T00:00:00Z')),/expired/);
 assert.throws(()=>price(1000,welcome,1),/usage limit/);
 assert.deepEqual(price(10000,welcome,0,Date.parse('2026-01-01')),{subtotal:10000,discount:400,delivery:0,total:9600});
 assert.equal(price(1000,{...welcome,type:'flat',value:2000,cap:0}).total,79);
});
test('inventory reaches zero and rejects overselling or negative quantity',()=>{
 assert.equal(remainingStock(8,8),0);
 assert.throws(()=>remainingStock(0,1),/available/);
 assert.throws(()=>remainingStock(5,-1),/available/);
});
test('checkout rejects invalid quantity and Indian PIN',()=>{
 const payload={items:[{id:'forest-mug',quantity:2}],address:{name:'Test Shopper',phone:'9876543210',street:'123 Sample Street',city:'Bengaluru',state:'Karnataka',pincode:'560001'},method:'cod',requestId:'e2bc36e1-34b0-4e7e-a175-6ac00aa445fe'};
 assert.equal(checkoutSchema.parse(payload).items[0].variant,'');
 assert.equal(checkoutSchema.safeParse({...payload,address:{...payload.address,pincode:'000000'}}).success,false);
 assert.equal(checkoutSchema.safeParse({...payload,items:[{id:'forest-mug',quantity:0}]}).success,false);
});
test('webhook verification rejects mutated, malformed, and missing signatures',()=>{
 const message=JSON.stringify({event:'payment.captured'});
 const signature=createHmac('sha256','test-secret').update(message).digest('hex');
 assert.equal(signatureValid(message,signature,'test-secret'),true);
 assert.equal(signatureValid(message+' ',signature,'test-secret'),false);
 assert.equal(signatureValid(message,'xyz','test-secret'),false);
 assert.equal(signatureValid(message,null,'test-secret'),false);
 assert.equal(tokenMatches('abc','abc'),true);
 assert.equal(tokenMatches('ab','abc'),false);
});
test('theme schedule starts inclusively and ends exclusively',()=>{
 const config={activeThemeId:'default',scheduledThemeId:'diwali',startDate:'2026-01-01T00:00:00Z',endDate:'2026-01-02T00:00:00Z'} as const;
 assert.equal(activeTheme(config,Date.parse(config.startDate)),'diwali');
 assert.equal(activeTheme(config,Date.parse(config.endDate)),'default');
});
