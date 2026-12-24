import { UnrecoverableError, type Job } from "bullmq";
import { failLinkPreview } from "@/lib/media/link-preview-fetcher";
import { failMedia } from "@/lib/media/processor";
import type { DataExportJob, LinkPreviewJob, ProcessMediaJob } from "@/lib/media/queue";
import { failDataExport } from "@/lib/services/data-export";

/**
 * Worker "failed" event: once a job won't run again, marks what it worked on
 * as failed. BullMQ also gives up on a job whose worker stopped too often
 * (#390). That is an UnrecoverableError, with attempts left.
 */
export async function handleFailedJob(job: Job | undefined, error: Error): Promise<void> {
  if (!job) return;
  console.error(`media job ${job.name}:${job.id} failed (attempt ${job.attemptsMade})`, error);
  const givenUp = error instanceof UnrecoverableError || job.attemptsMade >= (job.opts.attempts ?? 1);
  if (!givenUp) return;
  try {
    if (job.name === "process") await failMedia((job.data as ProcessMediaJob).mediaId, "Processing failed. Please try again.");
    if (job.name === "link-preview") await failLinkPreview((job.data as LinkPreviewJob).previewId);
    if (job.name === "data-export") await failDataExport((job.data as DataExportJob).exportId);
  } catch (failure) {
    // The clean-up jobs catch up later.
    console.error(`media job ${job.name}:${job.id} couldn't be marked as failed`, failure);
  }
}
