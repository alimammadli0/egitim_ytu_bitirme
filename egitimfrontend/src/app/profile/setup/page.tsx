'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useRouter } from 'next/navigation'
import { useTheme } from '../../hooks/useTheme'

export default function ProfileSetupPage() {
  const { user, updateProfile, signOut, isLoading } = useAuth()
  const router = useRouter()
  const { isDarkTheme } = useTheme()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  
  const [formData, setFormData] = useState({
    fullName: ''
  })

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/signin')
      return
    }

    // Pre-fill with existing profile data if available
    if (user?.profile?.full_name) {
      setFormData({
        fullName: user.profile.full_name
      })
    }
  }, [user, isLoading, router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      await updateProfile({
        full_name: formData.fullName.trim()
      })

      // Redirect to chat after successful profile setup
      router.push('/chat')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Profile setup failed')
    } finally {
      setLoading(false)
    }
  }

  const isFormValid = formData.fullName.trim().length > 0

  const handleSignOut = async () => {
    try {
      await signOut()
      router.push('/')
    } catch (error) {
      console.error('Sign out error:', error)
    }
  }

  if (isLoading || !user) {
    return (
      <div className={`min-h-screen ${isDarkTheme ? 'bg-gray-900' : 'bg-gray-50'} flex items-center justify-center`}>
        <div className={`animate-spin rounded-full h-8 w-8 border-b-2 ${
          isDarkTheme ? 'border-blue-500' : 'border-blue-500'
        }`}></div>
      </div>
    )
  }

  return (
    <div className={`min-h-screen ${isDarkTheme ? 'bg-gray-900' : 'bg-gray-50'} flex items-center justify-center p-4`}>
      <div className={`w-full max-w-md ${isDarkTheme ? 'bg-gray-800' : 'bg-white'} rounded-lg shadow-lg p-6`}>
        {/* Header with sign out button */}
        <div className="flex justify-between items-center mb-6">
          <div className="text-center flex-1">
            <h1 className={`text-2xl font-bold ${isDarkTheme ? 'text-white' : 'text-gray-900'} mb-2`}>
              Profil Kurulumu
            </h1>
            <p className={`${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>
              AI Rehberim&apos;e hoş geldiniz! Lütfen profilinizi tamamlayın.
            </p>
          </div>
          <button
            onClick={handleSignOut}
            className={`text-sm px-3 py-1 rounded-lg transition-colors ${
              isDarkTheme 
                ? 'text-gray-400 hover:text-gray-300 hover:bg-gray-700' 
                : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100'
            }`}
            title="Çıkış Yap"
          >
            Çıkış
          </button>
        </div>

        {error && (
          <div className="bg-red-500 text-white p-3 rounded-lg mb-4 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Full Name */}
          <div>
            <label className={`block text-sm font-medium ${isDarkTheme ? 'text-gray-300' : 'text-gray-700'} mb-2`}>
              Ad Soyad *
            </label>
            <input
              type="text"
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              className={`w-full p-3 rounded-lg border ${
                isDarkTheme 
                  ? 'bg-gray-700 border-gray-600 text-white placeholder-gray-400' 
                  : 'bg-white border-gray-300 text-gray-900'
              } focus:ring-2 focus:ring-blue-500 focus:border-transparent`}
              placeholder="Adınızı ve soyadınızı girin"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading || !isFormValid}
            className={`w-full py-3 px-4 rounded-lg font-medium transition-colors ${
              loading || !isFormValid
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-blue-500 hover:bg-blue-600 text-white'
            }`}
          >
            {loading ? 'Kaydediliyor...' : 'Profili Tamamla'}
          </button>
        </form>

        <div className="mt-4 text-center">
          <button
            onClick={() => router.push('/chat')}
            className={`text-sm ${isDarkTheme ? 'text-gray-400 hover:text-gray-300' : 'text-gray-600 hover:text-gray-800'} underline`}
          >
            Şimdilik atla
          </button>
        </div>
      </div>
    </div>
  )
} 