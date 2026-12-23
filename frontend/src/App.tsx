import { Route, Routes } from 'react-router'
import Page from './components/Page'
import Sidebar from './components/Sidebar'
import Dashboard from './crm/dashboard/Dashboard'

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
          <Route path="/pipeline" element={<Page title="Pipeline" />} />
          <Route path="*" element={<Page title="Page not found" />} />
        </Routes>
      </main>
    </div>
  )
}
