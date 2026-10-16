export interface ProviderStatus {
  available: boolean;
  configured: boolean;
  message: string;
  requiredEnv?: string[];
}
