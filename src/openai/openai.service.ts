import { Injectable } from '@nestjs/common';
import { AzureOpenAI, AzureClientOptions } from 'openai';

@Injectable()
export class OpenAIService {
  private connection: AzureOpenAI;
  private apiVersion = '2024-10-21';
  private deployment: string;

  constructor() {
    const configuration: AzureClientOptions = {
      apiKey: process.env.AZURE_OPENAI_API_KEY,
      endpoint: process.env.AZURE_OPENAI_ENDPOINT,
      apiVersion: this.apiVersion,
      deployment: this.deployment,
    };
    this.connection = new AzureOpenAI(configuration);
  }

  getOpenAIChat() {
    this.deployment = 'gpt-4o';

    return this.connection;
  }

  getOpenAIEmbedding() {
    this.deployment = 'text-embedding-3-small';

    return this.connection;
  }
}
