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

// Simple API URL configuration - no functions, just backend API
const getApiBaseUrl = () => {
  // Guard against undefined NODE_ENV during build
  const nodeEnv = process.env.NODE_ENV || 'development';
  
  // Production: Use your deployed backend API
  if (nodeEnv === 'production') {
    return process.env.NEXT_PUBLIC_API_URL || 'https://nawaah-backend.netlify.app';
  }

  // Development: Use local backend
  return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
};

const API_BASE_URL = getApiBaseUrl();

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 10000,
    });

    // Add auth token to requests
    this.client.interceptors.request.use((config) => {
      const token = this.getAuthToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    // Handle auth errors
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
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

  // Auth methods - simple and direct
  async verifyAccessCode(accessCode: string) {
    const response = await this.client.post('/auth/verify-code', { accessCode });
    return response.data;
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
