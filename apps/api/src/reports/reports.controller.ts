import {
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Param,
  Body,
  Res,
  Query,
  Headers,
} from '@nestjs/common';
import { ReportsService } from './reports.service.js';
import { ListReportsQueryDto } from './dto/reports.dto.js';
import { CreateReportShareDto } from './dto/create-report-share.dto.js';
import {
  IsOptional,
  IsString,
  IsBoolean,
  IsIn,
  IsNotEmpty,
} from 'class-validator';
import { Roles, CurrentUser, Public } from '../auth/auth.decorators.js';
import type { Response } from 'express';
import type { UserRole } from '@prisma/client';

/**
 * Clinical report content. Actor identity (author) is NEVER accepted here --
 * the authenticated session is authoritative and only the assigned radiologist
 * may write clinical content.
 */
class ReportContentDto {
  @IsOptional()
  @IsString()
  clinicalHistory?: string;

  @IsOptional()
  @IsString()
  findings?: string;

  @IsOptional()
  @IsString()
  impression?: string;

  @IsOptional()
  @IsString()
  technique?: string;

  @IsOptional()
  @IsString()
  comparison?: string;

  @IsOptional()
  @IsString()
  recommendations?: string;

  @IsOptional()
  @IsString()
  contentHtml?: string;

  @IsOptional()
  @IsBoolean()
  criticalFinding?: boolean;
}

class ValidateDto {
  @IsIn(['SIGNED', 'DRAFT'] as const)
  status!: 'SIGNED' | 'DRAFT';

  @IsOptional()
  @IsString()
  reason?: string;
}

class AmendDto extends ReportContentDto {
  @IsString()
  @IsNotEmpty()
  reason!: string;
}

class ChangeRequestDto {
  @IsString()
  reason!: string;
}

class ChangeRequestRespondDto {
  @IsString()
  resolution!: string;
}

interface RequestUser {
  id: string;
  role: UserRole;
  hospitalId?: string;
  displayName?: string;
}

@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('shared')
  @Public()
  sharedReport(
    @Headers('x-report-share-token') token: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return this.reportsService.getSharedReport(token);
  }

  @Get()
  @Roles('RADIOLOGIST', 'MANAGER', 'ADMIN', 'HOSPITAL')
  list(@Query() dto: ListReportsQueryDto, @CurrentUser() user: RequestUser) {
    return this.reportsService.list(user, dto);
  }

  @Get(':studyUid/share-links')
  @Roles('HOSPITAL', 'MANAGER', 'ADMIN')
  shareLinks(
    @Param('studyUid') studyUid: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reportsService.listShareLinks(studyUid, user);
  }

  @Post(':studyUid/share-links')
  @Roles('HOSPITAL', 'MANAGER', 'ADMIN')
  createShareLink(
    @Param('studyUid') studyUid: string,
    @Body() dto: CreateReportShareDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reportsService.createShareLink(studyUid, dto, user);
  }

  @Delete(':studyUid/share-links/:linkId')
  @Roles('HOSPITAL', 'MANAGER', 'ADMIN')
  revokeShareLink(
    @Param('studyUid') studyUid: string,
    @Param('linkId') linkId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reportsService.revokeShareLink(studyUid, linkId, user);
  }

  @Get('hospital')
  @Roles('HOSPITAL', 'MANAGER', 'ADMIN')
  hospitalReports(@Query() dto: ListReportsQueryDto, @CurrentUser() user: RequestUser) {
    return this.reportsService.hospitalReports(user, dto);
  }

  @Get('change-requests')
  @Roles('RADIOLOGIST', 'MANAGER', 'ADMIN')
  changeRequests(@CurrentUser() user: RequestUser) {
    return this.reportsService.changeRequests(user);
  }

  @Get('hospital/:studyUid/pdf')
  @Roles('HOSPITAL', 'MANAGER', 'ADMIN')
  async hospitalPdf(
    @Param('studyUid') studyUid: string,
    @CurrentUser() user: RequestUser,
    @Res() res: Response,
  ) {
    await this.reportsService.hospitalPdf(studyUid, user, res);
  }

  @Get('hospital/:studyUid/docx')
  @Roles('HOSPITAL', 'MANAGER', 'ADMIN')
  async hospitalDocx(
    @Param('studyUid') studyUid: string,
    @CurrentUser() user: RequestUser,
    @Res() res: Response,
  ) {
    await this.reportsService.hospitalDocx(studyUid, user, res);
  }

  @Get(':studyUid/versions')
  @Roles('RADIOLOGIST', 'MANAGER', 'ADMIN', 'HOSPITAL')
  versions(
    @Param('studyUid') studyUid: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reportsService.getVersions(studyUid, user);
  }

  @Get(':studyUid')
  @Roles('RADIOLOGIST', 'MANAGER', 'ADMIN', 'HOSPITAL')
  getByStudy(@Param('studyUid') studyUid: string, @CurrentUser() user: RequestUser) {
    return this.reportsService.getByStudy(studyUid, user);
  }

  @Post(':studyUid')
  @Roles('RADIOLOGIST')
  createOrUpdate(
    @Param('studyUid') studyUid: string,
    @Body() dto: ReportContentDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reportsService.createOrUpdate(studyUid, dto, user);
  }

  @Patch(':studyUid/draft')
  @Roles('RADIOLOGIST')
  saveDraft(
    @Param('studyUid') studyUid: string,
    @Body() dto: ReportContentDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reportsService.saveDraft(studyUid, dto, user);
  }

  @Post(':studyUid/sign')
  @Roles('RADIOLOGIST')
  signOff(
    @Param('studyUid') studyUid: string,
    @CurrentUser() user: RequestUser,
  ) {
    // Signer identity is derived from the authenticated session, never from the
    // request body.
    return this.reportsService.signOff(studyUid, user);
  }

  @Post(':studyUid/amend')
  @Roles('RADIOLOGIST')
  amend(
    @Param('studyUid') studyUid: string,
    @Body() dto: AmendDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reportsService.amend(studyUid, dto, user);
  }

  @Post(':studyUid/validate')
  @Roles('MANAGER', 'ADMIN')
  validate(
    @Param('studyUid') studyUid: string,
    @Body() dto: ValidateDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reportsService.validate(studyUid, dto, user);
  }

  @Post(':studyUid/change-request')
  @Roles('MANAGER', 'ADMIN')
  requestChange(
    @Param('studyUid') studyUid: string,
    @Body() dto: ChangeRequestDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reportsService.requestChange(studyUid, dto, user);
  }

  @Post(':studyUid/verify')
  @Roles('MANAGER', 'ADMIN')
  verify(
    @Param('studyUid') studyUid: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reportsService.verify(studyUid, user);
  }

  @Post(':studyUid/release')
  @Roles('MANAGER', 'ADMIN')
  release(
    @Param('studyUid') studyUid: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reportsService.release(studyUid, user);
  }

  @Post(':studyUid/deliver')
  @Roles('MANAGER', 'ADMIN')
  deliver(
    @Param('studyUid') studyUid: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reportsService.deliver(studyUid, user);
  }

  @Post('change-requests/:id/respond')
  @Roles('RADIOLOGIST')
  respondChangeRequest(
    @Param('id') id: string,
    @Body() dto: ChangeRequestRespondDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reportsService.respondChangeRequest(id, dto, user);
  }
}