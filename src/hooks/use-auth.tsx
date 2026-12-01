// hooks/use-auth.ts
import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { supabase } from '@/lib/supabase'
import { User } from '@supabase/supabase-js'

interface CustomUser extends User {
  app_role?: string
  nome?: string
  loja_id?: string | null
}

interface AuthContextType {
  user: CustomUser | null
  loading: boolean
  isAdmin: boolean
  isGerente: boolean
  isGestor: boolean
  isRegional: boolean
  isSupervisor: boolean
  isPromotor: boolean
  userLojaId: string | null
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider')
  return context
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<CustomUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [isGerente, setIsGerente] = useState(false)
  const [isGestor, setIsGestor] = useState(false)
  const [isRegional, setIsRegional] = useState(false)
  const [isSupervisor, setIsSupervisor] = useState(false)
  const [isPromotor, setIsPromotor] = useState(false)
  const [userLojaId, setUserLojaId] = useState<string | null>(null)

  useEffect(() => {
    const loadUser = async () => {
      try {
        setLoading(true)
        
        const { data: { session }, error } = await supabase.auth.getSession()
        
        if (error) throw error

        if (session?.user) {
          console.log('📦 Sessão encontrada:', session.user.email)
          
          const { data: userData } = await supabase
            .from('usuarios_internos')
            .select('id, role, nome, loja_id')
            .eq('email', session.user.email)
            .maybeSingle()
          
          const customUser = session.user as CustomUser
          const role = userData?.role || 'promotor'
          const internalUserId = userData?.id
          
          customUser.id = internalUserId || session.user.id
          customUser.app_role = role
          customUser.nome = userData?.nome || session.user.email?.split('@')[0]
          customUser.loja_id = userData?.loja_id || null
          
          // 🔥 AQUI ESTÁ A MUDANÇA: Gestor agora é tratado como Admin no frontend
          setIsAdmin(role === 'admin' || role === 'gestor')
          setIsGestor(role === 'gestor')
          setIsGerente(role === 'gerente')
          setIsRegional(role === 'regional' || role === 'gerente_regional')
          setIsSupervisor(role === 'supervisor')
          setIsPromotor(role === 'promotor')
          
          if (role === 'regional' || role === 'gerente_regional') {
            setUserLojaId(internalUserId)
          } else {
            setUserLojaId(userData?.loja_id || null)
          }
          
          setUser(customUser)
        } else {
          console.log('⚠️ Nenhuma sessão ativa encontrada.')
          setUser(null)
        }
      } catch (err) {
        console.error('❌ Erro ao carregar usuário:', err)
      } finally {
        setLoading(false)
      }
    }

    loadUser()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('🔄 Auth state changed:', event)
      
      if (session?.user) {
        const { data: userData } = await supabase
          .from('usuarios_internos')
          .select('id, role, nome, loja_id')
          .eq('email', session.user.email)
          .maybeSingle()
        
        const customUser = session.user as CustomUser
        const role = userData?.role || 'promotor'
        const internalUserId = userData?.id
        
        customUser.id = internalUserId || session.user.id
        customUser.app_role = role
        customUser.nome = userData?.nome || session.user.email?.split('@')[0]
        customUser.loja_id = userData?.loja_id || null
        
        // 🔥 AQUI TAMBÉM: Gestor agora é tratado como Admin no frontend
        setIsAdmin(role === 'admin' || role === 'gestor')
        setIsGestor(role === 'gestor')
        setIsGerente(role === 'gerente')
        setIsRegional(role === 'regional' || role === 'gerente_regional')
        setIsSupervisor(role === 'supervisor')
        setIsPromotor(role === 'promotor')
        
        if (role === 'regional' || role === 'gerente_regional') {
          setUserLojaId(internalUserId)
        } else {
          setUserLojaId(userData?.loja_id || null)
        }
        
        setUser(customUser)
      } else {
        setUser(null)
        setIsAdmin(false)
        setIsGestor(false)
        setIsGerente(false)
        setIsRegional(false)
        setIsSupervisor(false)
        setIsPromotor(false)
        setUserLojaId(null)
      }
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  const signOut = async () => {
    try {
      console.log('🔓 Iniciando logout...')
      await supabase.auth.signOut()
      
      setUser(null)
      setIsAdmin(false)
      setIsGestor(false)
      setIsGerente(false)
      setIsRegional(false)
      setIsSupervisor(false)
      setIsPromotor(false)
      setUserLojaId(null)
      
      window.location.href = '/login'
    } catch (error) {
      console.error('❌ Erro ao fazer logout:', error)
      window.location.href = '/login'
    }
  }

  return (
    <AuthContext.Provider value={{ 
      user, 
      loading, 
      isAdmin, 
      isGerente,
      isGestor,
      isRegional,
      isSupervisor,
      isPromotor,
      userLojaId, 
      signOut 
    }}>
      {children}
    </AuthContext.Provider>
  )
}
