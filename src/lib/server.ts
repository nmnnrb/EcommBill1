import 'server-only';
import {cert,getApps,initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
import {ShopError} from './commerce';
export function database(){
 const {FIREBASE_PROJECT_ID:projectId,FIREBASE_CLIENT_EMAIL:clientEmail,FIREBASE_PRIVATE_KEY:key}=process.env;
 if(!projectId&&!clientEmail&&!key&&!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID)return null;
 if(!projectId||!clientEmail||!key)throw new ShopError('Firebase Admin configuration is incomplete.',503);
 if(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID&&projectId!==process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID)throw new ShopError('Firebase browser and server project IDs must match.',503);
 const app=getApps()[0]??initializeApp({credential:cert({projectId,clientEmail,privateKey:key.replace(/\\n/g,'\n')})});
 return getFirestore(app);
}
export function requireDb(){const db=database();if(!db)throw new ShopError('This action requires Firebase configuration.',503);return db}
export async function identity(req:Request,admin=false){
 requireDb();
 const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
 if(!token)throw new ShopError('Please sign in first.',401);
 const user=await getAuth().verifyIdToken(token,true).catch(()=>{throw new ShopError('Your sign-in has expired.',401)});
 if(admin&&user.admin!==true)throw new ShopError('Administrator access is required.',403);
 if(!user.email_verified&&!user.phone_number)throw new ShopError('Verify your email or mobile number first.',403);
 return user;
}
