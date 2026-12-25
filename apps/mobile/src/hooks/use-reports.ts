import { useMutation, useQuery } from "@tanstack/react-query";
import type { ReportTargetRef } from "@aresocial/shared/api";
import type { ReportInput } from "@aresocial/shared/validations/report";
import { api } from "@/lib/api";

/** Reports (#113, #163), the same form and rules as the web. */
export const reportKeys = {
  options: (target: ReportTargetRef) => ["report-options", target.kind, target.id] as const,
};

/** The community whose rules the form can offer. Fresh each time the form opens. */
export function useReportOptions(target: ReportTargetRef) {
  return useQuery({ queryKey: reportKeys.options(target), queryFn: () => api.reports.options(target), staleTime: 0, gcTime: 0, refetchOnWindowFocus: false });
}

export function useSendReport(target: ReportTargetRef) {
  return useMutation({ mutationFn: (input: ReportInput) => api.reports.create(target, input) });
}
