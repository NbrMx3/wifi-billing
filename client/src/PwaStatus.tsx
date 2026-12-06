import { useEffect, useState } from 'react'
import { Download, WifiOff } from 'lucide-react'
import './PwaStatus.css'

type InstallChoice = { outcome: 'accepted' | 'dismissed'; platform: string }
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<InstallChoice>
}

export default function PwaStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [installError, setInstallError] = useState('')

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    const handleBeforeInstallPrompt = (event: Event) => {
      const promptEvent = event as BeforeInstallPromptEvent
      if (typeof promptEvent.prompt !== 'function') return
      event.preventDefault()
      setInstallPrompt(promptEvent)
    }
    const handleAppInstalled = () => setInstallPrompt(null)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  const installApp = async () => {
    if (!installPrompt) return
    setInstallError('')
    try {
      await installPrompt.prompt()
      await installPrompt.userChoice
      setInstallPrompt(null)
    } catch (error) {
      setInstallError(error instanceof Error ? error.message : 'The app could not be installed.')
    }
  }

  if (isOnline && !installPrompt && !installError) return null

  return (
    <div className="pwa-status-stack">
      {!isOnline && (
        <div className="pwa-status-message" role="status">
          <WifiOff size={17} />
          <span>You’re offline. Live packages, payments, and support need a connection.</span>
        </div>
      )}
      {installPrompt && (
        <div className="pwa-status-message">
          <Download size={17} />
          <span>Install NetControl WiFi for quick access.</span>
          <button type="button" onClick={() => void installApp()}>Install</button>
        </div>
      )}
      {installError && <p className="pwa-install-error" role="alert">{installError}</p>}
    </div>
  )
}
