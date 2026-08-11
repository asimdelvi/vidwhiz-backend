import { MessageRoleType } from 'src/schemas/message.schema';

interface Conversation {
  content: string;
  role: MessageRoleType;
}

export class AskChatDto {
  conversation: Conversation[];
  content: string;
  videoId: string;
}
