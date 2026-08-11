import { Controller, Get, Query } from '@nestjs/common';
import { VideoService } from './video.service';
import { GetVideoDto } from './dto/get-video.dto';
import { ProcessStatus } from 'src/schemas/video.schema';

@Controller('video')
export class VideoController {
  constructor(private readonly videoService: VideoService) {}

  @Get('')
  async getVideoInfo(@Query() query: GetVideoDto) {
    const { videoId } = query;

    const foundVideo = await this.videoService.findOneByVideoId(videoId);

    if (
      foundVideo &&
      foundVideo.embeddingGenerationStatus != ProcessStatus.FAILED
    ) {
      return foundVideo;
    }

    const createdVideo = await this.videoService.create({ videoId });

    await this.videoService.generateEmbeddings(videoId);

    return createdVideo;
  }
}
