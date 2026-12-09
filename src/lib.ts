import { createClient } from '@supabase/supabase-js'
const url=import.meta.env.VITE_SUPABASE_URL as string|undefined
const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string|undefined
export const supabase=url&&key?createClient(url,key):null
export type ClientRecord={id:string;client_type:'pf'|'pj';name:string;document:string|null;phone:string|null;email:string|null;whatsapp:string|null;address:string|null;address_number:string|null;address_complement:string|null;neighborhood:string|null;city:string|null;state:string|null;postal_code:string|null;notes:string|null}
export type WorkOrder={id:string;code:number;title:string;description:string|null;status:string;priority:string;created_at:string;total_value:number;client_id:string;clients?:{name:string}|null}
export const money=(v:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v||0)
export const statusLabel:Record<string,string>={aberta:'Aberta',em_andamento:'Em andamento',aguardando_pecas:'Aguardando peças',concluida:'Concluída',cancelada:'Cancelada'}
