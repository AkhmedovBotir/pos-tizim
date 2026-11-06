import { RouterProvider } from 'react-router-dom'
import { AuthProvider } from '@/shared/auth/AuthContext'
import { OfflineProvider } from '@/shared/offline/OfflineContext'
import { ThemeProvider } from '@/shared/theme/ThemeContext'
import { createAppRouter } from '@/app/router'

const router = createAppRouter()

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <OfflineProvider>
          <RouterProvider router={router} />
        </OfflineProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}
