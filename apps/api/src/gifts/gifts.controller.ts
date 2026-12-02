import { Body, Controller, Get, HttpCode, NotFoundException, Param, ParseIntPipe, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard, MaybeUserId, OptionalAuthGuard, UserId } from '../common/auth.guard';
import { ZodPipe } from '../common/zod.pipe';
import { AdminGuard } from '../admin/admin.guard';
import { FraudService } from './fraud.service';
import { GiftsService } from './gifts.service';
import { LeaderboardService } from './leaderboard.service';
import { WalletService } from './wallet.service';

const send = z.object({ gift: z.string().min(2).max(30), qty: z.number().int().min(1).max(99).default(1), message: z.string().trim().max(140).optional() });
const decideFraud = z.object({ decision: z.enum(['dismiss', 'confirm']), note: z.string().trim().max(500).optional() });
const buy = z.object({ packId: z.string().min(3).max(30), currency: z.enum(['NGN', 'USD']) });

@Controller()
export class GiftsController {
  constructor(private gifts: GiftsService, private wallet: WalletService, private fraud: FraudService, private boards: LeaderboardService) {}

  // ---- staff: gift fraud alerts
  @Get('admin/api/fraud') @UseGuards(AdminGuard) async fraudList(@Query('status') status?: string) {
    const s = status === 'open' || status === 'dismissed' || status === 'confirmed' ? status : undefined;
    return { ...(await this.fraud.list(s)), counts: await this.fraud.openCount() };
  }
  @Post('admin/api/fraud/:id/resolve') @UseGuards(AdminGuard) @HttpCode(200)
  async fraudResolve(@UserId() a: string, @Param('id', ParseIntPipe) id: number, @Body(new ZodPipe(decideFraud)) b: z.infer<typeof decideFraud>) {
    const r = await this.fraud.resolve(a, id, b.decision, b.note);
    if (!r) throw new NotFoundException('That alert is already closed');
    return r;
  }

  // ---- leaderboards and challenges
  @Get('leaderboards/gifts') @UseGuards(OptionalAuthGuard)
  leaderboard(@MaybeUserId() u: string | undefined, @Query('board') board?: string, @Query('period') period?: string) {
    return this.boards.gifts(board === 'creators' ? 'creators' : 'gifters', period === 'week' || period === 'all' ? period : 'month', u);
  }
  @Get('challenges/current') @UseGuards(OptionalAuthGuard) challenge(@MaybeUserId() u: string | undefined) { return this.boards.current(u); }
  @Get('challenges/:slug') @UseGuards(OptionalAuthGuard) standings(@MaybeUserId() u: string | undefined, @Param('slug') slug: string) { return this.boards.standings(slug.slice(0, 60), u); }

  @Get('gifts') @UseGuards(AuthGuard) catalog() { return this.gifts.catalog(); }
  @Get('wallet') @UseGuards(AuthGuard) async getWallet(@UserId() u: string) { return { ...(await this.wallet.balance(u)), packs: this.wallet.packs() }; }
  @Get('wallet/history') @UseGuards(AuthGuard) history(@UserId() u: string) { return this.wallet.history(u); }
  @Post('wallet/purchases') @UseGuards(AuthGuard) buy(@UserId() u: string, @Body(new ZodPipe(buy)) b: z.infer<typeof buy>) { return this.wallet.startPurchase(u, b.packId, b.currency); }
  @Get('wallet/purchases/:id') @UseGuards(AuthGuard) purchase(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string) { return this.wallet.getPurchase(u, id); }

  @Post('posts/:id/gifts') @UseGuards(AuthGuard) @HttpCode(201)
  send(@UserId() u: string, @Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(send)) b: z.infer<typeof send>) { return this.gifts.send(u, id, b); }
  @Get('posts/:id/gifts') @UseGuards(AuthGuard) forPost(@Param('id', ParseUUIDPipe) id: string) { return this.gifts.forPost(id); }
  @Get('me/earnings') @UseGuards(AuthGuard) earnings(@UserId() u: string) { return this.gifts.earnings(u); }
}
