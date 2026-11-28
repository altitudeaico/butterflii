import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import {AuthContext,type AuthState} from '../src/auth/AuthProvider'
import {OrderPreview,type PreviewLoader} from '../src/pages/OrderPreview'
const load:PreviewLoader=async(token,status,reconciliation,signal)=>{
 const r=await fetch('/fixture-orders?'+new URLSearchParams({status,reconciliation}),{headers:{Authorization:'Bearer '+token},cache:'no-store',signal})
 if(!r.ok)throw Error('Denied')
 return r.json()
}
function Fixture(){
 const [role,setRole]=useState('super_admin')
 const [token,setToken]=useState('super_admin')
 const [signed,setSigned]=useState(true)
 const auth={session:signed?{access_token:token,user:{id:'fixture'}}:null,profile:signed?{id:'fixture',role}:null,loading:false,passwordRecovery:false,signOut:async()=>setSigned(false),completePasswordRecovery:()=>{}} as unknown as AuthState
 return <AuthContext.Provider value={auth}><button onClick={()=>setSigned(false)}>Sign out</button><button onClick={()=>{setSigned(true);setRole('ops_admin');setToken('ops_admin')}}>Mum</button><button onClick={()=>{setRole('artist');setToken('artist')}}>Artist</button><button onClick={()=>setToken('expired')}>Expire</button><OrderPreview load={load}/></AuthContext.Provider>
}
createRoot(document.getElementById('root')!).render(<Fixture/>)
