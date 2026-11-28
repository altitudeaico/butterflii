import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import {MemoryRouter} from 'react-router-dom'
import {QueryClient,QueryClientProvider} from '@tanstack/react-query'
import {AuthContext,type AuthState} from '../src/auth/AuthProvider'
import {RoleRoute} from '../src/auth/RoleRoute'
import {SuperAdminHome} from '../src/pages/lenses/SuperAdminHome'
import {OpsAdminHome} from '../src/pages/lenses/OpsAdminHome'
import {ArtistHome} from '../src/pages/lenses/ArtistHome'
const client=new QueryClient({defaultOptions:{queries:{retry:false}}})
function Harness(){
 const [mode,setMode]=useState('parent')
 const role=mode==='artist'?'artist':mode==='ops'?'ops_admin':'super_admin'
 const session={user:{id:mode==='other'?'other':'demo'},access_token:mode==='refresh'?'second':'first'}
 const auth={session:mode==='signedout'?null:session,profile:{id:mode==='mismatch'?'wrong':session.user.id,role:mode==='unknown'?'unknown':role},loading:mode==='loading',passwordRecovery:mode==='recovery',signOut:async()=>setMode('signedout'),completePasswordRecovery:()=>setMode('parent')} as unknown as AuthState
 return <><label>Mock auth<select value={mode} onChange={e=>setMode(e.target.value)}>{['parent','ops','artist','signedout','loading','recovery','mismatch','refresh','other','unknown'].map(m=><option key={m}>{m}</option>)}</select></label><AuthContext.Provider value={auth}><QueryClientProvider client={client}><MemoryRouter><RoleRoute role={role}>{role==='artist'?<ArtistHome/>:role==='ops_admin'?<OpsAdminHome/>:<SuperAdminHome/>}</RoleRoute></MemoryRouter></QueryClientProvider></AuthContext.Provider></>
}
createRoot(document.getElementById('root')!).render(<Harness/>)
