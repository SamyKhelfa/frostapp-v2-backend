import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';

import { PrismaService } from 'src/prisma/prisma.service';

@ApiTags('Health')
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /** Appelée par l'hébergeur pour savoir si le serveur répond. */
  @Get('/')
  async check() {
    await this.prisma.$queryRaw`SELECT 1`;

    return { status: 'ok' };
  }
}
