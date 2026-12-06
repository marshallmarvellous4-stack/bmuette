import { Throttle } from '@nestjs/throttler';
import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard, UserId } from '../common/auth.guard';
import { ZodPipe } from '../common/zod.pipe';
import { StoriesService } from './stories.service';

const create = z.object({ mediaId: z.string().uuid(), caption: z.string().max(200).optional() });

@Controller('stories')
@UseGuards(AuthGuard)
export class StoriesController {
  constructor(private stories: StoriesService) {}
  @Throttle({ default: { limit: 20, ttl: 60_000 } }) @Post() add(@UserId() u: string, @Body(new ZodPipe(create)) b: z.infer<typeof create>) { return this.stories.create(u, b); }
  @Get('feed') feed(@UserId() u: string) { return this.stories.feed(u); }
  @Get('user/:username') ofUser(@UserId() u: string, @Param('username') username: string) { return this.stories.ofUser(u, username.slice(0, 40)); }
  @Post(':id/view') @HttpCode(200) view(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string) { return this.stories.markViewed(u, id); }
  @Get(':id/viewers') viewers(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string) { return this.stories.viewers(u, id); }
  @Delete(':id') @HttpCode(200) remove(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string) { return this.stories.remove(u, id); }
}
