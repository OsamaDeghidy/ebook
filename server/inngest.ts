import { Inngest } from "inngest";
import { JobsClient } from "@google-cloud/run";

export const inngest = new Inngest({
  id: "ebook-osera-ai",
  eventKey: process.env.INNGEST_EVENT_KEY || "2JDKVopz_3OazNgjgLDmxnN6cU2WxwmdNToZ61xV9vO2nmwZIKGsh-YY_hLcHgLcfmsdt81aqpxHzuJfY_5A5w",
  signingKey: process.env.INNGEST_SIGNING_KEY || "signkey-prod-209398dc64205c6c47650771bc32408fa34a9f679547a7ff8dc5213a6d14a28f"
});

export interface VideoRenderEventData {
  bookId: string;
  chapterId: string;
  runId?: string;
  aspectRatio?: string;
  voice?: string;
  videoTopic?: string;
  videoType?: string;
  theme?: string;
  musicStyle?: string;
  teacherName?: string;
  teacherPhone?: string;
  subjectName?: string;
}

/**
 * Triggers Google Cloud Run Job 'ebook' or 'ebook-render' in europe-west1
 */
export async function dispatchCloudRunJob(data: VideoRenderEventData): Promise<{ executionName?: string; triggered: boolean }> {
  const projectId = process.env.GCP_PROJECT_ID || "gen-lang-client-0102784873";
  const location = process.env.GCP_REGION || "europe-west1";
  const jobName = process.env.GCP_RENDER_JOB_NAME || "ebook";

  try {
    const jobsClient = new JobsClient();
    const formattedJobName = jobsClient.jobPath(projectId, location, jobName);
    console.log(`[Google Cloud Run Job] Triggering ${formattedJobName} for Chapter: ${data.chapterId}...`);

    const [operation] = await jobsClient.runJob({
      name: formattedJobName,
      overrides: {
        containerOverrides: [
          {
            env: [
              { name: "JOB_TYPE", value: "video_render" },
              { name: "CHAPTER_ID", value: data.chapterId },
              { name: "BOOK_ID", value: data.bookId },
              { name: "RUN_ID", value: data.runId || `run_${Date.now()}` },
              { name: "VIDEO_PAYLOAD", value: JSON.stringify(data) }
            ]
          }
        ]
      }
    });

    console.log(`[Google Cloud Run Job] Dispatched successfully. Operation:`, operation?.name);
    return { executionName: operation?.name || undefined, triggered: true };
  } catch (err: any) {
    console.warn(`[Google Cloud Run Job] Could not dispatch to Cloud Run Job (${err?.message || err}).`);
    return { triggered: false };
  }
}

/**
 * Inngest Orchestrated Video Render Function
 * Concurrency: 1 task at a time to prevent server memory exhaustion
 */
export const videoRenderFunction = inngest.createFunction(
  {
    id: "orchestrated-video-render",
    name: "Orchestrated Lesson Video Render",
    concurrency: {
      limit: 1 // 🛡️ Serialized queue: renders 1 video at a time to eliminate OOM server crashes completely
    },
    retries: 1,
    triggers: [{ event: "video/render.requested" }]
  },
  async ({ event, step }) => {
    const payload = event.data as VideoRenderEventData;

    // Step 1: Render the video safely via Explainroo engine with full queue management
    const result = await step.run("render-lesson-video", async () => {
      console.log(`[Inngest Worker] Executing video render for Chapter: ${payload.chapterId}...`);
      const { generateLessonVideoCore, videoJobs } = await import("../server");

      const renderRes = await generateLessonVideoCore({
        bookId: payload.bookId,
        chapterId: payload.chapterId,
        runId: payload.runId || `run_${Date.now()}`,
        ...payload
      });

      // Synchronize in-memory job state so web server poller immediately detects completion
      const targetRunId = payload.runId;
      if (targetRunId) {
        videoJobs.set(targetRunId, {
          id: targetRunId,
          status: "completed",
          progress: 100,
          step: "اكتمل توليد الفيديو وحفظه في مكتبة وسائط الدرس بنجاح! 🎉",
          chapterId: payload.chapterId,
          runId: targetRunId,
          videoUrl: renderRes?.videoUrl,
          sizeMb: renderRes?.video?.sizeMb || 0,
          result: renderRes,
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
      }

      console.log(`[Inngest Worker] Video render successfully finished: ${renderRes?.videoUrl}`);
      return renderRes;
    });

    return {
      status: "completed",
      jobId: payload.runId,
      chapterId: payload.chapterId,
      videoUrl: result?.videoUrl,
      sizeMb: result?.video?.sizeMb || 0
    };
  }
);
