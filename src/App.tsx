import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { Spinner, ToastProvider } from './components/ui'
import { RefDataProvider, SessionProvider, useSession } from './lib/session'
import { AccountsPage, SettingsPage } from './pages/Admin'
import { ChangePasswordPage, LoginPage, SetupPage } from './pages/Auth'
import { BooksPage } from './pages/Books'
import { EventsPage } from './pages/Events'
import { FormEditorPage } from './pages/FormEditor'
import { FormsHomePage, FormTypePage } from './pages/Forms'
import { InputsPage } from './pages/Inputs'
import { ProfilePage } from './pages/Profile'
import { SummaryPage } from './pages/Summary'
import { TrackersPage } from './pages/Trackers'

function Gate() {
  const { user, loading, needsSetup } = useSession()
  if (loading) return <div className="grid min-h-screen place-items-center"><Spinner label="Loading" /></div>
  if (!user) return needsSetup ? <SetupPage /> : <LoginPage />
  if (user.must_change_password) return <ChangePasswordPage />
  const canSettings = user.is_admin || (user.committee === 'Finance' && user.role === 'head')
  return (
    <RefDataProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<SummaryPage />} />
          <Route path="books" element={<BooksPage />} />
          <Route path="forms" element={<FormsHomePage />} />
          <Route path="forms/:type" element={<FormTypePage />} />
          <Route path="f/:id" element={<FormEditorPage />} />
          <Route path="trackers" element={<TrackersPage />} />
          <Route path="inputs" element={<InputsPage />} />
          <Route path="events" element={<EventsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          {user.is_admin && <Route path="admin/users" element={<AccountsPage />} />}
          {canSettings && <Route path="admin/settings" element={<SettingsPage />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </RefDataProvider>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <SessionProvider>
          <Gate />
        </SessionProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
