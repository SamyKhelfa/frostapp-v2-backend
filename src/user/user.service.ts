import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ParticipantRole, ParticipantStatus, User } from '@prisma/client';
import {
  PaginatedResult,
  PaginationParams,
} from 'src/common/interfaces/pagination.interface';
import { PrismaService } from 'src/prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { CloudinaryService } from '../cloudinary/cloudinary.service';

const userPublicSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  active: true,
  createdAt: true,
  updatedAt: true,
  avatar: true,
  emailVerified: true,
} as const;

export type UserPublic = Omit<User, 'password'>;

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    private prisma: PrismaService,
    private cloudinaryService: CloudinaryService,
  ) {}

  findUserById(userId: number): Promise<User | null> {
    if (!userId) {
      return null;
    }

    return this.prisma.user.findUnique({
      where: { id: userId },
    });
  }

  findAllSafe(): Promise<UserPublic[]> {
    return this.prisma.user.findMany({
      orderBy: { id: 'asc' },
      select: userPublicSelect,
    });
  }

  async findAllSafePaginated(
    params: PaginationParams,
  ): Promise<PaginatedResult<UserPublic>> {
    const { page, limit, enablePagination } = params;

    if (!enablePagination) {
      const data = await this.prisma.user.findMany({
        orderBy: { id: 'asc' },
        select: userPublicSelect,
      });
      return {
        data,
        total: data.length,
        page: 1,
        limit: data.length,
        enablePagination: false,
      };
    }

    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        orderBy: { id: 'asc' },
        select: userPublicSelect,
        skip,
        take: limit,
      }),
      this.prisma.user.count(),
    ]);

    return {
      data,
      total,
      page,
      limit,
      enablePagination: true,
    };
  }

  findByIdSafe(id: number): Promise<UserPublic | null> {
    return this.prisma.user.findUnique({
      where: { id },
      select: userPublicSelect,
    });
  }

  async setActive(id: number, active: boolean): Promise<UserPublic | null> {
    const exists = await this.prisma.user.findUnique({ where: { id } });

    if (!exists) {
      return null;
    }

    return this.prisma.user.update({
      where: { id },
      data: { active },
      select: userPublicSelect,
    });
  }

  async updateMe(
    userId: number,
    data: { name?: string; email?: string; avatar?: string },
  ): Promise<UserPublic> {
    if (data.email) {
      const existing = await this.prisma.user.findUnique({
        where: { email: data.email },
      });
      if (existing && existing.id !== userId) {
        throw new HttpException('Email already in use', HttpStatus.CONFLICT);
      }
    }

    return this.prisma.user.update({
      where: { id: userId },
      data,
      select: userPublicSelect,
    });
  }

  async deleteUser(id: number): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new HttpException('User not found', HttpStatus.NOT_FOUND);
    }

    await this.prisma.$transaction(async (tx) => {
      const owned = await tx.conversationParticipant.findMany({
        where: { userId: id, role: ParticipantRole.OWNER },
        select: { conversationId: true },
      });

      // Une communauté passe à son plus ancien admin, sinon à son plus ancien
      // membre. Sans autre membre, elle disparaît avec son propriétaire.
      for (const { conversationId } of owned) {
        const others = await tx.conversationParticipant.findMany({
          where: {
            conversationId,
            userId: { not: id },
            status: ParticipantStatus.ACTIVE,
          },
          orderBy: { joinedAt: 'asc' },
        });

        const heir =
          others.find(({ role }) => role === ParticipantRole.ADMIN) ??
          others[0];

        if (heir) {
          await tx.conversationParticipant.update({
            where: { id: heir.id },
            data: { role: ParticipantRole.OWNER },
          });
        } else {
          await tx.conversation.delete({ where: { id: conversationId } });
        }
      }

      await tx.user.delete({ where: { id } });
    });

    if (!user.avatar) return;

    try {
      await this.cloudinaryService.deleteAvatar(user.avatar);
    } catch (error) {
      this.logger.error(`Avatar non supprimé (user ${id}) : ${error.message}`);
    }
  }

  async deleteMe(id: number, password: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new HttpException('User not found', HttpStatus.NOT_FOUND);
    }

    // Pas de 401 ici : l'app le prendrait pour une session expirée.
    if (!(await bcrypt.compare(password, user.password))) {
      throw new HttpException('Mot de passe incorrect', HttpStatus.BAD_REQUEST);
    }

    await this.deleteUser(id);
  }

  async changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });

    if (!user) {
      throw new HttpException('User not found', HttpStatus.NOT_FOUND);
    }

    const isCorrect = bcrypt.compareSync(currentPassword, user.password);
    if (!isCorrect) {
      throw new HttpException(
        'Mot de passe actuel incorrect',
        HttpStatus.BAD_REQUEST,
      );
    }

    const isSameAsOld = bcrypt.compareSync(newPassword, user.password);
    if (isSameAsOld) {
      throw new HttpException(
        'New password must be different from the current one',
        HttpStatus.BAD_REQUEST,
      );
    }

    const salt = bcrypt.genSaltSync(10);
    const hashed = bcrypt.hashSync(newPassword, salt);

    await this.prisma.user.update({
      where: { id: userId },
      data: { password: hashed },
    });
  }
}
