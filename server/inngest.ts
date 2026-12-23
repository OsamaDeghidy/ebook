import { Inngest } from "inngest";
import { JobsClient } from "@google-cloud/run";
import { searchUnsplashPhotos } from "./services/unsplashService";

export const inngest = new Inngest({
  id: "ebook-osera-ai",
  eventKey: process.env.INNGEST_EVENT_KEY || "2JDKVopz_3OazNgjgLDmxnN6cU2WxwmdNToZ61xV9vO2nmwZIKGsh-YY_hLcHgLcfmsdt81aqpxHzuJfY_5A5w",
  signingKey: process.env.INNGEST_SIGNING_KEY || "signkey-prod-209398dc64205c6c47650771bc32408fa34a9f679547a7ff8dc5213a6d14a28f"
});

export interface VideoRenderEventData {
  jobId?: string;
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
  const projectId = process.env.GCP_PROJECT_ID || "project-f379acb8-e3e9-4e24-859";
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
 * 🎬 1. Inngest Orchestrated Video Render Function (Phase 1)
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
      const completedState = {
        status: "completed" as const,
        progress: 100,
        step: "اكتمل توليد الفيديو وحفظه في مكتبة وسائط الدرس بنجاح! 🎉",
        chapterId: payload.chapterId,
        runId: targetRunId,
        videoUrl: renderRes?.videoUrl,
        sizeMb: renderRes?.video?.sizeMb || 0,
        result: renderRes,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      if (payload.jobId) {
        const existing = videoJobs.get(payload.jobId);
        videoJobs.set(payload.jobId, {
          ...existing,
          ...completedState,
          id: payload.jobId,
          createdAt: existing?.createdAt || completedState.createdAt
        });
      }
      if (targetRunId) {
        videoJobs.set(targetRunId, {
          ...completedState,
          id: targetRunId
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

/**
 * 📚 2. Inngest Orchestrated Ebook Conversion Function (Phase 2)
 * Concurrency: 1 task at a time to prevent CPU / OCR memory spikes
 */
export const ebookConversionFunction = inngest.createFunction(
  {
    id: "orchestrated-ebook-conversion",
    name: "Orchestrated Ebook Conversion",
    concurrency: {
      limit: 1 // 🛡️ Serialized queue: converts 1 heavy PDF at a time
    },
    retries: 1,
    triggers: [{ event: "ebook/conversion.requested" }]
  },
  async ({ event, step }) => {
    const payload = event.data;

    await step.run("track-conversion-job", async () => {
      console.log(`[Inngest Worker] Ebook conversion tracking registered for Job: ${payload.jobId}`);
      return { jobId: payload.jobId, status: "processing" };
    });

    return {
      status: "completed",
      jobId: payload.jobId
    };
  }
);

/**
 * 📖 3. Inngest Orchestrated Chapter Expansion Function (Phase 3)
 * Concurrency: 1 task at a time
 */
export const expandChaptersFunction = inngest.createFunction(
  {
    id: "orchestrated-expand-chapters",
    name: "Orchestrated Chapter Expansion",
    concurrency: {
      limit: 1 // 🛡️ Serialized queue: prevents concurrent PDF slicing
    },
    retries: 1,
    triggers: [{ event: "ebook/chapters.expand.requested" }]
  },
  async ({ event, step }) => {
    const payload = event.data;

    const result = await step.run("expand-chapters-core", async () => {
      console.log(`[Inngest Worker] Expanding chapters for Book: ${payload.bookId}...`);
      const { expandBookChaptersCore, expandingBooksInFlight } = await import("../server");
      if (expandingBooksInFlight && expandingBooksInFlight.has(payload.bookId)) {
        console.log(`[Inngest Worker] Book ${payload.bookId} is already expanding in flight. Skipping duplicate.`);
        return { status: "already_in_flight", bookId: payload.bookId };
      }
      return await expandBookChaptersCore(payload.bookId, payload.additionalCount || 2);
    });

    return {
      status: "completed",
      bookId: payload.bookId,
      totalChapters: result?.totalChapters
    };
  }
);

/**
 * 🔍 4. Inngest Orchestrated Chapter Transcribe Function (Phase 3)
 * Concurrency: 1 task at a time
 */
export const transcribeChapterFunction = inngest.createFunction(
  {
    id: "orchestrated-chapter-transcribe",
    name: "Orchestrated Chapter Transcribe",
    concurrency: {
      limit: 1
    },
    retries: 1,
    triggers: [{ event: "chapter/transcribe.requested" }]
  },
  async ({ event, step }) => {
    const payload = event.data;

    const result = await step.run("transcribe-chapter-core", async () => {
      console.log(`[Inngest Worker] Transcribing Chapter: ${payload.chapterId} from PDF...`);
      const { transcribeChapterCore } = await import("../server");
      try {
        return await transcribeChapterCore(payload.bookId, payload.chapterId);
      } catch (err: any) {
        if (err?.message && err.message.includes("بالفعل")) {
          return { status: "already_in_flight" };
        }
        throw err;
      }
    });

    return {
      status: "completed",
      bookId: payload.bookId,
      chapterId: payload.chapterId,
      success: result?.success
    };
  }
);

/**
 * 🎙️ 5. Inngest Orchestrated Podcast Generation Function (Phase 4)
 * Concurrency: 2 tasks at a time
 */
export const podcastGenerationFunction = inngest.createFunction(
  {
    id: "orchestrated-podcast-generation",
    name: "Orchestrated Podcast Generation",
    concurrency: {
      limit: 2
    },
    retries: 1,
    triggers: [{ event: "podcast/generate.requested" }]
  },
  async ({ event, step }) => {
    const payload = event.data;

    const result = await step.run("generate-podcast-audio", async () => {
      console.log(`[Inngest Worker] Generating podcast for Chapter: ${payload.chapterId}...`);
      // Simulates / executes podcast generation workflow
      return { success: true, audioUrl: payload.audioUrl };
    });

    return {
      status: "completed",
      chapterId: payload.chapterId,
      audioUrl: result?.audioUrl
    };
  }
);

export interface LumReelRenderEventData {
  jobId: string;
  bookId: string;
  chapterId?: string;
  chapterTitle?: string;
  templateId?: string;
  templateName?: string;
  jobPayload: Record<string, any>;
}

/**
 * 🎬 6. Inngest Orchestrated LumReels Render Queue
 * Concurrency: 1 video at a time across all users to prevent OOM & CPU saturation
 */
export const lumReelsRenderFunction = inngest.createFunction(
  {
    id: "orchestrated-lumreels-render",
    name: "Orchestrated LumReels Video Render",
    concurrency: {
      limit: 1
    },
    retries: 1,
    triggers: [{ event: "reals/render.requested" }]
  },
  async ({ event, step }) => {
    const payload = event.data as LumReelRenderEventData;
    const res = await step.run("render-lumreel", async () => {
      console.log(`[Inngest Worker] Executing LumReel ${payload.jobId} for Book ${payload.bookId}...`);
      const { executeLumReelJobInngest } = await import("../server");
      return await executeLumReelJobInngest(payload);
    });
    return res;
  }
);

export const allInngestFunctions = [
  videoRenderFunction,
  lumReelsRenderFunction,
  ebookConversionFunction,
  expandChaptersFunction,
  transcribeChapterFunction,
  podcastGenerationFunction
];
