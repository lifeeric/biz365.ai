import { Op } from 'sequelize';
import { CustomerSegmentAttributes, CustomerSegmentCreationAttributes } from '../models/CustomerSegment';

// Get models from global scope
const CustomerSegment = (global as any).CustomerSegment;

export interface SegmentCriteria {
  minOrders?: number;
  maxOrders?: number;
  minSpent?: number;
  maxSpent?: number;
  lastOrderDays?: number;
  averageOrderValue?: number;
  customerSince?: Date;
  tags?: string[];
  location?: string;
  ageRange?: { min: number; max: number };
  gender?: string;
  preferences?: string[];
}

export interface CustomerSegmentData {
  segmentId: string;
  segmentName: string;
  description: string;
  customerCount: number;
  criteria: SegmentCriteria;
}

export class CustomerSegmentationService {
  
  // Default segments as per Instruction 15
  private readonly DEFAULT_SEGMENTS: CustomerSegmentData[] = [
    {
      segmentId: 'vip',
      segmentName: 'VIP',
      description: 'High-value customers',
      customerCount: 0,
      criteria: {
        minSpent: 1000,
        minOrders: 10,
        averageOrderValue: 100
      }
    },
    {
      segmentId: 'loyal',
      segmentName: 'Loyal',
      description: 'Regular repeat customers',
      customerCount: 0,
      criteria: {
        minOrders: 5,
        lastOrderDays: 30
      }
    },
    {
      segmentId: 'promising',
      segmentName: 'Promising',
      description: 'Showing growth potential',
      customerCount: 0,
      criteria: {
        minOrders: 2,
        maxOrders: 5,
        minSpent: 100,
        averageOrderValue: 50
      }
    },
    {
      segmentId: 'new',
      segmentName: 'New',
      description: 'Recently acquired customers',
      customerCount: 0,
      criteria: {
        maxOrders: 1,
        customerSince: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // Last 30 days
      }
    },
    {
      segmentId: 'at_risk',
      segmentName: 'At Risk',
      description: 'Declining engagement',
      customerCount: 0,
      criteria: {
        minOrders: 3,
        lastOrderDays: 90
      }
    },
    {
      segmentId: 'need_attention',
      segmentName: 'Need Attention',
      description: 'Requires re-engagement',
      customerCount: 0,
      criteria: {
        minOrders: 1,
        lastOrderDays: 60
      }
    },
    {
      segmentId: 'about_to_sleep',
      segmentName: 'About to Sleep',
      description: 'Reducing activity',
      customerCount: 0,
      criteria: {
        minOrders: 2,
        lastOrderDays: 45
      }
    },
    {
      segmentId: 'potential_loyalist',
      segmentName: 'Potential Loyalist',
      description: 'Could become loyal',
      customerCount: 0,
      criteria: {
        minOrders: 2,
        maxOrders: 4,
        averageOrderValue: 75
      }
    },
    {
      segmentId: 'cant_lose',
      segmentName: 'Can\'t Lose',
      description: 'Critical to retain',
      customerCount: 0,
      criteria: {
        minSpent: 500,
        minOrders: 8
      }
    },
    {
      segmentId: 'lost',
      segmentName: 'Lost',
      description: 'Inactive customers',
      customerCount: 0,
      criteria: {
        minOrders: 1,
        lastOrderDays: 180
      }
    }
  ];

  // =====================================================
  // SEGMENT MANAGEMENT
  // =====================================================

  // Get all segments for organization
  async getSegments(organizationId: string): Promise<CustomerSegmentAttributes[]> {
    try {
      const segments = await CustomerSegment.findAll({
        where: { organizationId },
        order: [['segmentName', 'ASC']]
      });

      return segments.map((segment: any) => segment.toJSON());
    } catch (error) {
      console.error('Error getting segments:', error);
      throw new Error('Failed to get customer segments');
    }
  }

  // Initialize default segments for organization
  async initializeDefaultSegments(organizationId: string): Promise<CustomerSegmentAttributes[]> {
    try {
      const existingSegments = await CustomerSegment.findAll({
        where: { organizationId }
      });

      // If segments already exist, return them
      if (existingSegments.length > 0) {
        return existingSegments.map((segment: any) => segment.toJSON());
      }

      // Create default segments
      const createdSegments = await Promise.all(
        this.DEFAULT_SEGMENTS.map(segmentData => 
          CustomerSegment.create({
            organizationId,
            segmentId: (segmentData as any).segmentId,
            segmentName: segmentData.segmentName,
            description: segmentData.description,
            customerCount: segmentData.customerCount,
            criteria: segmentData.criteria
          })
        )
      );

      return createdSegments.map(segment => segment.toJSON());
    } catch (error) {
      console.error('Error initializing default segments:', error);
      throw new Error('Failed to initialize default segments');
    }
  }

  // Get segment by ID
  async getSegmentById(segmentId: string, organizationId: string): Promise<CustomerSegmentAttributes | null> {
    try {
      const segment = await CustomerSegment.findOne({
        where: { segmentId, organizationId }
      });

      return segment ? segment.toJSON() : null;
    } catch (error) {
      console.error('Error getting segment by ID:', error);
      throw new Error('Failed to get segment');
    }
  }

  // Update segment
  async updateSegment(segmentId: string, organizationId: string, updateData: Partial<CustomerSegmentAttributes>): Promise<CustomerSegmentAttributes | null> {
    try {
      const segment = await CustomerSegment.findOne({
        where: { segmentId, organizationId }
      });

      if (!segment) {
        return null;
      }

      await segment.update(updateData);
      return segment.toJSON();
    } catch (error) {
      console.error('Error updating segment:', error);
      throw new Error('Failed to update segment');
    }
  }

  // =====================================================
  // CUSTOMER SEGMENTATION LOGIC
  // =====================================================

  // Calculate customer count for segment
  async calculateSegmentCustomerCount(segmentId: string, organizationId: string): Promise<number> {
    try {
      const segment = await this.getSegmentById(segmentId, organizationId);
      
      if (!segment) {
        return 0;
      }

      // This would typically query the customers table with the segment criteria
      // For now, we'll simulate the count based on criteria
      const count = await this.queryCustomersByCriteria(segment.criteria, organizationId);
      
      // Update the segment with new count
      await this.updateSegment(segmentId, organizationId, { customerCount: count });
      
      return count;
    } catch (error) {
      console.error('Error calculating segment customer count:', error);
      throw new Error('Failed to calculate segment customer count');
    }
  }

  // Update all segment customer counts
  async updateAllSegmentCounts(organizationId: string): Promise<void> {
    try {
      const segments = await this.getSegments(organizationId);
      
      await Promise.all(
        segments.map((segment: any) => 
          this.calculateSegmentCustomerCount(segment.segmentId || segment.id, organizationId)
        )
      );
    } catch (error) {
      console.error('Error updating all segment counts:', error);
      throw new Error('Failed to update segment counts');
    }
  }

  // Query customers by criteria (simplified implementation)
  private async queryCustomersByCriteria(criteria: SegmentCriteria, organizationId: string): Promise<number> {
    try {
      // This is a simplified implementation
      // In a real application, this would query the customers table with complex SQL
      
      const whereClause: any = { organizationId };
      
      // Apply criteria filters
      if (criteria.minOrders) {
        whereClause.orderCount = { [Op.gte]: criteria.minOrders };
      }
      
      if (criteria.maxOrders) {
        whereClause.orderCount = { ...whereClause.orderCount, [Op.lte]: criteria.maxOrders };
      }
      
      if (criteria.minSpent) {
        whereClause.totalSpent = { [Op.gte]: criteria.minSpent };
      }
      
      if (criteria.maxSpent) {
        whereClause.totalSpent = { ...whereClause.totalSpent, [Op.lte]: criteria.maxSpent };
      }
      
      if (criteria.lastOrderDays) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - criteria.lastOrderDays);
        whereClause.lastOrderDate = { [Op.lte]: cutoffDate };
      }
      
      if (criteria.customerSince) {
        whereClause.createdAt = { [Op.gte]: criteria.customerSince };
      }
      
      // This would typically be a complex query to the customers table
      // For now, return a mock count
      const mockCount = Math.floor(Math.random() * 100) + 10;
      return mockCount;
      
    } catch (error) {
      console.error('Error querying customers by criteria:', error);
      return 0;
    }
  }

  // =====================================================
  // SEGMENT-BASED CAMPAIGN TARGETING
  // =====================================================

  // Get customers for segment (for campaign targeting)
  async getCustomersForSegment(segmentId: string, organizationId: string, limit: number = 100, offset: number = 0): Promise<any[]> {
    try {
      const segment = await this.getSegmentById(segmentId, organizationId);
      
      if (!segment) {
        return [];
      }

      // This would typically query the customers table with the segment criteria
      // For now, return mock customer data
      const mockCustomers = [];
      for (let i = 0; i < Math.min(limit, 20); i++) {
        mockCustomers.push({
          id: `customer_${i + offset}`,
          email: `customer${i + offset}@example.com`,
          firstName: `Customer`,
          lastName: `${i + offset}`,
          segment: segmentId,
          lastOrderDate: new Date(Date.now() - Math.random() * 90 * 24 * 60 * 60 * 1000),
          totalSpent: Math.floor(Math.random() * 1000) + 50,
          orderCount: Math.floor(Math.random() * 10) + 1
        });
      }

      return mockCustomers;
    } catch (error) {
      console.error('Error getting customers for segment:', error);
      throw new Error('Failed to get customers for segment');
    }
  }

  // Get segment statistics
  async getSegmentStatistics(organizationId: string): Promise<any> {
    try {
      const segments = await this.getSegments(organizationId);
      
      const totalCustomers = segments.reduce((sum, segment) => sum + segment.customerCount, 0);
      
      const statistics = {
        totalSegments: segments.length,
        totalCustomers,
        segments: segments.map(segment => ({
      segmentId: (segment as any).segmentId || segment.id,
      segmentName: (segment as any).segmentName || segment.name,
          customerCount: segment.customerCount,
          percentage: totalCustomers > 0 ? ((segment.customerCount / totalCustomers) * 100).toFixed(2) : 0
        })),
        distribution: {
          highValue: segments.filter((s: any) => ['vip', 'loyal', 'cant_lose'].includes(s.segmentId || s.id)).reduce((sum, s) => sum + s.customerCount, 0),
          mediumValue: segments.filter((s: any) => ['promising', 'potential_loyalist'].includes(s.segmentId || s.id)).reduce((sum, s) => sum + s.customerCount, 0),
          lowValue: segments.filter((s: any) => ['new', 'at_risk', 'need_attention', 'about_to_sleep', 'lost'].includes(s.segmentId || s.id)).reduce((sum, s) => sum + s.customerCount, 0)
        }
      };

      return statistics;
    } catch (error) {
      console.error('Error getting segment statistics:', error);
      throw new Error('Failed to get segment statistics');
    }
  }

  // =====================================================
  // CUSTOM SEGMENT CREATION
  // =====================================================

  // Create custom segment
  async createCustomSegment(organizationId: string, segmentData: Omit<CustomerSegmentAttributes, 'id' | 'organizationId' | 'customerCount'>): Promise<CustomerSegmentAttributes> {
    try {
      // Check if segment ID already exists
      const existingSegment = await CustomerSegment.findOne({
        where: { segmentId: (segmentData as any).segmentId, organizationId }
      });

      if (existingSegment) {
        throw new Error('Segment ID already exists');
      }

      const segment = await CustomerSegment.create({
        ...segmentData,
        organizationId,
        customerCount: 0
      });

      // Calculate initial customer count
      await this.calculateSegmentCustomerCount(segment.segmentId, organizationId);

      return segment.toJSON();
    } catch (error) {
      console.error('Error creating custom segment:', error);
      throw new Error('Failed to create custom segment');
    }
  }

  // Delete custom segment
  async deleteCustomSegment(segmentId: string, organizationId: string): Promise<boolean> {
    try {
      // Don't allow deletion of default segments
      const defaultSegmentIds = this.DEFAULT_SEGMENTS.map(s => s.segmentId);
      if (defaultSegmentIds.includes(segmentId)) {
        throw new Error('Cannot delete default segments');
      }

      const segment = await CustomerSegment.findOne({
        where: { segmentId, organizationId }
      });

      if (!segment) {
        return false;
      }

      await segment.destroy();
      return true;
    } catch (error) {
      console.error('Error deleting custom segment:', error);
      throw new Error('Failed to delete custom segment');
    }
  }

  // =====================================================
  // SEGMENT ANALYTICS
  // =====================================================

  // Get segment performance analytics
  async getSegmentPerformanceAnalytics(organizationId: string, dateRange?: { start: Date; end: Date }): Promise<any> {
    try {
      const segments = await this.getSegments(organizationId);
      
      // This would typically query campaign performance data grouped by segments
      // For now, return mock analytics
      const analytics = {
        totalSegments: segments.length,
        totalCustomers: segments.reduce((sum, s) => sum + s.customerCount, 0),
        segmentPerformance: segments.map(segment => ({
      segmentId: (segment as any).segmentId || segment.id,
      segmentName: (segment as any).segmentName || segment.name,
          customerCount: segment.customerCount,
          campaignReach: Math.floor(Math.random() * segment.customerCount),
          campaignClicks: Math.floor(Math.random() * 50),
          campaignConversions: Math.floor(Math.random() * 10),
          averageCTR: (Math.random() * 5).toFixed(2),
          averageConversionRate: (Math.random() * 3).toFixed(2)
        })),
        topPerformingSegments: segments
          .sort((a, b) => b.customerCount - a.customerCount)
          .slice(0, 3)
          .map(s => ({
            segmentId: (s as any).segmentId || s.id,
            segmentName: s.segmentName,
            customerCount: s.customerCount
          }))
      };

      return analytics;
    } catch (error) {
      console.error('Error getting segment performance analytics:', error);
      throw new Error('Failed to get segment performance analytics');
    }
  }
}

export default new CustomerSegmentationService();
