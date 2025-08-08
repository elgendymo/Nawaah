import axios, { AxiosInstance } from 'axios';
import { 
  AuthResponse, 
  Profile, 
  ProfileStatus, 
  Phase1FormData, 
  Phase2FormData,
  Match,
  MatchDecision,
  CooldownStatus,
  CommunityPool
} from '@/types';
import { apiCache } from './cache';

// Log helper - only outputs in development
const debugLog = (...args: any[]) => {
  if (process.env.NODE_ENV === 'development') {
    console.log(...args);
  }
};

// Environment-based API URL configuration
const getApiBaseUrl = () => {
  // Log all environment variables for debugging
  debugLog('Environment check:', {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_SUPABASE_FUNCTIONS_URL: process.env.NEXT_PUBLIC_SUPABASE_FUNCTIONS_URL,
    NODE_ENV: process.env.NODE_ENV,
    HOSTNAME: process.env.HOSTNAME,
    PORT: process.env.PORT
  });

  // Priority 1: Explicit NEXT_PUBLIC_API_URL, but only use in production
  if (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_API_URL) {
    debugLog('Using NEXT_PUBLIC_API_URL (production):', process.env.NEXT_PUBLIC_API_URL);
    return process.env.NEXT_PUBLIC_API_URL;
  }

  // Priority 2: Check if we're in a browser and detect localhost vs container
  if (typeof window !== 'undefined') {
      const currentHost = window.location.hostname;
      debugLog('Current hostname:', currentHost);

    // If accessing via localhost, use localhost backend
      if (currentHost === 'localhost' || currentHost === '127.0.0.1') {
        debugLog('Detected localhost access, using localhost backend');
        return 'http://localhost:3001';
      }
  }

  // Priority 3: Server-side environment detection
  // Check for Docker-specific environment indicators
  if (
    process.env.HOSTNAME === '0.0.0.0' ||
    process.env.PORT === '3000' ||
    process.env.NODE_ENV === 'production'
  ) {
    // In Docker containers or production builds without explicit API URL, use backend container
    debugLog('Detected Docker/container environment');
    return 'http://backend:3001';
  }

  // Priority 4: Development fallback
  debugLog('Using development fallback: http://localhost:3001');
  return 'http://localhost:3001';
};

const getSupabaseFunctionsUrl = () => {
  // Only use Supabase Edge Functions in production
  if (process.env.NODE_ENV === 'production') {
    return process.env.NEXT_PUBLIC_SUPABASE_FUNCTIONS_URL || '';
  }
  return '';
};

const API_BASE_URL = getApiBaseUrl();
const SUPABASE_FUNCTIONS_URL = getSupabaseFunctionsUrl();

debugLog('Final API_BASE_URL:', API_BASE_URL);
debugLog('Final SUPABASE_FUNCTIONS_URL:', SUPABASE_FUNCTIONS_URL);

// Static fallback data for better UX
const FALLBACK_DATA = {
  communityPool: { name: 'Your Community', memberCount: 0 },
  matches: [],
  cooldownStatus: { inCooldown: false, daysRemaining: 0 },
  profileStatus: { name: 'User', isComplete: false }
};

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    // Always use Supabase Edge Functions when API_BASE_URL points to Supabase
    const isUsingSupabase = API_BASE_URL.includes('supabase.co/functions');

    this.client = axios.create({
      baseURL: API_BASE_URL, // No /api prefix for Supabase Edge Functions
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 8000, // 8 second timeout for better UX
    });

    // Add auth token to requests
    this.client.interceptors.request.use((config) => {
      const token = this.getAuthToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      // Log API calls in development
      if (process.env.NODE_ENV === 'development') {
        console.log(`API Call: ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
      }

      return config;
    });

    // Handle auth errors
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        // Log errors in development
        if (process.env.NODE_ENV === 'development') {
          console.error('API Error:', error.message, error.config?.url);
        }

        if (error.response?.status === 401) {
          this.clearAuthToken();
          if (typeof window !== 'undefined') {
            window.location.href = '/login';
          }
        }
        return Promise.reject(error);
      }
    );
  }

  // Enhanced method with caching and fallbacks
  private async cachedRequest<T>(
    key: string,
    requestFn: () => Promise<T>,
    fallback: T,
    ttl: number = 5 * 60 * 1000
  ): Promise<{ data: T; fromCache: boolean; error?: string }> {
    // Try cache first
    const cached = apiCache.get<T>(key);
    if (cached) {
      return { data: cached, fromCache: true };
    }

    try {
      const data = await requestFn();
      apiCache.set(key, data, ttl);
      return { data, fromCache: false };
    } catch (error: any) {
      // Try stale cache as fallback
      const stale = apiCache.getStale<T>(key);
      if (stale) {
        return {
          data: stale,
          fromCache: true,
          error: 'Using cached data - connection issues detected'
        };
      }

      // Use static fallback as last resort
      return {
        data: fallback,
        fromCache: false,
        error: this.getErrorMessage(error)
      };
    }
  }

  private getErrorMessage(error: any): string {
    if (error.code === 'ECONNREFUSED') {
      return 'Server temporarily unavailable';
    }
    if (error.response?.status === 429) {
      return 'Too many requests - please wait a moment';
    }
    if (error.response?.status >= 500) {
      return 'Server experiencing issues';
    }
    if (error.response?.status === 403) {
      return 'Access denied - please log in again';
    }
    return 'Connection error';
  }

  // Auth methods
  async verifyAccessCode(accessCode: string) {
    try {
      if (SUPABASE_FUNCTIONS_URL) {
        // Direct call to Supabase Edge Function with proper CORS handling
        const response = await axios({
          method: 'POST',
          url: `${SUPABASE_FUNCTIONS_URL}/verify-code`,
          data: { accessCode },
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`,
          },
          timeout: 10000,
          withCredentials: false, // Important for CORS
        });
        return response.data;
      }

      // No Supabase function configured - use API directly
      const directResponse = await this.client.post('/verify-code', { accessCode });
      return directResponse.data;
    } catch (error: any) {
      if (process.env.NODE_ENV === 'development') {
        console.error('Verify code error:', error);
      }

      // If Supabase function fails, try the main API as fallback
      if (SUPABASE_FUNCTIONS_URL) {
        try {
          const fallbackResponse = await this.client.post('/verify-code', { accessCode });
          return fallbackResponse.data;
        } catch (fallbackError) {
          if (process.env.NODE_ENV === 'development') {
            console.error('Fallback also failed:', fallbackError);
          }
          throw error; // Throw original error
        }
      }

      throw error;
    }
  }

  async register(accessCode: string, email: string): Promise<AuthResponse> {
    const response = await this.client.post('/auth/register', { accessCode, email });
    this.setAuthToken(response.data.token);
    return response.data;
  }

  async login(email: string): Promise<AuthResponse> {
    const response = await this.client.post('/auth/login', { email });
    this.setAuthToken(response.data.token);
    return response.data;
  }

  // Profile methods
  async getProfile(): Promise<Profile | null> {
    const response = await this.client.get('/profile');
    return response.data.profile;
  }

  async getProfileStatus(): Promise<ProfileStatus> {
    const response = await this.client.get('/profile/status');
    return response.data;
  }

  async savePhase1Profile(data: Phase1FormData): Promise<Profile> {
    const response = await this.client.post('/profile/phase1', data);
    return response.data.profile;
  }

  async savePhase2Profile(data: Phase2FormData): Promise<Profile> {
    const response = await this.client.post('/profile/phase2', data);
    return response.data.profile;
  }

  // Match methods
  async getMatches(): Promise<Match[]> {
    const response = await this.client.get('/matches');
    return response.data.matches;
  }

  async makeMatchDecision(matchId: string, decision: MatchDecision) {
    const response = await this.client.post(`/matches/${matchId}/decision`, decision);
    return response.data;
  }

  async getMatchHistory() {
    const response = await this.client.get('/matches/history');
    return response.data.history;
  }

  async getCooldownStatus(): Promise<CooldownStatus> {
    const response = await this.client.get('/matches/cooldown');
    return response.data;
  }

  // Community methods
  async getCommunityPool(): Promise<CommunityPool> {
    const response = await this.client.get('/community/my-pool');
    return response.data.pool;
  }

  // Enhanced cached methods for better UX
  async getMatchesWithFallback() {
    return this.cachedRequest(
      'matches',
      () => this.client.get('/matches').then(res => res.data.matches),
      FALLBACK_DATA.matches,
      3 * 60 * 1000 // 3 minutes cache
    );
  }

  async getCooldownStatusWithFallback() {
    return this.cachedRequest(
      'cooldown',
      () => this.client.get('/matches/cooldown').then(res => res.data),
      FALLBACK_DATA.cooldownStatus,
      5 * 60 * 1000 // 5 minutes cache
    );
  }

  async getCommunityPoolWithFallback() {
    return this.cachedRequest(
      'community',
      () => this.client.get('/community/my-pool').then(res => res.data.pool),
      FALLBACK_DATA.communityPool,
      10 * 60 * 1000 // 10 minutes cache
    );
  }

  async getProfileStatusWithFallback() {
    return this.cachedRequest(
      'profile-status',
      () => this.client.get('/profile/status').then(res => res.data),
      FALLBACK_DATA.profileStatus,
      5 * 60 * 1000 // 5 minutes cache
    );
  }

  // Token management
  private setAuthToken(token: string) {
    if (typeof window !== 'undefined') {
      localStorage.setItem('nawaah_auth_token', token);
    }
  }

  private getAuthToken(): string | null {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('nawaah_auth_token');
    }
    return null;
  }

  private clearAuthToken() {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('nawaah_auth_token');
    }
  }

  isAuthenticated(): boolean {
    return !!this.getAuthToken();
  }

  logout() {
    this.clearAuthToken();
    if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  }
}

export const apiClient = new ApiClient();
