import { useEffect } from 'react'
import { Routes, Route } from 'react-router-dom'
import AppShell from './components/AppShell'
import Home from './pages/Home'
import RecipePage from './pages/RecipePage'
import CookMode from './pages/CookMode'
import Profile from './pages/Profile'
import Kitchen from './pages/Kitchen'
import { Login, Signup } from './pages/Auth'
import { NewRecipe, NotFound } from './pages/Misc'
import { useAuth } from './context/AuthContext'
import { useToast } from './context/ToastContext'

function ImportNotice() {
  const { imported, clearImported } = useAuth()
  const toast = useToast()
  useEffect(() => {
    if (!imported) return
    toast(`Moved ${imported} recipe${imported === 1 ? '' : 's'} from this device into your kitchen`)
    clearImported()
  }, [imported, clearImported, toast])
  return null
}

export default function App() {
  return (
    <>
      <ImportNotice />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/recipes/:id/cook" element={<CookMode />} />
        <Route element={<AppShell />}>
          <Route path="/" element={<Home />} />
          <Route path="/new" element={<NewRecipe />} />
          <Route path="/recipes/:id" element={<RecipePage />} />
          <Route path="/u/:username" element={<Profile />} />
          <Route path="/kitchen" element={<Kitchen />} />
          <Route path="/kitchen/saved" element={<Kitchen />} />
          <Route path="/kitchen/shopping" element={<Kitchen />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  )
}
