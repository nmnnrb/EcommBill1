import {getApps,initializeApp} from 'firebase/app';
import {getAuth} from 'firebase/auth';
import {getStorage} from 'firebase/storage';
import {getFirestore} from 'firebase/firestore';
const config={apiKey:process.env.NEXT_PUBLIC_FIREBASE_API_KEY,authDomain:process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,projectId:process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,storageBucket:process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,messagingSenderId:process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,appId:process.env.NEXT_PUBLIC_FIREBASE_APP_ID};
export const firebaseEnabled=Boolean(config.apiKey&&config.projectId&&config.authDomain&&config.appId);
const app=firebaseEnabled?(getApps()[0]??initializeApp(config)):null;
export const auth=app?getAuth(app):null;
export const storage=app&&config.storageBucket?getStorage(app):null;
export const firestore=app?getFirestore(app):null;
export async function api<T>(path:string,body?:unknown,method=body===undefined?'GET':'POST'):Promise<T>{
 const token=await auth?.currentUser?.getIdToken();
 const res=await fetch('/api/'+path,{method,headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});
 const data=await res.json();
 if(!res.ok) throw new Error(data.error??'The request failed.');
 return data as T;
}
