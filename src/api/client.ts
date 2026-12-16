// src/api/client.ts — Typed API client. Single entry point for all /api/v1/* calls.
// Mocks are on by default. Set VITE_USE_MOCKS=false to hit the real backend at VITE_API_BASE_URL.

import type {
  GetMeResponse,
  GetConflictsQuery,
  GetConflictsResponse,
  GetConflictResponse,
  GetTimetableQuery,
  GetTimetableResponse,
  GetCandidatesResponse,
  GetBlastRadiusQuery,
  GetBlastRadiusResponse,
  GetHeatmapResponse,
  GetConfigScoringResponse,
  PutConfigScoringRequest,
  PutConfigScoringResponse,
} from './types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';
const USE_MOCKS = import.meta.env.VITE_USE_MOCKS !== 'false';

class ApiClient {
  private base: string;

  constructor(base: string) {
    this.base = base;
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const url = `${this.base}${path}`;
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...init?.headers,
    };

    const res = await fetch(url, { ...init, headers });

    if (!res.ok) {
      const errorBody = await res.json().catch(() => ({}));
      throw new Error(errorBody.message || `API error ${res.status}`);
    }

    return res.json();
  }

  // ── Auth ──
  async getMe(): Promise<GetMeResponse> {
    return this.request<GetMeResponse>('/me');
  }

  // ── Conflicts ──
  async getConflicts(query?: GetConflictsQuery): Promise<GetConflictsResponse> {
    const params = new URLSearchParams();
    if (query?.type) params.set('type', query.type);
    if (query?.status) params.set('status', query.status);
    if (query?.department) params.set('department', query.department);
    if (query?.search) params.set('search', query.search);
    if (query?.limit) params.set('limit', String(query.limit));
    if (query?.offset) params.set('offset', String(query.offset));
    const qs = params.toString() ? `?${params.toString()}` : '';
    return this.request<GetConflictsResponse>(`/conflicts${qs}`);
  }

  async getConflict(id: string): Promise<GetConflictResponse> {
    return this.request<GetConflictResponse>(`/conflicts/${id}`);
  }

  // ── Timetable ──
  async getTimetable(query?: GetTimetableQuery): Promise<GetTimetableResponse> {
    const params = new URLSearchParams();
    if (query?.version) params.set('version', String(query.version));
    const qs = params.toString() ? `?${params.toString()}` : '';
    return this.request<GetTimetableResponse>(`/timetable${qs}`);
  }

  // ── Candidates ──
  async getCandidates(conflictId: string): Promise<GetCandidatesResponse> {
    return this.request<GetCandidatesResponse>(`/conflicts/${conflictId}/candidates`);
  }

  // ── Blast radius ──
  async getBlastRadius(
    candidateId: string,
    query?: GetBlastRadiusQuery,
  ): Promise<GetBlastRadiusResponse> {
    const params = new URLSearchParams();
    if (query?.limit) params.set('limit', String(query.limit));
    if (query?.offset) params.set('offset', String(query.offset));
    const qs = params.toString() ? `?${params.toString()}` : '';
    return this.request<GetBlastRadiusResponse>(`/candidates/${candidateId}/blast-radius${qs}`);
  }

  // ── Heatmap ──
  async getHeatmap(candidateId: string): Promise<GetHeatmapResponse> {
    return this.request<GetHeatmapResponse>(`/candidates/${candidateId}/heatmap`);
  }

  // ── Config ──
  async getConfigScoring(): Promise<GetConfigScoringResponse> {
    return this.request<GetConfigScoringResponse>('/config/scoring');
  }

  async putConfigScoring(body: PutConfigScoringRequest): Promise<PutConfigScoringResponse> {
    return this.request<PutConfigScoringResponse>('/config/scoring', {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }
}

export const api = new ApiClient(API_BASE);
export { USE_MOCKS };