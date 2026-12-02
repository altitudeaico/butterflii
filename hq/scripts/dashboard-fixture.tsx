import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import {AuthContext,type AuthState} from '../src/auth/AuthProvider'
import {BusinessDashboard} from '../src/pages/BusinessDashboard'
function Fixture(){
 const [role,setRole]=useState('super_admin')
 const [token,setToken]=useState('one')
 const [recovery,setRecovery]=useState(false)
 const [loading,setLoading]=useState(false)
 const [mismatch,setMismatch]=useState(false)
 const auth:AuthState={session:role==='out'?null:{user:{id:role},access_token:token} as AuthState['session'],profile:role==='out'?null:{id:mismatch?'other':role,role} as AuthState['profile'],loading,passwordRecovery:recovery,signOut:async()=>setRole('out'),completePasswordRecovery:()=>setRecovery(false)}
 return <AuthContext.Provider value={auth}><nav>{[['Dad','super_admin'],['Mum','ops_admin'],['Artist','artist'],['Unknown','unknown'],['Sign out','out']].map(([label,value])=><button key={value} onClick={()=>setRole(value)}>{label}</button>)}<button onClick={()=>setToken(t=>t+'x')}>Refresh session</button><button onClick={()=>setRecovery(v=>!v)}>Toggle recovery</button><button onClick={()=>setLoading(v=>!v)}>Toggle loading</button><button onClick={()=>setMismatch(v=>!v)}>Toggle mismatch</button></nav><BusinessDashboard/></AuthContext.Provider>
}
createRoot(document.getElementById('root')!).render(<Fixture/>)
