import type { Metadata } from 'next';
import { MotionConfig } from 'motion/react';
import './store.css';
export const metadata: Metadata = { title:'Aangan Market | Objects for a warmer home', description:'Discover handcrafted homeware, textiles and gifts from across India.' };
export default function Layout({children}:{children:React.ReactNode}) {return <html lang="en-IN"><body><MotionConfig reducedMotion="user">{children}</MotionConfig></body></html>}
