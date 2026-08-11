import { Injectable, Logger } from '@nestjs/common';
import { Innertube } from 'youtubei.js';

/**
 * Service for fetching and processing YouTube video transcripts
 */
@Injectable()
export class VideoTranscriptService {
  private readonly logger = new Logger(VideoTranscriptService.name);

  /**
   * Fetches and processes a YouTube video transcript
   * @param videoId The YouTube video ID to fetch the transcript for
   * @returns An array of processed transcript segments with start time, duration, and text
   * @throws Error if transcript cannot be fetched or parsed
   */
  async getTranscript(videoId: string): Promise<
    {
      start: number;
      duration: number;
      text: string;
    }[]
  > {
    const youtube = await Innertube.create({
      lang: 'en',
      location: 'US',
      retrieve_player: false,
    });

    try {
      const info = await youtube.getInfo(videoId);
      const transcriptData = await info.getTranscript();

      if (!transcriptData?.transcript?.content?.body?.initial_segments) {
        this.logger.error('Invalid transcript data structure', {
          videoId,
          transcriptData,
        });
        throw new Error('Failed to parse transcript: Invalid data structure');
      }

      const segments =
        transcriptData.transcript.content.body.initial_segments.map(
          (segment: any) => {
            this.monitorSegmentStructure(segment, videoId);
            return this.parseSegment(segment);
          },
        );

      if (segments.length === 0) {
        this.logger.warn('No transcript segments found', { videoId });
        return [];
      }

      // Convert to seconds and group by 30-second intervals
      const groupedByInterval = segments.reduce((acc: any[], segment) => {
        const startTime = segment.start_ms / 1000; // Convert ms to seconds
        const intervalIndex = Math.floor(startTime / 30); // Determine the 30-second interval

        if (!acc[intervalIndex]) {
          acc[intervalIndex] = {
            startTime: intervalIndex * 30,
            endTime: (intervalIndex + 1) * 30,
            text: [],
          };
        }

        if (segment.snippet) {
          acc[intervalIndex].text.push(segment.snippet);
        }

        return acc;
      }, []);

      // Convert to output format
      const result = Object.values(groupedByInterval).map((interval: any) => ({
        start: interval.startTime,
        duration: Math.max(interval.endTime - interval.startTime, 0),
        text: interval.text.join(' ').replace(/\s+/g, ' '), // Join and normalize spaces
      }));

      this.logger.debug(`Successfully parsed transcript for video ${videoId}`, {
        segmentsCount: segments.length,
        groupsCount: result.length,
      });

      return result;
    } catch (error) {
      // Detailed error logging for debugging
      this.logger.error(
        `Failed to fetch transcript for video ${videoId}: ${error.message}`,
        {
          error,
          stack: error.stack,
          videoId,
        },
      );

      // Return a user-friendly error
      throw new Error(`Failed to fetch transcript for video ${videoId}`);
    }
  }

  /**
   * Monitors changes in YouTube's API response structure
   */
  private monitorSegmentStructure(segment: any, videoId: string): void {
    const knownProps = [
      'start_ms',
      'end_ms',
      'snippet',
      'start_time_text',
      'target_id',
    ];

    const unknownProps = Object.keys(segment).filter(
      (key) => !knownProps.includes(key),
    );

    if (unknownProps.length > 0) {
      this.logger.debug('New segment properties detected', {
        videoId,
        unknownProps,
        sampleSegment: JSON.stringify(segment),
      });
    }
  }

  /**
   * Parses a transcript segment
   */
  private parseSegment(segment: any) {
    return {
      start_ms: this.parseTimestamp(segment.start_ms),
      end_ms: this.parseTimestamp(segment.end_ms),
      snippet: segment.snippet?.text?.trim() || '',
      start_time_text: segment.start_time_text?.text || '',
      target_id: segment.target_id || '',
    };
  }

  /**
   * Safely parses timestamp values
   */
  private parseTimestamp(value: any): number {
    if (!value) return 0;
    const parsed = parseInt(String(value), 10);
    return isNaN(parsed) ? 0 : parsed;
  }
}
