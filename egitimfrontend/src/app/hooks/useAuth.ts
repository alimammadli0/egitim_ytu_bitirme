'use client';

import { useSyncExternalStore } from 'react';
import { api, SIGNED_OUT_EVENT } from '../utils/api';
import type { Profile } from '../utils/chatDatabase';

export interface AuthUser {
  id: string;
  email: string;
  profile: Profile;
}

interface AuthState {
  user: AuthUser | null;
  isLoading: boolean;
  error: string | null;
}

// One shared state for the whole page, so signing out in one component is seen by all others.
const INITIAL: AuthState = { user: null, isLoading: true, error: null };
let state = INITIAL;
let started = false;
const listeners = new Set<() => void>();

function setState(change: Partial<AuthState>) {
  state = { ...state, ...change };
  listeners.forEach(listener => listener());
}

const toUser = (profile: Profile | null): AuthUser | null =>
  profile && { id: profile.id, email: profile.email, profile };

async function refreshSession() {
  const { data } = await api<Profile>('/auth/me');
  setState({ user: toUser(data), isLoading: false });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!started) {
    started = true;
    window.addEventListener(SIGNED_OUT_EVENT, () => setState({ user: null }));
    void refreshSession();
  }
  return () => {
    listeners.delete(listener);
  };
}

async function authenticate(path: string, method: string, body: object) {
  setState({ error: null });
  const { data, error } = await api<Profile>(path, method, body);
  setState(data ? { user: toUser(data) } : { error });
  return { success: data !== null, error: error ?? undefined };
}

const signIn = (email: string, password: string, rememberMe = false) =>
  authenticate('/auth/signin', 'POST', { email, password, remember: rememberMe });

const signUp = (email: string, password: string, fullName: string) =>
  authenticate('/auth/signup', 'POST', { email, password, full_name: fullName });

const updateProfile = (updates: { full_name?: string; password?: string }) =>
  authenticate('/auth/me', 'PATCH', updates);

async function signOut() {
  const { error } = await api('/auth/signout', 'POST');
  if (error) return { success: false, error };
  setState({ user: null, error: null });
  return { success: true };
}

const clearError = () => setState({ error: null });

export const useAuth = () => {
  const { user, isLoading, error } = useSyncExternalStore(subscribe, () => state, () => INITIAL);
  return {
    user, isLoading, error, isAuthenticated: user !== null,
    signIn, signUp, signOut, updateProfile, refreshSession, clearError,
  };
};
