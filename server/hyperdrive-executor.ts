import type {SqlExecutor} from './first-sale-store.ts'
export type HyperdriveBinding={connectionString:string}
export interface RuntimeClient {connect():Promise<void>;query(sql:string,params:unknown[]):Promise<{rows:Record<string,unknown>[]}>;end():Promise<void>}
export function hyperdriveExecutor(binding:HyperdriveBinding,createClient:(connectionString:string)=>RuntimeClient):SqlExecutor{
 if(!binding?.connectionString)throw Error('Database binding missing')
 return async(sql,parameters)=>{
 const client=createClient(binding.connectionString)
 try{await client.connect();const result=await client.query(sql,[...parameters]);if(result.rows.length!==1||!Object.hasOwn(result.rows[0],'result'))throw Error('Unexpected database response');return result.rows[0].result}
 finally{await client.end()}
 }
}
