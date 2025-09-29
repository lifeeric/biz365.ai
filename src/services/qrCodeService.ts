import { QRCode } from '../models/QRCode';
import { QRScan } from '../models/QRScan';
import { QRRedemption } from '../models/QRRedemption';
import { Customer } from '../models/Customer';
import { User } from '../models/User';
import QRCodeGenerator from 'qrcode';
import crypto from 'crypto';
import { CustomError } from '../utils/customError';
import emailService from './emailService';
import whatsappService from './whatsappService';

export interface QRCodeCreateData {
  name: string;
  title: string;
  description?: string;
  reward_type: 'discount' | 'loyalty_points' | 'cashback' | 'free_item' | 'custom';
  reward_value?: number;
  reward_description?: string;
  target_segments?: string[];
  terms_conditions?: string;
  redemption_limit?: number;
  per_customer_limit?: number;
  applicable_stores?: string[];
  expiry_date?: Date;
  reminder_settings?: any;
  landing_page_design?: any;
}

export interface QRScanData {
  qr_code_id: string;
  customer_id?: string;
  scan_ip?: string;
  user_agent?: string;
  referrer?: string;
  device_info?: any;
  location_data?: any;
}

export interface QRRedemptionData {
  scan_id: string;
  customer_email?: string;
  customer_phone?: string;
  customer_name?: string;
  store_id?: string;
  notes?: string;
}

export interface QRAnalytics {
  total_scans: number;
  total_redemptions: number;
  conversion_rate: number;
  unique_customers: number;
  device_breakdown: any;
  location_breakdown: any;
  daily_scans: any[];
  daily_redemptions: any[];
  top_referrers: any[];
}

class QRCodeService {
  /**
   * Create a new QR code
   */
  async createQRCode(organizationId: string, userId: string, data: QRCodeCreateData): Promise<QRCode> {
    try {
      // Generate unique QR code URL
      const qrCodeUrl = this.generateUniqueQRCodeUrl();
      
      // Generate QR code data
      const landingPageUrl = `${process.env.FRONTEND_URL}/qr/${qrCodeUrl}`;
      const qrCodeData = await QRCodeGenerator.toString(landingPageUrl, {
        type: 'svg',
        width: 300,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      });

      // Create QR code record
      const qrCode = await QRCode.create({
        organization_id: organizationId,
        created_by: userId,
        qr_code_data: qrCodeData,
        qr_code_url: qrCodeUrl,
        ...data
      });

      return qrCode;
    } catch (error) {
      console.error('Error creating QR code:', error);
      throw new CustomError('Failed to create QR code', 500);
    }
  }

  /**
   * Get QR codes for organization
   */
  async getQRCodes(organizationId: string, filters: any = {}): Promise<QRCode[]> {
    try {
      const where: any = { organization_id: organizationId };

      if (filters.status) {
        where.status = filters.status;
      }

      if (filters.reward_type) {
        where.reward_type = filters.reward_type;
      }

      if (filters.search) {
        where[Op.or] = [
          { name: { [Op.iLike]: `%${filters.search}%` } },
          { title: { [Op.iLike]: `%${filters.search}%` } }
        ];
      }

      const qrCodes = await QRCode.findAll({
        where,
        include: [
          {
            model: User,
            as: 'creator',
            attributes: ['id', 'first_name', 'last_name', 'email']
          }
        ],
        order: [['created_at', 'DESC']]
      });

      return qrCodes;
    } catch (error) {
      console.error('Error fetching QR codes:', error);
      throw new CustomError('Failed to fetch QR codes', 500);
    }
  }

  /**
   * Get QR code by ID
   */
  async getQRCodeById(id: string, organizationId: string): Promise<QRCode> {
    try {
      const qrCode = await QRCode.findOne({
        where: { id, organization_id: organizationId },
        include: [
          {
            model: User,
            as: 'creator',
            attributes: ['id', 'first_name', 'last_name', 'email']
          }
        ]
      });

      if (!qrCode) {
        throw new CustomError('QR code not found', 404);
      }

      return qrCode;
    } catch (error) {
      if (error instanceof CustomError) throw error;
      console.error('Error fetching QR code:', error);
      throw new CustomError('Failed to fetch QR code', 500);
    }
  }

  /**
   * Get QR code by URL
   */
  async getQRCodeByUrl(qrCodeUrl: string): Promise<QRCode> {
    try {
      const qrCode = await QRCode.findOne({
        where: { qr_code_url: qrCodeUrl }
      });

      if (!qrCode) {
        throw new CustomError('QR code not found', 404);
      }

      return qrCode;
    } catch (error) {
      if (error instanceof CustomError) throw error;
      console.error('Error fetching QR code by URL:', error);
      throw new CustomError('Failed to fetch QR code', 500);
    }
  }

  /**
   * Update QR code
   */
  async updateQRCode(id: string, organizationId: string, data: Partial<QRCodeCreateData>): Promise<QRCode> {
    try {
      const qrCode = await this.getQRCodeById(id, organizationId);

      // Update QR code
      await qrCode.update(data);

      // If QR code data changed, regenerate QR code
      if (data.landing_page_design) {
        const landingPageUrl = qrCode.getLandingPageUrl();
        const qrCodeData = await QRCodeGenerator.toString(landingPageUrl, {
          type: 'svg',
          width: 300,
          margin: 2,
          color: {
            dark: data.landing_page_design.qr_color || '#000000',
            light: '#FFFFFF'
          }
        });
        await qrCode.update({ qr_code_data: qrCodeData });
      }

      return qrCode;
    } catch (error) {
      if (error instanceof CustomError) throw error;
      console.error('Error updating QR code:', error);
      throw new CustomError('Failed to update QR code', 500);
    }
  }

  /**
   * Delete QR code
   */
  async deleteQRCode(id: string, organizationId: string): Promise<void> {
    try {
      const qrCode = await this.getQRCodeById(id, organizationId);
      await qrCode.destroy();
    } catch (error) {
      if (error instanceof CustomError) throw error;
      console.error('Error deleting QR code:', error);
      throw new CustomError('Failed to delete QR code', 500);
    }
  }

  /**
   * Activate QR code
   */
  async activateQRCode(id: string, organizationId: string): Promise<QRCode> {
    try {
      const qrCode = await this.getQRCodeById(id, organizationId);
      
      if (qrCode.isExpired()) {
        throw new CustomError('Cannot activate expired QR code', 400);
      }

      await qrCode.update({ status: 'active' });
      return qrCode;
    } catch (error) {
      if (error instanceof CustomError) throw error;
      console.error('Error activating QR code:', error);
      throw new CustomError('Failed to activate QR code', 500);
    }
  }

  /**
   * Pause QR code
   */
  async pauseQRCode(id: string, organizationId: string): Promise<QRCode> {
    try {
      const qrCode = await this.getQRCodeById(id, organizationId);
      await qrCode.update({ status: 'paused' });
      return qrCode;
    } catch (error) {
      if (error instanceof CustomError) throw error;
      console.error('Error pausing QR code:', error);
      throw new CustomError('Failed to pause QR code', 500);
    }
  }

  /**
   * Record QR code scan
   */
  async recordScan(scanData: QRScanData): Promise<QRScan> {
    try {
      const qrCode = await QRCode.findByPk(scanData.qr_code_id);
      if (!qrCode) {
        throw new CustomError('QR code not found', 404);
      }

      // Create scan record
      const scan = await QRScan.create({
        ...scanData,
        organization_id: qrCode.organization_id
      });

      // Update scan count
      await qrCode.increment('scan_count');

      return scan;
    } catch (error) {
      if (error instanceof CustomError) throw error;
      console.error('Error recording scan:', error);
      throw new CustomError('Failed to record scan', 500);
    }
  }

  /**
   * Create redemption
   */
  async createRedemption(qrCodeId: string, scanId: string, redemptionData: QRRedemptionData): Promise<QRRedemption> {
    try {
      const qrCode = await QRCode.findByPk(qrCodeId);
      if (!qrCode) {
        throw new CustomError('QR code not found', 404);
      }

      if (!qrCode.canRedeem()) {
        throw new CustomError('QR code is not available for redemption', 400);
      }

      // Check if customer already redeemed this QR code
      if (redemptionData.customer_email || redemptionData.customer_phone) {
        const existingRedemption = await QRRedemption.findOne({
          where: {
            qr_code_id: qrCodeId,
            [Op.or]: [
              { customer_email: redemptionData.customer_email },
              { customer_phone: redemptionData.customer_phone }
            ],
            status: ['pending', 'redeemed']
          }
        });

        if (existingRedemption && qrCode.per_customer_limit === 1) {
          throw new CustomError('Customer has already redeemed this offer', 400);
        }
      }

      // Generate redemption code
      const redemptionCode = this.generateRedemptionCode();

      // Create redemption record
      const redemption = await QRRedemption.create({
        qr_code_id: qrCodeId,
        scan_id: scanId,
        organization_id: qrCode.organization_id,
        reward_type: qrCode.reward_type,
        reward_value: qrCode.reward_value,
        redemption_code: redemptionCode,
        ...redemptionData
      });

      // Update redemption count
      await qrCode.increment('redemption_count');

      // Mark scan as redeemed
      await QRScan.update(
        { is_redeemed: true },
        { where: { id: scanId } }
      );

      // Send confirmation email/SMS if contact info provided
      if (redemptionData.customer_email) {
        await this.sendRedemptionConfirmation(redemption, 'email');
      }
      if (redemptionData.customer_phone) {
        await this.sendRedemptionConfirmation(redemption, 'sms');
      }

      return redemption;
    } catch (error) {
      if (error instanceof CustomError) throw error;
      console.error('Error creating redemption:', error);
      throw new CustomError('Failed to create redemption', 500);
    }
  }

  /**
   * Process redemption
   */
  async processRedemption(redemptionId: string, redeemedBy: string, storeId?: string): Promise<QRRedemption> {
    try {
      const redemption = await QRRedemption.findByPk(redemptionId);
      if (!redemption) {
        throw new CustomError('Redemption not found', 404);
      }

      if (!redemption.canBeRedeemed()) {
        throw new CustomError('Redemption cannot be processed', 400);
      }

      // Update redemption status
      await redemption.update({
        status: 'redeemed',
        redeemed_at: new Date(),
        redeemed_by: redeemedBy,
        store_id: storeId
      });

      return redemption;
    } catch (error) {
      if (error instanceof CustomError) throw error;
      console.error('Error processing redemption:', error);
      throw new CustomError('Failed to process redemption', 500);
    }
  }

  /**
   * Get QR code analytics
   */
  async getQRAnalytics(qrCodeId: string, organizationId: string, dateRange?: { start: Date; end: Date }): Promise<QRAnalytics> {
    try {
      const qrCode = await this.getQRCodeById(qrCodeId, organizationId);

      const whereClause: any = { qr_code_id: qrCodeId };
      if (dateRange) {
        whereClause.created_at = {
          [Op.between]: [dateRange.start, dateRange.end]
        };
      }

      // Get basic stats
      const totalScans = await QRScan.count({ where: whereClause });
      const totalRedemptions = await QRRedemption.count({ 
        where: { ...whereClause, status: 'redeemed' } 
      });
      const uniqueCustomers = await QRScan.count({ 
        where: { ...whereClause, customer_id: { [Op.ne]: null } },
        distinct: true,
        col: 'customer_id'
      });

      // Get device breakdown
      const deviceBreakdown = await QRScan.findAll({
        attributes: [
          'device_info',
          [sequelize.fn('COUNT', sequelize.col('id')), 'count']
        ],
        where: whereClause,
        group: ['device_info'],
        raw: true
      });

      // Get location breakdown
      const locationBreakdown = await QRScan.findAll({
        attributes: [
          'location_data',
          [sequelize.fn('COUNT', sequelize.col('id')), 'count']
        ],
        where: whereClause,
        group: ['location_data'],
        raw: true
      });

      // Get daily scans
      const dailyScans = await QRScan.findAll({
        attributes: [
          [sequelize.fn('DATE', sequelize.col('created_at')), 'date'],
          [sequelite.fn('COUNT', sequelize.col('id')), 'count']
        ],
        where: whereClause,
        group: [sequelize.fn('DATE', sequelize.col('created_at'))],
        order: [[sequelize.fn('DATE', sequelize.col('created_at')), 'ASC']],
        raw: true
      });

      // Get daily redemptions
      const dailyRedemptions = await QRRedemption.findAll({
        attributes: [
          [sequelize.fn('DATE', sequelize.col('created_at')), 'date'],
          [sequelize.fn('COUNT', sequelize.col('id')), 'count']
        ],
        where: { ...whereClause, status: 'redeemed' },
        group: [sequelize.fn('DATE', sequelize.col('created_at'))],
        order: [[sequelize.fn('DATE', sequelize.col('created_at')), 'ASC']],
        raw: true
      });

      // Get top referrers
      const topReferrers = await QRScan.findAll({
        attributes: [
          'referrer',
          [sequelize.fn('COUNT', sequelize.col('id')), 'count']
        ],
        where: { ...whereClause, referrer: { [Op.ne]: null } },
        group: ['referrer'],
        order: [[sequelize.literal('count'), 'DESC']],
        limit: 10,
        raw: true
      });

      const conversionRate = totalScans > 0 ? (totalRedemptions / totalScans) * 100 : 0;

      return {
        total_scans: totalScans,
        total_redemptions: totalRedemptions,
        conversion_rate: Math.round(conversionRate * 100) / 100,
        unique_customers: uniqueCustomers,
        device_breakdown: deviceBreakdown,
        location_breakdown: locationBreakdown,
        daily_scans: dailyScans,
        daily_redemptions: dailyRedemptions,
        top_referrers: topReferrers
      };
    } catch (error) {
      if (error instanceof CustomError) throw error;
      console.error('Error getting QR analytics:', error);
      throw new CustomError('Failed to get analytics', 500);
    }
  }

  /**
   * Generate unique QR code URL
   */
  private generateUniqueQRCodeUrl(): string {
    return crypto.randomBytes(8).toString('hex');
  }

  /**
   * Generate redemption code
   */
  private generateRedemptionCode(): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    return `QR${timestamp}${random}`.toUpperCase();
  }

  /**
   * Send redemption confirmation
   */
  private async sendRedemptionConfirmation(redemption: QRRedemption, method: 'email' | 'sms'): Promise<void> {
    try {
      if (method === 'email' && redemption.customer_email) {
        await emailService.sendEmail({
          to: redemption.customer_email,
          subject: 'Your QR Code Reward is Ready!',
          html: `
            <h2>Your Reward is Ready!</h2>
            <p>Thank you for scanning our QR code!</p>
            <p><strong>Redemption Code:</strong> ${redemption.redemption_code}</p>
            <p>Please show this code to redeem your reward at any of our stores.</p>
          `
        });
      }

      if (method === 'sms' && redemption.customer_phone) {
        await whatsappService.sendMessage({
          to: redemption.customer_phone,
          message: `Your QR Code reward is ready! Redemption Code: ${redemption.redemption_code}. Show this code to redeem your reward.`
        });
      }
    } catch (error) {
      console.error('Error sending redemption confirmation:', error);
      // Don't throw error as this is not critical
    }
  }
}

export default new QRCodeService();
