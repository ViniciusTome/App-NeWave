import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthContext } from './authContext'
import { api, ApiError, SESSION_EXPIRED } from '../services/api'
import { guardarVolta } from '../utils/session'

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  // Sessão vencida no meio do uso (DEC-L40): guarda a tela e o pedido e vai ao login com o aviso
  useEffect(() => {
    const expirou = (e) => {
      if (window.location.pathname.startsWith('/auth')) return
      guardarVolta(e.detail ?? {})
      setUser(null)
      window.location.assign('/auth/login?expirou=1')
    }
    window.addEventListener(SESSION_EXPIRED, expirou)
    return () => window.removeEventListener(SESSION_EXPIRED, expirou)
  }, [])

  // Ao abrir o app, pergunta ao servidor se já existe uma sessão ativa.
  useEffect(() => {
    let cancelled = false

    api('/auth/me')
      .then(({ user }) => {
        if (!cancelled) setUser(user)
      })
      .catch((error) => {
        const notLoggedIn = error instanceof ApiError && error.status === 401
        if (!cancelled && !notLoggedIn) console.error('Erro ao verificar a sessão:', error)
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const register = useCallback(async (name, email, password, adult) => {
    try {
      const { confirmarEmail } = await api('/auth/register', { method: 'POST', body: { name, email, password, adult } })
      return { success: true, confirmarEmail: Boolean(confirmarEmail) }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }, [])

  const login = useCallback(async (email, password) => {
    try {
      const { user } = await api('/auth/login', {
        method: 'POST',
        body: { email, password },
      })
      setUser(user)
      return { success: true, user }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }, [])

  // Entrar com o Google: o token que o botão do Google entregou vai para o servidor
  // (`adult`: a declaração de 18 anos ou mais da tela de cadastro, para criar conta nova)
  const loginGoogle = useCallback(async (credential, adult = false, escolha = null) => {
    try {
      const { user } = await api('/auth/google', { method: 'POST', body: { credential, adult, ...(escolha && { escolha }) } })
      setUser(user)
      return { success: true, user }
    } catch (error) {
      return { success: false, error: error.message, code: error.code }
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' })
    } catch (error) {
      console.error('Erro ao encerrar a sessão no servidor:', error)
    }
    setUser(null)
  }, [])

  const forgotPassword = useCallback(async (email) => {
    try {
      await api('/auth/forgot-password', { method: 'POST', body: { email } })
      return { success: true }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }, [])

  const resetPassword = useCallback(async (token, password) => {
    try {
      await api('/auth/reset-password', { method: 'POST', body: { token, password } })
      return { success: true }
    } catch (error) {
      return { success: false, error: error.message, code: error.code }
    }
  }, [])

  // Perfil: o nome mudou (atualiza o resto do app) ou a conta foi excluída (sai)
  const updateUser = useCallback((changes) => {
    setUser((atual) => (changes === null ? null : { ...atual, ...changes }))
  }, [])

  const value = useMemo(
    () => ({
      user,
      isLoading,
      isAuthenticated: !!user,
      register,
      login,
      loginGoogle,
      logout,
      forgotPassword,
      resetPassword,
      updateUser,
    }),
    [user, isLoading, register, login, loginGoogle, logout, forgotPassword, resetPassword, updateUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
