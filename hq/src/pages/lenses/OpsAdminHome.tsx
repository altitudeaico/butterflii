import { StagingOrders } from '../StagingOrders'
import { RehearsalWorkspace } from '../RehearsalWorkspace'
import { FulfilmentWorkspace } from '../FulfilmentWorkspace'
import { BusinessDashboard } from '../BusinessDashboard'
import { MarketingWorkspace } from '../MarketingWorkspace'
import { OrderPreview } from '../OrderPreview'
import { useAuth } from '../../auth/useAuth'

export function OpsAdminHome() {
  const { signOut } = useAuth()
  return <main className="mx-auto min-h-screen max-w-5xl space-y-6 px-5 py-8">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-brand-purple">Butterflii HQ</p><h1 className="font-serif text-3xl">Welcome back, Mum</h1><p className="text-sm text-brand-dark/60">Studio operations</p></div>
      <button onClick={signOut} className="text-sm underline">Sign out</button>
    </header>
    <p role="status">Isolated rehearsal mode. Live artwork, catalogue, inventory and payment controls are disabled.</p>
    <p className="text-sm text-brand-dark/70">Review artwork and help manage the studio.</p>
    <StagingOrders />
    <RehearsalWorkspace />
    <section aria-label="Independent examples"><h2>Independent training examples</h2><p>These examples use separate fictional datasets. They do not reflect shared rehearsal orders, stock or revenue. Use HQ view in Connected business rehearsal for reconciled reporting.</p>
    <BusinessDashboard />
    <MarketingWorkspace />




    <OrderPreview />
    <FulfilmentWorkspace />
    </section>
  </main>
}
