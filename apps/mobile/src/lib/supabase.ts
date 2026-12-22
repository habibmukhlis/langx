import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? ''
const SUPABASE_PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''

export const USERNAME_PATTERN = /^[a-z0-9_]{3,30}$/
const INTERNAL_AUTH_DOMAIN = 'users.tarseen.alhaq.uk'

/**
 * Normalizes a user-entered username to lowercase letters, digits, and underscores.
 */
export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase()
}

/**
 * Validates that a normalized username meets the Alhaq / Tarseen schema constraint.
 */
export function isValidUsername(raw: string): boolean {
  return USERNAME_PATTERN.test(normalizeUsername(raw))
}

/**
 * Maps a username to an internal Supabase Auth identifier so users can register
 * and sign in with username + password without requiring a public email address.
 * Real backup email addresses are stored privately in `public.account_security`.
 */
export function usernameToAuthEmail(username: string): string {
  const normalized = normalizeUsername(username)
  if (!USERNAME_PATTERN.test(normalized)) {
    throw new Error('Username must be 3-30 lowercase letters, numbers, or underscores.')
  }
  return `${normalized}@${INTERNAL_AUTH_DOMAIN}`
}

let _client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient {
  if (_client) return _client
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw new Error(
      'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.',
    )
  }
  _client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  })
  return _client
}

export interface SignUpWithUsernameParams {
  username: string
  password: string
  displayName?: string
  backupEmail?: string
}

/**
 * Registers a new Tarseen account using username + password as the primary identity.
 * If an optional backup email is provided, it is saved to the owner-only
 * `public.account_security` table for recovery and security alerts.
 */
export async function signUpWithUsername(params: SignUpWithUsernameParams) {
  const username = normalizeUsername(params.username)
  const authEmail = usernameToAuthEmail(username)
  const supabase = getSupabase()

  const { data, error } = await supabase.auth.signUp({
    email: authEmail,
    password: params.password,
    options: {
      data: {
        username,
        display_name: params.displayName?.trim() || username,
      },
    },
  })

  if (error) return { data: null, error }

  const backup = params.backupEmail?.trim().toLowerCase()
  if (backup && data.user) {
    await supabase
      .from('account_security')
      .update({ backup_email: backup, email_verified: false })
      .eq('user_id', data.user.id)
  }

  return { data, error: null }
}

/**
 * Signs in an existing Tarseen account using username + password.
 */
export async function signInWithUsername(username: string, password: string) {
  const authEmail = usernameToAuthEmail(username)
  const supabase = getSupabase()
  return supabase.auth.signInWithPassword({ email: authEmail, password })
}

/**
 * Updates the optional private backup email for the currently signed-in user.
 */
export async function updateBackupEmail(backupEmail: string) {
  const supabase = getSupabase()
  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError || !userData.user) {
    return { error: userError ?? new Error('Not signed in') }
  }
  const normalized = backupEmail.trim().toLowerCase() || null
  const { error } = await supabase
    .from('account_security')
    .update({ backup_email: normalized, email_verified: false })
    .eq('user_id', userData.user.id)
  return { error }
}

export async function signOutSupabase() {
  return getSupabase().auth.signOut()
}
