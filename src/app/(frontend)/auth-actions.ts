'use server'

import crypto from 'crypto'
import { supabase } from '@/lib/supabase'

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(':')
  if (!salt || !key) return false
  const derived = crypto.scryptSync(password, salt, 64)
  const keyBuf = Buffer.from(key, 'hex')
  if (derived.length !== keyBuf.length) return false
  return crypto.timingSafeEqual(derived, keyBuf)
}

const STORAGE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'product-images'
const ACCOUNTS_PATH = 'products/_customer_accounts.json'

type StoredAccount = {
  full_name: string
  email: string
  mobile: string
  password_hash: string
  role: 'customer'
}

async function readStorageAccounts(): Promise<StoredAccount[]> {
  const { data } = await supabase.storage.from(STORAGE_BUCKET).download(ACCOUNTS_PATH)
  if (!data) return []
  try {
    return JSON.parse(await data.text()) as StoredAccount[]
  } catch {
    return []
  }
}

async function writeStorageAccounts(accounts: StoredAccount[]) {
  await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(ACCOUNTS_PATH, Buffer.from(JSON.stringify(accounts)), {
      contentType: 'application/json',
      upsert: true,
    })
}

export async function registerCustomerAction(input: {
  fullName: string
  email: string
  mobile: string
  password: string
}): Promise<{ ok: true } | { ok: false; field?: string; message: string }> {
  const fullName = input.fullName.trim()
  const email = input.email.trim().toLowerCase()
  const mobile = input.mobile.trim()
  const password = input.password

  if (!fullName) return { ok: false, field: 'fullName', message: 'Full name is required.' }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, field: 'email', message: 'Enter a valid email address.' }
  }
  if (!/^09\d{9}$/.test(mobile)) {
    return { ok: false, field: 'mobile', message: 'Enter a valid Philippine mobile number (09XXXXXXXXX).' }
  }
  if (password.length < 8) {
    return { ok: false, field: 'password', message: 'Password must be at least 8 characters.' }
  }

  const { data: existing } = await supabase
    .from('customer_accounts')
    .select('id')
    .eq('email', email)
    .limit(1)
    .maybeSingle()

  if (existing) {
    return { ok: false, field: 'email', message: 'This email is already registered.' }
  }

  const passwordHash = hashPassword(password)
  const { error } = await supabase.from('customer_accounts').insert({
    full_name: fullName,
    email,
    mobile,
    password_hash: passwordHash,
    role: 'customer',
  })

  if (error) {
    if (error.message.includes('customer_accounts')) {
      const accounts = await readStorageAccounts()
      if (accounts.some((a) => a.email === email)) {
        return { ok: false, field: 'email', message: 'This email is already registered.' }
      }
      accounts.push({
        full_name: fullName,
        email,
        mobile,
        password_hash: passwordHash,
        role: 'customer',
      })
      await writeStorageAccounts(accounts)
      return { ok: true }
    }
    return { ok: false, message: error.message }
  }

  return { ok: true }
}

export async function loginCustomerAction(input: {
  email: string
  password: string
}): Promise<{ ok: true; fullName: string; email: string } | { ok: false; message: string }> {
  const email = input.email.trim().toLowerCase()
  const { data, error } = await supabase
    .from('customer_accounts')
    .select('full_name, email, password_hash, role')
    .eq('email', email)
    .limit(1)
    .maybeSingle()

  let account: StoredAccount | null = data as StoredAccount | null
  if (error && error.message.includes('customer_accounts')) {
    const accounts = await readStorageAccounts()
    account = accounts.find((a) => a.email === email) ?? null
  }

  if (!account) {
    return { ok: false, message: 'Invalid email or password.' }
  }
  if (account.role !== 'customer') {
    return { ok: false, message: 'Invalid account role.' }
  }
  if (!verifyPassword(input.password, account.password_hash)) {
    return { ok: false, message: 'Invalid email or password.' }
  }

  return { ok: true, fullName: account.full_name, email: account.email }
}
