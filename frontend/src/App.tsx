import { Route, Routes } from 'react-router'
import { Toaster } from 'sonner'
import Page from './components/Page'
import Sidebar from './components/Sidebar'
import ContactPage from './crm/contacts/ContactPage'
import Contacts from './crm/contacts/Contacts'
import Dashboard from './crm/dashboard/Dashboard'
import DealPage from './crm/deals/DealPage'
import Deals from './crm/deals/Deals'
import FormsProvider from './crm/FormsProvider'
import OrganizationPage from './crm/organizations/OrganizationPage'
import Organizations from './crm/organizations/Organizations'
import Pipeline from './crm/pipeline/Pipeline'
import { useTheme } from './lib/theme'

export default function App() {
  const { theme } = useTheme()

  return (
    <div className="grid min-h-screen grid-cols-[104px_minmax(0,1fr)]">
      <Sidebar />
      {/* Takes the focus when what had it has gone, such as a deleted row */}
      <main tabIndex={-1} className="px-[30px] py-7 focus:outline-none">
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
