import {createHmac,timingSafeEqual} from 'node:crypto';
export function signatureValid(message:string,signature:string|null,secret:string){
 if(!signature||!/^[a-f0-9]{64}$/i.test(signature))return false;
 return timingSafeEqual(createHmac('sha256',secret).update(message).digest(),Buffer.from(signature,'hex'));
}
export function tokenMatches(value:string|null,secret:string){
 if(!value)return false;
 const a=Buffer.from(value),b=Buffer.from(secret);
 return a.length===b.length&&timingSafeEqual(a,b);
}
