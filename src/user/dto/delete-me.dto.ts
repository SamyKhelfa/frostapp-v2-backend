import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class DeleteMeDTO {
  @ApiProperty({
    description: 'Mot de passe actuel, pour confirmer la suppression',
    example: 'Test1234!',
  })
  @IsString()
  password: string;
}
