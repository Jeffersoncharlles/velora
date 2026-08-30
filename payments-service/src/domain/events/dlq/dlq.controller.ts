import {
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Logger,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { DlqService } from './dlq.service';
import type { DLQMessage } from './dlq.interface';

@Controller('dlq')
export class DlqController {
  private readonly logger = new Logger(DlqController.name);

  constructor(private readonly dlqService: DlqService) {}

  @Get('stats')
  async getDlqStats() {
    try {
      const stats = await this.dlqService.getStats();
      return stats;
    } catch (error) {
      this.logger.error('❌ Error fetching DLQ stats:', error);
      throw new HttpException(
        'Failed to fetch DLQ stats',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('messages')
  async getMessages(
    @Query('limit') limit?: number,
  ): Promise<{ count: number; messages: DLQMessage[] }> {
    try {
      const parsedLimit = limit ? parseInt(limit.toString(), 10) : 10;
      const messages = await this.dlqService.peekMessages(parsedLimit);
      return { count: messages.length, messages };
    } catch (error) {
      this.logger.error('❌ Error fetching DLQ messages:', error);
      throw new HttpException(
        'Failed to fetch DLQ messages',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('reprocess/:orderId')
  async reprocessMessage(
    @Param('orderId') orderId: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const found = await this.dlqService.reprocessMessage(orderId);
      if (!found) {
        return {
          success: false,
          message: `Message with orderId ${orderId} not found in DLQ`,
        };
      }
      return {
        success: true,
        message: `Message ${orderId} sent back to main queue for reprocessing`,
      };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error('❌ Error reprocessing DLQ message:', error);
      throw new HttpException(
        'Failed to reprocess DLQ message',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Delete('messages/:orderId')
  async discardMessage(
    @Param('orderId') orderId: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const found = await this.dlqService.discardMessage(orderId);
      if (!found) {
        throw new HttpException(
          `Message with orderId ${orderId} not found in DLQ`,
          HttpStatus.NOT_FOUND,
        );
      }
      return {
        success: true,
        message: `Message ${orderId} permanently discarded from DLQ`,
      };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error('❌ Error reprocessing DLQ message:', error);
      throw new HttpException(
        'Failed to reprocess DLQ message',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Delete('purge')
  async purgeAll(): Promise<{ success: boolean; message: number }> {
    try {
      const purgedCount = await this.dlqService.purgeAll();
      return {
        success: true,
        message: purgedCount,
      };
    } catch (error) {
      this.logger.error('❌ Error purging DLQ messages:', error);
      throw new HttpException(
        'Failed to purge DLQ messages',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
