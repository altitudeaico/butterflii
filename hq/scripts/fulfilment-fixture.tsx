import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import {AuthContext,type AuthState} from '../src/auth/AuthProvider'
import {FulfilmentWorkspace} from '../src/pages/FulfilmentWorkspace'
const persistent=new URLSearchParams(location.search).has('persistent')
const transport:import('../src/pages/PersistentFulfilment').SimulationTransport=async(token,command,signal)=>{
 const r=await fetch('/fixture-fulfilment',{method:command?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:command?JSON.stringify(command):undefined,signal,cache:'no-store'})
 return {status:r.status,...await r.json()}
}
function Fixture(){
 const [role,setRole]=useState('ops_admin')
 const [token,setToken]=useState(new URLSearchParams(location.search).get('parent')==='dad'?'fixture-dad':'fixture-one')
 const [recovery,setRecovery]=useState(false)
 const auth={session:role==='signed-out'?null:{user:{id:'fixture'},access_token:token},profile:{id:'fixture',role},loading:false,passwordRecovery:recovery,signOut:async()=>setRole('signed-out'),completePasswordRecovery:()=>setRecovery(false)} as unknown as AuthState
 return <AuthContext.Provider value={auth}><button onClick={()=>setRole('artist')}>Artist session</button><button onClick={()=>setRole('ops_admin')}>Parent session</button><button onClick={()=>setRole('signed-out')}>Sign out fixture</button><button onClick={()=>setToken('fixture-two')}>Refresh fixture</button><button onClick={()=>setRecovery(true)}>Recovery fixture</button><FulfilmentWorkspace transport={persistent?transport:undefined}/></AuthContext.Provider>
}
createRoot(document.getElementById('root')!).render(<Fixture/>)
