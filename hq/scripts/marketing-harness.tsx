import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import {AuthContext,type AuthState} from '../src/auth/AuthProvider'
import {MarketingWorkspace} from '../src/pages/MarketingWorkspace'
function Harness(){
 const [mode,setMode]=useState('parent')
 const session={user:{id:mode==='other'?'other':'demo'},access_token:mode==='refresh'?'second':'first'}
 const auth={session:mode==='signedout'?null:session,profile:{id:mode==='mismatch'?'wrong':session.user.id,role:mode==='artist'?'artist':mode==='ops'?'ops_admin':'super_admin'},loading:mode==='loading',passwordRecovery:mode==='recovery',signOut:async()=>setMode('signedout'),completePasswordRecovery:()=>setMode('parent')} as unknown as AuthState
 return <><label>Mock auth<select value={mode} onChange={e=>setMode(e.target.value)}>{['parent','ops','artist','signedout','loading','recovery','mismatch','refresh','other'].map(m=><option key={m}>{m}</option>)}</select></label><AuthContext.Provider value={auth}><MarketingWorkspace/></AuthContext.Provider></>
}
createRoot(document.getElementById('root')!).render(<Harness/>)
