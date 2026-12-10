'use client';
import {useEffect,useRef,useState} from 'react';
import {createUserWithEmailAndPassword,isSignInWithEmailLink,RecaptchaVerifier,sendEmailVerification,sendSignInLinkToEmail,signInWithEmailAndPassword,signInWithEmailLink,signInWithPhoneNumber,signOut,type ConfirmationResult,type User} from 'firebase/auth';
import {auth} from '@/lib/firebase-client';

export function Account({user,onDone}:{user:User|null;onDone?:()=>void}){
 const [mode,setMode]=useState('Email'),[signup,setSignup]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [otp,setOtp]=useState<ConfirmationResult|null>(null);
 const captcha=useRef<RecaptchaVerifier|null>(null);
 const captchaHost=useRef<HTMLDivElement>(null);
 useEffect(()=>()=>{captcha.current?.clear();captcha.current=null},[]);
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(!auth)return;
  const fields=new FormData(e.currentTarget), email=String(fields.get('email')??'').trim(), password=String(fields.get('password')??'');
  setBusy(true);setMessage('');
  try{
   if(mode==='Mobile'){
    if(otp){await otp.confirm(String(fields.get('code')));onDone?.();}
    else {captcha.current??=new RecaptchaVerifier(auth,captchaHost.current!,{size:'invisible'});setOtp(await signInWithPhoneNumber(auth,'+91'+String(fields.get('phone')),captcha.current));setMessage('Verification code sent.');}
   } else if(isSignInWithEmailLink(auth,window.location.href)){
    await signInWithEmailLink(auth,email,window.location.href);history.replaceState(null,'',window.location.pathname);onDone?.();
   } else if(mode==='Email link'){
    await sendSignInLinkToEmail(auth,email,{url:window.location.origin+'/?account=1',handleCodeInApp:true});setMessage('Check your email for the sign-in link.');
   } else if(signup){
    const result=await createUserWithEmailAndPassword(auth,email,password);await sendEmailVerification(result.user);setMessage('Check your email to verify your address.');
   } else {await signInWithEmailAndPassword(auth,email,password);onDone?.();}
  }catch{setMessage('Sign-in could not complete. Check your input and Firebase sign-in settings.');}
  finally{setBusy(false)}
 }
 if(!auth)return <div><h2>Account</h2><p>The sample store is open. Connect Firebase to enable accounts, saved addresses, and synced wishlists.</p></div>;
 if(user)return <div><h2>Your account</h2><p>{user.email||user.phoneNumber}</p>{!user.emailVerified&&!user.phoneNumber&&<p>Verify your email, then sign out and sign back in to refresh your account access.</p>}<button className="ghost" onClick={()=>void signOut(auth!)}>Sign out</button></div>;
 return <form className="stack" onSubmit={submit}><h2>Sign in</h2><div className="pills">{['Email','Email link','Mobile'].map(label=><button key={label} type="button" className={mode===label?'selected':''} onClick={()=>{setMode(label);setMessage('')}}>{label}</button>)}</div>
 {mode==='Mobile'?otp?<label>Verification code<input name="code" inputMode="numeric" pattern="[0-9]{6}" required/></label>:<label>Indian mobile number<input name="phone" inputMode="tel" pattern="[6-9][0-9]{9}" required/></label>:<label>Email address<input name="email" type="email" required/></label>}
 {mode==='Email'&&!(typeof window!=='undefined'&&isSignInWithEmailLink(auth,window.location.href))&&<label>Password<input name="password" type="password" minLength={6} required/></label>}
 <button className="primary" disabled={busy}>{busy?'Please wait…':mode==='Mobile'?(otp?'Verify code':'Send OTP'):mode==='Email link'?'Continue with email link':signup?'Create account':'Sign in'}</button>
 {mode==='Email'&&<button type="button" className="text-link" onClick={()=>setSignup(!signup)}>{signup?'Already have an account? Sign in':'New here? Create an account'}</button>}
 <div ref={captchaHost}/>{message&&<p role="status">{message}</p>}</form>;
}
