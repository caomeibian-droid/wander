import { request } from '../../api/client'
export interface DayItem {id:string;text:string;done:boolean}
export interface DayPlan {id:string;items?:DayItem[];number:number;title:string;notes:string;messages:{author:string;text:string}[]}
export interface Plan {days:DayPlan[];checklist:{id:string;title:string;done:boolean}[];budget:{category:string;amount:number}[]}
export interface PlanSnapshot {version:number;plan:Plan}
export const planService={
 get:(id:string)=>request<PlanSnapshot>(`/trips/${id}/plan`),
 save:(id:number,version:number,plan:Plan)=>request<PlanSnapshot>(`/trips/${id}/plan`,{method:'PUT',body:JSON.stringify({version,plan})}),
}
export function progressCopy(value:number){return value<=25?'刚刚开始期待 ✦':value<=50?'旅行正在慢慢成形':value<=80?'已经准备得差不多啦':value<100?'行李箱已经准备得差不多':'准备好了，出发吧 ♡'}
export function dayItems(day:DayPlan):DayItem[]{return day.items??[day.title,...day.notes.split(/\r?\n/)].map(s=>s.trim()).filter(Boolean).map((text,index)=>({id:`legacy-${day.number}-${index}`,text,done:false}))}
