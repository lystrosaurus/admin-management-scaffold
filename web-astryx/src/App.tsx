import { Theme } from '@astryxdesign/core'
import { neutralTheme } from '@astryxdesign/theme-neutral/built'
import { BrowserRouter } from 'react-router-dom'
import { AppRoutes } from '@/routes'

export default function App() {
  return (
    <Theme theme={neutralTheme}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </Theme>
  )
}
