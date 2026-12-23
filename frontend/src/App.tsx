import { Route, Routes } from 'react-router'
import { Toaster } from 'sonner'
import Page from './components/Page'
import Sidebar from './components/Sidebar'
import Dashboard from './crm/dashboard/Dashboard'
import Pipeline from './crm/pipeline/Pipeline'

export default function App() {
  return (
    <div className="grid min-h-screen grid-cols-[104px_minmax(0,1fr)]">
      <Sidebar />
      <main className="px-[30px] py-7">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/organizations" element={<Page title="Organizations" />} />
          <Route path="/organizations/:id" element={<Page title="Organization" />} />
          <Route path="/contacts" element={<Page title="Contacts" />} />
          <Route path="/contacts/:id" element={<Page title="Contact" />} />
          <Route path="/deals" element={<Page title="Deals" />} />
          <Route path="/deals/:id" element={<Page title="Deal" />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="*" element={<Page title="Page not found" />} />
        </Routes>
      </main>
      <Toaster position="bottom-right" toastOptions={{ classNames: { error: '!border-0 !bg-raspberry-dark !text-white' } }} />
    </div>
  )
}
