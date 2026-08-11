import { PartialType } from '@nestjs/mapped-types';
import { Video } from 'src/schemas/video.schema';

export class UpdateVideoDto extends PartialType(Video) {}
