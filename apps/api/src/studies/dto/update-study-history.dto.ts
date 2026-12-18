import { IsString, Matches, MaxLength } from 'class-validator';

export class UpdateStudyHistoryDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(10000)
  clinicalHistory!: string;
}
