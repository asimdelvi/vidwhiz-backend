import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Job } from 'bullmq';
import { OpenAIService } from 'src/openai/openai.service';
import { PineconeService } from 'src/pinecone/pinecone.service';
import { VideoTranscriptService } from 'src/video-transcript/video-transcript.service';
import { VideoService } from './video.service';
import { ProcessStatus } from 'src/schemas/video.schema';

@Processor('embeddingQueue')
@Injectable()
export class EmbeddingProcessor extends WorkerHost {
  constructor(
    private readonly videoTranscriptService: VideoTranscriptService,
    private readonly videoService: VideoService,
    private readonly PineConeService: PineconeService,
    private readonly OpenAiService: OpenAIService,
  ) {
    super();
  }

  async summarizeTranscriptInBatches(
    transcriptChunks: string[],
    batchSize = 4,
  ): Promise<{ summary: string; questions: string[] }> {
    const openAiChat = this.OpenAiService.getOpenAIChat();
    const batchSummaries = [];

    for (let i = 0; i < transcriptChunks.length; i += batchSize) {
      const batch = transcriptChunks.slice(i, i + batchSize);
      const combinedText = batch.join('\n\n');

      const response = await openAiChat.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          {
            role: 'user',
            content: `Summarize the following text:\n\n${combinedText}`,
          },
        ],
      });

      const batchSummary = response.choices[0].message.content;
      batchSummaries.push(batchSummary);
    }

    const finalSummaryResponse = await openAiChat.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'system',
          content: `Summarize the given points from a video transcript in a concise paragraph\n
      
      Formatting:
        Act as the second person.
        Include "Summary," "Highlights," and "Key Insights."
        Summary should be less than 60 words.
        Highlights and Key insights should be in bullet points with headings.
        Use emojis to enhance readability.
        Do not encourage watching the video.`,
        },
        {
          role: 'user',
          content: `${batchSummaries.join('\n')}`,
        },
      ],
    });

    const finalSummary = finalSummaryResponse.choices[0].message.content;

    const questionResponse = await openAiChat.chat.completions.create({
      model: 'gpt-4o',
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `Based on the summarized video content below, generate 10 possible insightful questions that a viewer might ask to deepen their understanding. Each question should be short less than 7 words, Respond in JSON format as follows:
        	{
						"questions": [
							"Question 1",
							"Question 2",
							"Question 3",
							...
							"Question 10"
						]
        	}`,
        },
        {
          role: 'user',
          content: `${finalSummary}`,
        },
      ],
    });

    const parsedData = JSON.parse(questionResponse.choices[0].message.content);
    const questions = parsedData.questions;

    return { summary: finalSummary, questions };
  }

  splitTranscriptBySemantics(
    transcript: {
      start: number;
      duration: number;
      text: string;
    }[],
    maxTokens = 400,
    pauseThreshold = 2000,
  ): string[] {
    const chunks: string[] = [];
    let currentChunk = '';
    let currentTokens = 0;
    let previousEnd = 0;

    transcript.forEach((entry) => {
      const { text, start, duration } = entry;
      const textTokens = text.split(' ').length;

      if (
        start - previousEnd >= pauseThreshold ||
        currentTokens + textTokens > maxTokens
      ) {
        if (currentChunk) chunks.push(currentChunk.trim());
        currentChunk = '';
        currentTokens = 0;
      }

      currentChunk += ` ${text}`;
      currentTokens += textTokens;

      if (/[.!?]$/.test(text) && currentTokens >= maxTokens * 0.8) {
        chunks.push(currentChunk.trim());
        currentChunk = '';
        currentTokens = 0;
      }

      previousEnd = start + duration;
    });

    if (currentChunk) chunks.push(currentChunk.trim());
    return chunks;
  }

  // splitTranscriptByTimeGaps(
  //   transcript: TranscriptResponse[],
  //   gapThreshold = 2,
  // ) {
  //   const chunks = [];
  //   let currentChunk = '';
  //   let previousEnd = 0; // 2.879 Initialize end time of the previous segment to 0

  //   transcript.forEach((segment, index) => {
  //     const { text, offset, duration } = segment;
  //     const startTime = offset; // 3.84 Start time of the current segment
  //     const endTime = startTime + duration; // 3.84 End time of the current segment
  //     const timeGap = startTime - previousEnd; // Calculate time gap between segments

  //     console.log(
  //       `Segment ${index}: start=${startTime}, end=${endTime}, prev=${previousEnd}, timeGap=${timeGap}`,
  //     );

  //     // Check for non-overlapping segments with a sufficient time gap
  //     if (timeGap >= gapThreshold) {
  //       if (currentChunk) {
  //         chunks.push(currentChunk.trim()); // Push the accumulated chunk
  //       }
  //       currentChunk = text; // Start a new chunk with the current segment text
  //     } else {
  //       // Continue adding to the current chunk if the gap is too small or negative
  //       currentChunk += ` ${text}`;
  //     }

  //     // Update previousEnd only if the current endTime is greater
  //     previousEnd = endTime;
  //   });

  //   // Add any remaining text as the last chunk
  //   if (currentChunk) {
  //     chunks.push(currentChunk.trim());
  //   }

  //   return chunks;
  // }

  async process(job: Job<{ videoId: string }>) {
    const videoId = job.data.videoId;
    await this.videoService.update(videoId, {
      embeddingGenerationStatus: ProcessStatus.PROCESSING,
    });

    const pc = this.PineConeService.getPineconeClient();
    const openAiEmbedding = this.OpenAiService.getOpenAIEmbedding();

    const transcriptSegments =
      await this.videoTranscriptService.getTranscript(videoId);

    const transcriptChunks =
      this.splitTranscriptBySemantics(transcriptSegments);

    const embeddingRecords = [];

    const batchSize = 5;
    for (let i = 0; i < transcriptChunks.length; i += batchSize) {
      const batch = transcriptChunks.slice(i, i + batchSize);

      const embeddingResponse = await openAiEmbedding.embeddings.create({
        model: 'text-embedding-3-small',
        input: batch,
      });

      embeddingResponse.data.forEach((response, index) => {
        embeddingRecords.push({
          id: `${videoId}-${i + index}`,
          values: response.embedding,
          metadata: {
            videoId,
            text: batch[index],
            position: i + index,
          },
        });
      });
    }

    const index = pc.Index('video-transcripts');
    await index.upsert(embeddingRecords);

    const { summary, questions } =
      await this.summarizeTranscriptInBatches(transcriptChunks);

    await this.videoService.update(videoId, {
      summary,
      possibleQuestions: questions,
    });
  }

  @OnWorkerEvent('completed')
  async onCompleted(job: Job) {
    const videoId = job.data.videoId;

    await this.videoService.update(videoId, {
      embeddingGenerationStatus: ProcessStatus.COMPLETED,
    });
  }

  @OnWorkerEvent('failed')
  async onFailed(job: Job, err: Error) {
    console.error(err);
    const videoId = job.data.videoId;

    await this.videoService.update(videoId, {
      embeddingGenerationStatus: ProcessStatus.FAILED,
      embeddingErrorInfo: err.message ?? 'Failed to generate embeddings',
    });
  }
}
