import Admin from './Admin'
import Reseller from './Reseller'
import PublicStore from './PublicStore'
import PublicDirectory from './PublicDirectory'
import SetPassword from './SetPassword'

export default function App() {
  if (window.location.pathname.startsWith('/revendedor')) return <Reseller />
  if (window.location.pathname.startsWith('/loja/')) return <PublicStore />
  if (window.location.pathname.startsWith('/definir-senha')) return <SetPassword />
  if (window.location.pathname.startsWith('/admin')) return <Admin />
  return <PublicDirectory />
}
