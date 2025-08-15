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

// Simple API URL configuration for Vercel deployment
const getApiBaseUrl = () => {
  // Guard against undefined NODE_ENV during build
  const nodeEnv = process.env.NODE_ENV || 'development';
  
  // Production: Use Vercel API routes
  if (nodeEnv === 'production') {
    return process.env.NEXT_PUBLIC_VERCEL_URL 
      ? `https://${process.env.NEXT_PUBLIC_VERCEL_URL}` 
      : 'https://nawaah.vercel.app';
  }

  // Development: Use Next.js API routes
  return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
};

const API_BASE_URL = getApiBaseUrl();

class ApiClient {
  private client: AxiosInstance;
  private csrfToken: string | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 10000,
      withCredentials: true, // Enable cookies for authentication
    });

    // Add CSRF token to requests
    this.client.interceptors.request.use(async (config) => {
      // Skip CSRF for GET requests and auth check endpoint
      if (config.method?.toUpperCase() !== 'GET' && config.url !== '/api/auth/check') {
        if (!this.csrfToken) {
          await this.fetchCSRFToken();
        }
        if (this.csrfToken) {
          config.headers['X-CSRF-Token'] = this.csrfToken;
        }
      }
      return config;
    });

    // Handle auth errors with automatic token refresh
    this.client.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;
        
        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;
          
          try {
            // Attempt to refresh token
            await this.refreshToken();
            // Retry the original request
            return this.client(originalRequest);
          } catch (refreshError) {
            // Refresh failed, redirect to login
            if (typeof window !== 'undefined') {
              window.location.href = '/';
            }
          }
        }
        return Promise.reject(error);
      }
    );
  }

  // Fetch CSRF token from server
  private async fetchCSRFToken(): Promise<void> {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/csrf-token`, {
        withCredentials: true
      });
      this.csrfToken = response.data.csrfToken;
    } catch (error) {
      console.error('Failed to fetch CSRF token:', error);
    }
  }

  // Auth methods - simple and direct
  async verifyAccessCode(accessCode: string) {
    const response = await this.client.post('/api/auth/verify-code', { accessCode });
    return response.data;
  }

  async register(accessCode: string, email: string): Promise<AuthResponse> {
    const response = await this.client.post('/api/auth/register', { accessCode, email });
    // Token is now set as httpOnly cookie by the server
    return response.data;
  }

  async login(email: string): Promise<AuthResponse> {
    const response = await this.client.post('/api/auth/login', { email });
    // Token is now set as httpOnly cookie by the server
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

  // Authentication state management via server-side session
  async isAuthenticated(): Promise<boolean> {
    try {
      // Use dedicated auth check endpoint that doesn't cause side effects
      const response = await this.client.get('/api/auth/check');
      return response.data.authenticated === true;
    } catch (error) {
      return false;
    }
  }

  // Refresh authentication token
  private async refreshToken(): Promise<void> {
    const response = await axios.post(`${API_BASE_URL}/api/auth/refresh`, {}, {
      withCredentials: true
    });
    return response.data;
  }

  async logout() {
    try {
      // Call logout endpoint to clear server-side cookie
      await this.client.post('/api/auth/logout');
    } catch (error) {
      // Even if logout fails, redirect to clear any client state
    }
    if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  }
}

export const apiClient = new ApiClient();
