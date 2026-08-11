import { Injectable } from '@nestjs/common';
import { Message } from 'src/schemas/message.schema';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(Message.name) private MessageModel: Model<Message>,
  ) {}
  async create(message: Message): Promise<Message> {
    return this.MessageModel.create(message);
  }
}
