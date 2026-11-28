import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import {AuthContext,type AuthState} from '../src/auth/AuthProvider'
import {FulfilmentWorkspace} from '../src/pages/FulfilmentWorkspace'
function Fixture(){
 const [role,setRole]=useState('ops_admin')
 const [token,setToken]=useState('fixture-one')
 const [recovery,setRecovery]=useState(false)
 const auth={session:role==='signed-out'?null:{user:{id:'fixture'},access_token:token},profile:{id:'fixture',role},loading:false,passwordRecovery:recovery,signOut:async()=>setRole('signed-out'),completePasswordRecovery:()=>setRecovery(false)} as unknown as AuthState
 return <AuthContext.Provider value={auth}><button onClick={()=>setRole('artist')}>Artist session</button><button onClick={()=>setRole('ops_admin')}>Parent session</button><button onClick={()=>setRole('signed-out')}>Sign out fixture</button><button onClick={()=>setToken('fixture-two')}>Refresh fixture</button><button onClick={()=>setRecovery(true)}>Recovery fixture</button><FulfilmentWorkspace/></AuthContext.Provider>
}
createRoot(document.getElementById('root')!).render(<Fixture/>)
