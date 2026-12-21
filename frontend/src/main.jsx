import {StrictMode} from 'react'
import {createRoot} from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import AdminApp from './admin/AdminApp.jsx'
import {AuthProvider} from './auth/AuthContext.jsx'
import AuthGate from './components/auth/AuthGate.jsx'
import PublicNote from './pages/PublicNote.jsx'
import {BrowserRouter, Route, Routes} from "react-router";

// Facebook agrega "#_=_" a la URL al volver del login OAuth
if (window.location.hash === '#_=_') {
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter useTransitions={false}>
      <Routes>
        <Route path="/view/*" element={<PublicNote/>}/>
        <Route path="*" element={
          <AuthProvider>
            <AuthGate>
              <Routes>
                <Route path="/admin/*" element={<AdminApp/>}/>
                <Route path="*" element={<App/>}/>
              </Routes>
            </AuthGate>
          </AuthProvider>
        }/>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
