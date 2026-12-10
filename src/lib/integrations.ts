import 'server-only';
import {ShopError} from './commerce';
export async function razorpay(path:string,data?:unknown){
 const id=process.env.PAYMENT_GATEWAY_KEY_ID, secret=process.env.PAYMENT_GATEWAY_KEY_SECRET;
 if(!id||!secret||!process.env.PAYMENT_WEBHOOK_SECRET)throw new ShopError('Online payment is not configured. Choose cash on delivery.',503);
 const res=await fetch('https://api.razorpay.com/v1/'+path,{method:data?'POST':'GET',headers:{Authorization:'Basic '+Buffer.from(id+':'+secret).toString('base64'),'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw new ShopError('The payment provider is unavailable.',502);
 return res.json();
}
export async function shiprocket(path:string,data?:unknown){
 const email=process.env.LOGISTICS_API_EMAIL,password=process.env.LOGISTICS_API_PASSWORD;
 if(!email||!password)throw new ShopError('Shiprocket is not configured.',503);
 const options={headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(12000)};
 const login=await fetch('https://apiv2.shiprocket.in/v1/external/auth/login',{...options,method:'POST',body:JSON.stringify({email,password})});
 if(!login.ok)throw new ShopError('Could not authenticate with Shiprocket.',502);
 const {token}=await login.json();
 const res=await fetch('https://apiv2.shiprocket.in/v1/external/'+path,{...options,method:data?'POST':'GET',headers:{...options.headers,Authorization:'Bearer '+token},body:data?JSON.stringify(data):undefined});
 if(!res.ok)throw new ShopError('The courier did not accept the request.',502);
 return res.json();
}
export async function generateCopy(input:{name:string;category:string;specs:string}){
 const key=process.env.GEMINI_API_KEY;
 if(!key)throw new ShopError('Set GEMINI_API_KEY to use the product assistant.',503);
 const model=encodeURIComponent(process.env.GEMINI_MODEL||'gemini-2.5-flash');
 const res=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({systemInstruction:{parts:[{text:'Write accurate Indian ecommerce copy from the supplied product data. Do not invent claims. Return JSON with title, description, highlights (array of strings), seoTags (array of strings).'}]},contents:[{parts:[{text:JSON.stringify(input)}]}],generationConfig:{responseMimeType:'application/json'}}),signal:AbortSignal.timeout(20000)});
 if(!res.ok)throw new ShopError('Gemini could not generate copy.',502);
 const response=await res.json();
 return JSON.parse(response.candidates?.[0]?.content?.parts?.[0]?.text??'null');
}
