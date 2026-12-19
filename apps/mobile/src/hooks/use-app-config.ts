import { useQuery } from "@tanstack/react-query";
import { DEFAULT_UNIVERSITY_DOMAINS, type AppConfig } from "@aresocial/shared/university";
import { api } from "@/lib/api";

/** Until the server answers: the default domains, so the field works offline-first; the server checks again on submit. */
const FALLBACK: AppConfig = { universityEmailDomains: [...DEFAULT_UNIVERSITY_DOMAINS], staffEmailDomains: [] };

/** `GET /api/v1/config` (#274): the allowed sign-up domains, from the server so they're never listed twice. */
export function useAppConfig(): AppConfig {
  const query = useQuery({ queryKey: ["config"], queryFn: () => api.config(), staleTime: 60 * 60 * 1000 });
  return query.data ?? FALLBACK;
}
