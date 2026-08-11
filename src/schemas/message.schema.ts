import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type MessageDocument = HydratedDocument<Message>;

export enum MessageRoleType {
  USER = 'user',
  ASSISTANT = 'assistant',
}

@Schema({
  timestamps: true,
})
export class Message {
  @Prop({ required: true })
  videoId: string;

  @Prop()
  content: string;

  @Prop({
    type: String,
    enum: MessageRoleType,
    required: true,
  })
  role: MessageRoleType;
}

export const MessageSchema = SchemaFactory.createForClass(Message);
