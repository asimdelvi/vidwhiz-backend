import { Controller, Post, Body } from '@nestjs/common';
import { ChatService } from './chat.service';
import { AskChatDto } from './dto/ask-chat.dto';
import { MessageRoleType } from 'src/schemas/message.schema';
import { PineconeService } from 'src/pinecone/pinecone.service';
import { OpenAIService } from 'src/openai/openai.service';
import { ChatCompletionMessageParam } from 'openai/resources';

@Controller('chat')
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly PineConeService: PineconeService,
    private readonly OpenAiService: OpenAIService,
  ) {}

  @Post()
  async create(@Body() askChatDto: AskChatDto) {
    const openAiChat = this.OpenAiService.getOpenAIChat();
    const openAiEmbedding = this.OpenAiService.getOpenAIEmbedding();
    const pc = this.PineConeService.getPineconeClient();

    const content = askChatDto.content;
    const videoId = askChatDto.videoId;
    const conversation = askChatDto.conversation;

    await this.chatService.create({
      videoId,
      content,
      role: MessageRoleType.USER,
    });

    const embeddingRes = await openAiEmbedding.embeddings.create({
      model: 'text-embedding-3-small',
      input: content,
    });

    const contentEmbedding = embeddingRes.data[0].embedding;

    const index = pc.Index('video-transcripts');
    const embeddingChunks = await index.query({
      vector: contentEmbedding,
      topK: 5,
      includeMetadata: true,
      filter: {
        videoId,
      },
    });

    const videoChunks = embeddingChunks.matches.map((chu) => chu.metadata.text);

    const messages: ChatCompletionMessageParam[] = [
      {
        role: 'system',
        content: `You are an helpful assistant of video transcript:\n\n${videoChunks.join('\n\n')}
					note
					- dont provide the context.
					- keep response as short as possible.
					- stick to context of video transcript if users asks over the context questions politly reject it.
					- renponse should be properly formatted.
					- act as a first person.
					- tone casual-professional.
					- use emoji's if possible.
					- answer in brief.
					- if user specifically ask for detail answer provide it in good consice format.
					- stick to the video context.
					- greet only at the beginning of the conversion.
					\n\n
				`,
      },
    ];

    conversation.forEach((entry) => {
      messages.push({
        role: `${entry.role}`,
        content: `${entry.content}`,
      });
    });

    messages.push({
      role: 'user',
      content,
    });

    const chatRes = await openAiChat.chat.completions.create({
      messages,
      model: 'gpt-4o',
    });

    const resMessage = chatRes.choices[0].message.content;

    await this.chatService.create({
      videoId,
      content: resMessage,
      role: MessageRoleType.ASSISTANT,
    });

    return { response: resMessage };
  }
}
