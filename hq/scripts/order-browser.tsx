import React from 'react'
import {createRoot} from 'react-dom/client'
import {AuthProvider} from '../src/auth/AuthProvider'
import {useAuth} from '../src/auth/useAuth'
import {emit} from './order-auth-mock'
import {OrderPreview,type PreviewLoader} from '../src/pages/OrderPreview'
const load:PreviewLoader=async(token,status,reconciliation,signal)=>{
 const r=await fetch('/fixture-orders?'+new URLSearchParams({status,reconciliation}),{headers:{Authorization:'Bearer '+token},cache:'no-store',signal})
 if(!r.ok)throw Error('Denied')
 return r.json()
}
function Fixture(){
 const {signOut,completePasswordRecovery}=useAuth()
 return <><button onClick={()=>void signOut()}>Sign out</button><button onClick={()=>emit('ops_admin')}>Mum</button><button onClick={()=>emit('artist')}>Artist</button><button onClick={()=>emit('expired','TOKEN_REFRESHED')}>Expire</button><button onClick={()=>emit('ops_admin','TOKEN_REFRESHED')}>Refresh</button><button onClick={()=>emit('ops_admin','PASSWORD_RECOVERY')}>Recover password</button><button onClick={completePasswordRecovery}>Finish recovery</button><OrderPreview load={load}/></>
}
createRoot(document.getElementById('root')!).render(<AuthProvider><Fixture/></AuthProvider>)
