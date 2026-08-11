import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type VideoDocument = HydratedDocument<Video>;

export enum ProcessStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  FAILED = 'FAILED',
  COMPLETED = 'COMPLETED',
}

@Schema({
  timestamps: true,
})
export class Video {
  @Prop({ required: true })
  videoId: string;

  @Prop({ default: '' })
  summary: string;

  @Prop({ type: [String], default: [] })
  possibleQuestions: string[];

  @Prop({
    type: String,
    enum: ProcessStatus,
    default: ProcessStatus.PENDING,
  })
  embeddingGenerationStatus: ProcessStatus;

  @Prop({ type: String, required: false })
  embeddingErrorInfo?: string;

  @Prop({
    type: String,
    enum: ProcessStatus,
    default: ProcessStatus.PENDING,
  })
  summaryGenerationStatus: ProcessStatus;

  @Prop({ type: String, required: false })
  summaryErrorInfo?: string;
}

export const VideoSchema = SchemaFactory.createForClass(Video);
