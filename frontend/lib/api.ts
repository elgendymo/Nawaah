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
  // For client-side requests, always use relative URLs when possible
  if (typeof window !== 'undefined') {
    // Browser environment - use relative URLs for same-origin requests
    return '';
  }

  // Server-side rendering environment
  const nodeEnv = process.env.NODE_ENV || 'development';
  
  // Production: Use Vercel URL
  if (nodeEnv === 'production') {
    return process.env.NEXT_PUBLIC_VERCEL_URL 
      ? `https://${process.env.NEXT_PUBLIC_VERCEL_URL}` 
      : process.env.NEXT_PUBLIC_FRONTEND_URL || 'https://nawaah.vercel.app';
  }

  // Development: Use localhost
  return 'http://localhost:3000';
};

const API_BASE_URL = getApiBaseUrl();

class ApiClient {
  private client: AxiosInstance;
  private csrfToken: string | null = null;
  private csrfFetchAttempts: number = 0;
  private maxCSRFAttempts: number = 3;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 10000,
      withCredentials: true, // Enable cookies for authentication
    });

    // Add request logging for debugging
    this.client.interceptors.request.use((config) => {
      if (process.env.NODE_ENV === 'development') {
        console.log(`API Request: ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
      }
      return config;
    });

    // Add response/error logging for debugging
    this.client.interceptors.response.use(
      (response) => {
        if (process.env.NODE_ENV === 'development') {
          console.log(`API Response: ${response.status} ${response.config.method?.toUpperCase()} ${response.config.url}`);
        }
        return response;
      },
      (error) => {
        if (process.env.NODE_ENV === 'development') {
          console.error(`API Error: ${error.message}`, {
            url: error.config?.url,
            method: error.config?.method,
            status: error.response?.status,
            baseURL: error.config?.baseURL,
          });
        }
        return Promise.reject(error);
      }
    );

    // Add CSRF token to requests
    this.client.interceptors.request.use(async (config) => {
      // Skip CSRF for GET requests, auth check endpoint, and health endpoint
      const skipCSRFUrls = ['/api/auth/check', '/api/health', '/api/csrf-token'];
      const shouldSkipCSRF = config.method?.toUpperCase() === 'GET' || 
                            skipCSRFUrls.some(url => config.url?.includes(url));

      if (!shouldSkipCSRF) {
        try {
          // Only try to fetch CSRF token once per request
          if (!this.csrfToken) {
            await this.fetchCSRFToken();
          }
          
          if (this.csrfToken) {
            config.headers['X-CSRF-Token'] = this.csrfToken;
          } else {
            // If we can't get a CSRF token, proceed without it but log in development
            if (process.env.NODE_ENV === 'development') {
              console.warn(`Proceeding without CSRF token for ${config.url} - this may cause issues with state-changing operations`);
            }
          }
        } catch (error) {
          // Don't block the request if CSRF token fetch fails
          if (process.env.NODE_ENV === 'development') {
            console.warn(`CSRF token fetch failed for ${config.url}, proceeding without token`);
          }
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
    // Prevent infinite retry attempts
    if (this.csrfFetchAttempts >= this.maxCSRFAttempts) {
      if (process.env.NODE_ENV === 'development') {
        console.warn(`Max CSRF fetch attempts (${this.maxCSRFAttempts}) reached, disabling CSRF for this session`);
      }
      this.csrfToken = null;
      return;
    }

    this.csrfFetchAttempts++;

    try {
      // Create a temporary axios instance to avoid circular dependency with interceptors
      const tempClient = axios.create({
        baseURL: API_BASE_URL,
        withCredentials: true,
        timeout: 10000, // Increased timeout
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        }
      });
      
      const response = await tempClient.get('/api/csrf-token');
      
      if (response.data && typeof response.data.csrfToken === 'string') {
        this.csrfToken = response.data.csrfToken;
        this.csrfFetchAttempts = 0; // Reset attempts on success
        if (process.env.NODE_ENV === 'development') {
          console.log('CSRF token fetched successfully');
        }
      } else {
        throw new Error('Invalid CSRF token response format');
      }
    } catch (error) {
      // Enhanced error logging for debugging
      if (process.env.NODE_ENV === 'development') {
        if (error instanceof Error) {
          console.warn(`CSRF token fetch attempt ${this.csrfFetchAttempts}/${this.maxCSRFAttempts} failed:`, {
            message: error.message,
            name: error.name,
          });
        } else {
          console.warn(`CSRF token fetch attempt ${this.csrfFetchAttempts}/${this.maxCSRFAttempts} failed: Unknown error type`);
        }
      }
      
      // Set token to null but don't break the application
      this.csrfToken = null;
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
    const response = await this.client.get('/api/profile');
    return response.data.profile;
  }

  async getProfileStatus(): Promise<ProfileStatus> {
    const response = await this.client.get('/api/profile/status');
    return response.data;
  }

  async savePhase1Profile(data: Phase1FormData): Promise<Profile> {
    const response = await this.client.post('/api/profile/phase1', data);
    return response.data.profile;
  }

  async savePhase2Profile(data: Phase2FormData): Promise<Profile> {
    const response = await this.client.post('/api/profile/phase2', data);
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
    const response = await this.client.get('/api/community/my-pool');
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
    try {
      // Create a temporary axios instance to avoid circular dependency with interceptors
      const tempClient = axios.create({
        baseURL: API_BASE_URL,
        withCredentials: true,
        timeout: 5000,
      });
      
      const response = await tempClient.post('/api/auth/refresh', {});
      
      if (response.data && response.data.success) {
        // Token is refreshed via httpOnly cookie, no need to store anything
        return;
      } else {
        throw new Error('Token refresh failed');
      }
    } catch (error) {
      // Log error without exposing sensitive information
      if (process.env.NODE_ENV === 'development') {
        console.error('Token refresh failed:', error instanceof Error ? error.message : 'Unknown error');
      }
      throw error; // Re-throw for retry logic
    }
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
