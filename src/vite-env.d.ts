/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  /** Mocks are ON unless this is the string "false". */
  readonly VITE_USE_MOCKS?: string;
  /** 0–1 probability that a mocked request fails with a 500 (default 0). */
  readonly VITE_MOCK_ERROR_RATE?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
