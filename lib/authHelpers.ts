import { signIn } from 'next-auth/react';

export interface SignInCredentials {
  email: string;
  password: string;
}

export interface SignUpCredentials extends SignInCredentials {
  name: string;
}

/**
 * Sign in with credentials using NextAuth
 */
export async function signInWithCredentials(credentials: SignInCredentials) {
  const result = await signIn('credentials', {
    email: credentials.email,
    password: credentials.password,
    redirect: false,
  });

  if (result?.error) {
    throw new Error(result.error);
  }

  return result;
}

/**
 * Register a new user
 */
export async function registerUser(credentials: SignUpCredentials) {
  const response = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Registration failed');
  }

  return data;
}
