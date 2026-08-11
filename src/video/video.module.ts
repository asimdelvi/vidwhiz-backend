import { Module } from '@nestjs/common';
import { VideoService } from './video.service';
import { VideoController } from './video.controller';
import { VideoTranscriptService } from 'src/video-transcript/video-transcript.service';
import { OpenAIService } from 'src/openai/openai.service';
import { BullModule } from '@nestjs/bullmq';
import { EmbeddingProcessor } from './embedding.processor';
import { PineconeService } from 'src/pinecone/pinecone.service';
import { Video, VideoSchema } from 'src/schemas/video.schema';
import { MongooseModule } from '@nestjs/mongoose';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'embeddingQueue',
    }),
    MongooseModule.forFeature([{ name: Video.name, schema: VideoSchema }]),
  ],
  controllers: [VideoController],
  providers: [
    VideoService,
    VideoTranscriptService,
    OpenAIService,
    PineconeService,
    EmbeddingProcessor,
  ],
})
export class VideoModule {}
