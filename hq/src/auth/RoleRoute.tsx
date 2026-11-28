import { useRef } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from './useAuth'
import type { Role } from '../types'
import { Spinner } from '../components/Spinner'

// Cosmetic routing only, gating which lens renders. The binding rule lives
// in Postgres RLS (see hq/scripts/seed-profiles.sql): a tampered client
// pointed straight at Supabase still can't read or write what its role
// disallows, regardless of what this component does.
export function RoleRoute({ role, children }: { role: Role; children: React.ReactNode }) {
  const { session, profile, loading, passwordRecovery } = useAuth()

  if (loading) return <Spinner />
  if (passwordRecovery || !session || !profile || profile.id !== session.user.id || !['super_admin','ops_admin','artist'].includes(profile.role)) return <Navigate to="/login" replace />
  if (profile.role !== role) return <Navigate to={homeRouteForRole(profile.role)} replace />

  return <RoleSession key={session.user.id+':'+profile.role} token={session.access_token}>{children}</RoleSession>
}

export function homeRouteForRole(role: Role): string {
  switch (role) {
    case 'super_admin':
      return '/super'
    case 'ops_admin':
      return '/ops'
    case 'artist':
      return '/artist'
  }
}

function RoleSession({token,children}:{token:string;children:React.ReactNode}){
 const identity=useRef({token,generation:0})
 if(identity.current.token!==token)identity.current={token,generation:identity.current.generation+1}
 return <SessionContent key={identity.current.generation}>{children}</SessionContent>
}
function SessionContent({children}:{children:React.ReactNode}){return <>{children}</>}
