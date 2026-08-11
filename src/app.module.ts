import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { VideoModule } from './video/video.module';
import { VideoTranscriptService } from './video-transcript/video-transcript.service';
import { OpenAIService } from './openai/openai.service';
import { PineconeService } from './pinecone/pinecone.service';
import { BullModule } from '@nestjs/bullmq';
import { ChatModule } from './chat/chat.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [`.env.${process.env.NODE_ENV}`, '.env.development'],
    }),
    MongooseModule.forRoot(
      `mongodb+srv://${process.env.MONGO_DB_USER}:${encodeURIComponent(process.env.MONGO_DB_PASS)}@${
        process.env.MONGO_DB_HOST
      }/${process.env.MONGO_DB_NAME}`,
      {
        onConnectionCreate: (connection: Connection) => {
          connection.on('connected', () => console.log('connected'));
          connection.on('open', () => console.log('open'));
          connection.on('disconnected', () => console.log('disconnected'));
          connection.on('reconnected', () => console.log('reconnected'));
          connection.on('disconnecting', () => console.log('disconnecting'));
        },
      },
    ),
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST,
        port: +process.env.REDIS_PORT,
        password: process.env.REDIS_PASSWORD,
      },
    }),
    VideoModule,
    ChatModule,
  ],
  exports: [VideoTranscriptService],
  controllers: [AppController],
  providers: [
    AppService,
    VideoTranscriptService,
    OpenAIService,
    PineconeService,
  ],
})
export class AppModule {}
