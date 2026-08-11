import { Injectable } from '@nestjs/common';
import { CreateVideoDto } from './dto/create-video.dto';
import { UpdateVideoDto } from './dto/update-video.dto';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { InjectModel } from '@nestjs/mongoose';
import { Video } from 'src/schemas/video.schema';
import { Model } from 'mongoose';

@Injectable()
export class VideoService {
  constructor(
    @InjectModel(Video.name) private VideoModel: Model<Video>,
    @InjectQueue('embeddingQueue') private embeddingQueue: Queue,
  ) {}

  async generateEmbeddings(videoId: string) {
    return this.embeddingQueue.add('embedVideo', { videoId });
  }

  create(createVideoDto: CreateVideoDto) {
    return this.VideoModel.create(createVideoDto);
  }

  async findOneByVideoId(id: string) {
    return this.VideoModel.findOne({ videoId: id });
  }

  async update(videoId: string, updateVideoDto: UpdateVideoDto) {
    return this.VideoModel.findOneAndUpdate({ videoId }, updateVideoDto, {
      new: true,
    }).lean();
  }

  remove(id: number) {
    return `This action removes a #${id} video`;
  }
}
