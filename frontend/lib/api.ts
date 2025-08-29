import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from 'axios';
import {
  AuthResponse,
  Profile,
  ProfileStatus,
  Phase1FormData,
  Phase2FormData,
  Match,
  MatchDecision,
  CooldownStatus,
  CommunityPool,
  VerifyAccessCodeResponse,
  SeekerMatch,
} from '@/types';
import { VerifyAccessResult, VerifyAccessNext } from '@/lib/api/types';

const isBrowser = typeof window !== 'undefined';

/**
 * Prefer relative URLs in the browser (same-origin).
 * On the server (SSR), fall back to explicit envs:
 * - NEXT_PUBLIC_API_BASE_URL (best)
 * - VERCEL_URL / NEXT_PUBLIC_FRONTEND_URL (as absolute https://host)
 * - process.env.LOCALHOST or http://localhost:3000 for dev
 */
function getApiBaseUrl(): string {
  if (isBrowser) return ''; // relative

  const nodeEnv = process.env.NODE_ENV || 'development';
  const explicit = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (explicit) return explicit.replace(/\/+$/, '');

  if (nodeEnv === 'production') {
    const vercel = process.env.NEXT_PUBLIC_VERCEL_URL || process.env.VERCEL_URL;
    if (vercel) return `https://${vercel.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
    const fe = process.env.NEXT_PUBLIC_FRONTEND_URL;
    if (fe) return fe.replace(/\/+$/, '');
    return 'https://nawaah.vercel.app';
  }

  const local = process.env.LOCALHOST;
  return (local ? local.replace(/\/+$/, '') : 'http://localhost:3000');
}

const API_BASE_URL = getApiBaseUrl();

type Json = Record<string, unknown>;
type RetryableConfig = AxiosRequestConfig & { _retry?: boolean };

export class ApiClient {
  private client: AxiosInstance;
  private csrfToken: string | null = null;
  private csrfAttempts = 0;
  private readonly maxCSRFAttempts = 3;
  private csrfPromise?: Promise<void>; // de-dupe CSRF fetches

  private refreshPromise?: Promise<void>; // queue refresh requests
  private refreshDisabled = false; // stop trying after a hard failure

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: { 'Content-Type': 'application/json' },
      timeout: 10_000,
      withCredentials: true,
    });

    // Request logging (dev only)
    this.client.interceptors.request.use((config) => {
      if (process.env.NODE_ENV === 'development') {
        // Use baseURL?url to keep output readable
        const method = (config.method || 'get').toUpperCase();
        const base = (config.baseURL || '') + (config.url || '');
        // eslint-disable-next-line no-console
        console.log(`→ ${method} ${base}`);
      }
      return config;
    });

    // Add CSRF token when needed
    this.client.interceptors.request.use(async (config) => {
      const cfg = config;
      const method = (cfg.method || 'get').toUpperCase();
      const skipUrls = ['/api/auth/check', '/api/health', '/api/csrf-token'];
      const url = cfg.url || '';

      const shouldSkip =
          method === 'GET' || skipUrls.some((u) => url.includes(u));

      if (!shouldSkip) {
        if (!this.csrfToken) {
          await this.fetchCSRFTokenDeduped();
        }
        if (this.csrfToken) {
          // ensure headers object
          cfg.headers = cfg.headers ?? {};
          (cfg.headers as Record<string, string>)['X-CSRF-Token'] = this.csrfToken;
        } else if (process.env.NODE_ENV === 'development') {
          // eslint-disable-next-line no-console
          console.warn(`Proceeding without CSRF for ${url}`);
        }
      }
      return cfg;
    });

    // Single response interceptor: dev logging + 401 handling + retry
    this.client.interceptors.response.use(
        (response) => {
          if (process.env.NODE_ENV === 'development') {
            const method = (response.config.method || 'get').toUpperCase();
            // eslint-disable-next-line no-console
            console.log(`← ${response.status} ${method} ${response.config.url}`);
          }
          return response;
        },
        async (error: AxiosError) => {
          const cfg = (error.config || {}) as RetryableConfig;

          if (process.env.NODE_ENV === 'development') {
            // eslint-disable-next-line no-console
            console.error('API Error:', {
              message: error.message,
              url: cfg.url,
              method: cfg.method,
              status: error.response?.status,
              baseURL: cfg.baseURL,
            });
          }

          // Handle 401 with refresh queue (prevents stampede)
          if (error.response?.status === 401 && !cfg._retry) {
            // If we already know refresh is impossible, bail fast
            if (this.refreshDisabled) {
              if (isBrowser) {
                window.location.href = '/';
              }
              return Promise.reject(error);
            }

            cfg._retry = true;

            try {
              await this.queueRefresh();
              return this.client(cfg);
            } catch {
              // Mark refresh disabled to avoid further attempts in this session
              this.refreshDisabled = true;
              if (isBrowser) {
                window.location.href = '/';
              }
            }
          }

          return Promise.reject(error);
        }
    );
  }

  // ===== Internal helpers =====

  private async fetchCSRFTokenDeduped(): Promise<void> {
    if (this.csrfToken) return;

    if (!this.csrfPromise) {
      this.csrfPromise = this.fetchCSRFToken().finally(() => {
        this.csrfPromise = undefined;
      });
    }
    return this.csrfPromise;
  }

  private async fetchCSRFToken(): Promise<void> {
    if (this.csrfAttempts >= this.maxCSRFAttempts) {
      if (process.env.NODE_ENV === 'development') {
        // eslint-disable-next-line no-console
        console.warn(`Max CSRF attempts (${this.maxCSRFAttempts}) reached`);
      }
      this.csrfToken = null;
      return;
    }

    this.csrfAttempts += 1;

    try {
      const temp = axios.create({
        baseURL: API_BASE_URL,
        withCredentials: true,
        timeout: 10_000,
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      });

      const res = await temp.get('/api/csrf-token');
      const token = (res.data as Json)?.csrfToken;
      if (typeof token === 'string' && token.length > 0) {
        this.csrfToken = token;
        this.csrfAttempts = 0;
        if (process.env.NODE_ENV === 'development') {
          // eslint-disable-next-line no-console
          console.log('CSRF token fetched');
        }
        return;
      }
      if (process.env.NODE_ENV === 'development') {
        console.warn('Invalid CSRF response format');
      }
    } catch (e) {
      if (process.env.NODE_ENV === 'development') {
        // eslint-disable-next-line no-console
        console.warn(
            `CSRF fetch attempt ${this.csrfAttempts}/${this.maxCSRFAttempts} failed:`,
            e instanceof Error ? e.message : 'Unknown error'
        );
      }
      this.csrfToken = null;
    }
  }

  private async queueRefresh(): Promise<void> {
    if (this.refreshDisabled) {
      return Promise.reject(new Error('Refresh disabled'));
    }
    if (!this.refreshPromise) {
      this.refreshPromise = this.refreshToken().finally(() => {
        this.refreshPromise = undefined;
      });
    }
    return this.refreshPromise;
  }

  private async refreshToken(): Promise<void> {
    const temp = axios.create({
      baseURL: API_BASE_URL,
      withCredentials: true,
      timeout: 5_000,
    });

    try {
      const res = await temp.post('/api/auth/refresh', {});
      if (!(res.data && (res.data as Json).success)) {
        throw new Error('Token refresh failed');
      }
    } catch (e) {
      // Ensure we stop further attempts in this session
      this.refreshDisabled = true;
      throw e;
    }
  }

  // ===== Auth =====

  async verifyAccess(code: string): Promise<VerifyAccessResult> {
    const normalized = code.trim().toLowerCase();
    const res = await fetch('/api/access/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: normalized }),
      credentials: 'include',
    });
    const json = await res.json();
    if (!res.ok || !json?.ok) {
      throw { response: { status: res.status, data: json } };
    }
    if (process.env.NODE_ENV === 'development') {
      // eslint-disable-next-line no-console
      console.debug('verifyAccess', { code: normalized, next: json?.next });
    }
    return {
      ok: true,
      next: (json?.next ?? 'dashboard') as VerifyAccessNext,
      userId: json?.userId,
      message: json?.message,
      code: json?.code,
    };
  }

  async verifyAccessCode(accessCode: string): Promise<VerifyAccessCodeResponse> {
    const response = await this.client.post<VerifyAccessCodeResponse>('/api/auth/verify-code', { accessCode });
    return response.data;
  }

  async register(accessCode: string, email: string): Promise<AuthResponse> {
    const response = await this.client.post<AuthResponse>('/api/auth/register', { accessCode, email });
    // Token is now set as httpOnly cookie by the server
    return response.data;
  }

  async login(email: string): Promise<AuthResponse> {
    const response = await this.client.post<AuthResponse>('/api/auth/login', { email });
    // Token is now set as httpOnly cookie by the server
    return response.data;
  }

  async isAuthenticated(): Promise<boolean> {
    try {
      const { data } = await this.client.get('/api/auth/check');
      return Boolean((data as Json).authenticated);
    } catch {
      return false;
    }
  }

  async logout(): Promise<void> {
    try {
      await this.client.post('/api/auth/logout');
    } finally {
      if (isBrowser) {
        window.location.href = '/';
      }
    }
  }

  // ===== Profile =====

  async getProfile(): Promise<Profile | null> {
    const { data } = await this.client.get('/api/profile');
    return (data as { profile: Profile | null }).profile;
  }

  async getProfileStatus(): Promise<ProfileStatus> {
    const { data } = await this.client.get('/api/profile/status');
    return data as ProfileStatus;
  }

  async savePhase1Profile(payload: Phase1FormData): Promise<Profile> {
    const { data } = await this.client.post('/api/profile/phase1', payload);
    return (data as { profile: Profile }).profile;
  }

  async savePhase2Profile(payload: Phase2FormData): Promise<Profile> {
    const { data } = await this.client.post('/api/profile/phase2', payload);
    return (data as { profile: Profile }).profile;
  }

  // ===== Matches =====
  async getMatches(): Promise<SeekerMatch[]> {
    const { data } = await this.client.get('/api/matches/me');
    return (data as { matches: SeekerMatch[] }).matches;
  }

  async getMe(): Promise<{ id: string; email: string; isActive: boolean }> {
    const { data } = await this.client.get('/api/me');
    return (data as { user: { id: string; email: string; isActive: boolean } }).user;
  }

  async makeMatchDecision(matchId: string, decision: MatchDecision): Promise<Json> {
    const { data } = await this.client.post(`/api/matches/${matchId}/decision`, decision);
    return data as Json;
  }

  async getMatchHistory(): Promise<Match[]> {
    const { data } = await this.client.get('/api/matches/history');
    return (data as { history: Match[] }).history;
  }

  async getCooldownStatus(): Promise<CooldownStatus> {
    const { data } = await this.client.get('/api/matches/cooldown');
    return data as CooldownStatus;
  }

  // ===== Community =====
  async getCommunityPool(): Promise<CommunityPool> {
    const { data } = await this.client.get('/api/community/my-pool');
    return (data as { pool: CommunityPool }).pool;
  }
}

export const apiClient = new ApiClient();

