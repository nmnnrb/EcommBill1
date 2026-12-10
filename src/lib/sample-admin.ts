import type {Banner,Category,Product,ThemeConfig} from './catalog';
import type {Coupon} from './commerce';

export const sampleAdminKey='aangan-sample-admin-v1';
export type SampleAdmin={catalog:Product[];categories:Category[];coupons:Coupon[];banners:Banner[];theme:ThemeConfig;delivery:{processing:number;zones:{prefix:string;days:number}[]}};
export function readSampleAdmin():SampleAdmin|null{
 try{
  const raw=localStorage.getItem(sampleAdminKey);
  return raw?JSON.parse(raw) as SampleAdmin:null;
 }catch{return null}
}
