import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { Route, Routes } from 'react-router'
import { toast, Toaster } from 'sonner'
import Page from './components/Page'
import Sidebar from './components/Sidebar'
import SignIn from './components/SignIn'
import TopBar from './components/TopBar'
import ContactPage from './crm/contacts/ContactPage'
import Contacts from './crm/contacts/Contacts'
import Dashboard from './crm/dashboard/Dashboard'
import DealPage from './crm/deals/DealPage'
import Deals from './crm/deals/Deals'
import FormsProvider from './crm/FormsProvider'
import OrganizationPage from './crm/organizations/OrganizationPage'
import Organizations from './crm/organizations/Organizations'
import Pipeline from './crm/pipeline/Pipeline'
import { useSession } from './lib/auth'
import { useTheme } from './lib/theme'

export default function App() {
  const { theme } = useTheme()
  const client = useQueryClient()
  // Nothing loaded while signed in stays on screen or in memory (A4)
  const forget = useCallback(() => {
    client.clear()
    toast.dismiss()
  }, [client])
  const session = useSession(forget)

  // Neither the sign-in screen nor any data until it is known which to show
  if (session === undefined) return null
  if (!session) return <SignIn />

  return (
    <div
      key={session.user.id}
      className="grid min-h-screen grid-cols-[104px_minmax(0,1fr)] grid-rows-[auto_1fr]"
    >
      <div className="row-span-2">
        <Sidebar />
      </div>
      <TopBar />
      {/* Takes the focus when what had it has gone, such as a deleted row */}
      <main tabIndex={-1} className="px-[30px] pt-2 pb-7 focus:outline-none">
        <FormsProvider>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/organizations" element={<Organizations />} />
            <Route path="/organizations/:id" element={<OrganizationPage />} />
            <Route path="/contacts" element={<Contacts />} />
            <Route path="/contacts/:id" element={<ContactPage />} />
            <Route path="/deals" element={<Deals />} />
            <Route path="/deals/:id" element={<DealPage />} />
            <Route path="/pipeline" element={<Pipeline />} />
            <Route path="*" element={<Page title="Page not found" />} />
          </Routes>
        </FormsProvider>
      </main>
      <Toaster
        theme={theme}
        position="bottom-right"
        toastOptions={{ classNames: { error: '!border-0 !bg-raspberry-dark !text-white' } }}
      />
    </div>
  )
}
