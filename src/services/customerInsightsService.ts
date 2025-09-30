/**
 * Customer Insights Service
 * Handles customer segmentation, analytics, and insights
 */

import { Op, QueryTypes } from 'sequelize';
import { sequelize } from '../config/database';
import { CustomerMetrics } from '../models/CustomerMetrics';
import { Order } from '../models/Order';

export interface CustomerSegment {
  id: string;
  name: string;
  color: string;
  description: string;
  criteria: {
    avgOrderValue?: { min?: number; max?: number };
    frequency?: { min?: number; max?: number };
    recency?: { min?: number; max?: number };
    totalOrders?: { min?: number; max?: number };
    inactiveDays?: { min?: number; max?: number };
  };
}

export interface CustomerInsights {
  totalCustomers: number;
  newCustomers: number;
  repeatCustomers: number;
  activeCustomers: number;
  retentionRate: number;
  averageOrderValue: number;
  customerEngagement: {
    totalInteractions: number;
    avgInteractionsPerCustomer: number;
    engagementRate: number;
  };
  segments: {
    [key: string]: {
      count: number;
      percentage: number;
      totalValue: number;
      avgValue: number;
    };
  };
  trends: {
    daily: Array<{
      date: string;
      newCustomers: number;
      activeCustomers: number;
      totalValue: number;
    }>;
    monthly: Array<{
      month: string;
      newCustomers: number;
      activeCustomers: number;
      totalValue: number;
    }>;
  };
}

export interface CustomerSegmentData {
  id: string;
  name: string;
  email: string;
  phone?: string;
  totalOrders: number;
  totalSpent: number;
  avgOrderValue: number;
  lastOrderDate: Date;
  inactiveDays: number;
  segment: string;
  segmentColor: string;
  createdAt: Date;
}

class CustomerInsightsService {
  // Define the 10 customer segments with color coding
  private readonly segments: CustomerSegment[] = [
    {
      id: 'vip',
      name: 'VIP',
      color: '#8B5CF6',
      description: 'High average spend + frequent purchases',
      criteria: {
        avgOrderValue: { min: 100 },
        frequency: { min: 4 },
        totalOrders: { min: 5 }
      }
    },
    {
      id: 'loyal',
      name: 'Loyal',
      color: '#10B981',
      description: 'Consistently active with varying spend',
      criteria: {
        frequency: { min: 3 },
        inactiveDays: { max: 30 }
      }
    },
    {
      id: 'cant_lose',
      name: 'Can\'t Lose',
      color: '#F59E0B',
      description: 'High value + frequent, trusted repeat buyers',
      criteria: {
        avgOrderValue: { min: 75 },
        frequency: { min: 3 },
        totalOrders: { min: 4 }
      }
    },
    {
      id: 'promising',
      name: 'Promising',
      color: '#06B6D4',
      description: 'Irregular but definite buyers, potential to upgrade',
      criteria: {
        totalOrders: { min: 2, max: 4 },
        inactiveDays: { max: 45 }
      }
    },
    {
      id: 'need_attention',
      name: 'Need Attention',
      color: '#F97316',
      description: 'Good past spend, inactive for 30+ days',
      criteria: {
        avgOrderValue: { min: 50 },
        inactiveDays: { min: 30, max: 50 }
      }
    },
    {
      id: 'about_to_sleep',
      name: 'About to Sleep',
      color: '#EAB308',
      description: 'No purchases in last 50+ days, near inactivity',
      criteria: {
        inactiveDays: { min: 50, max: 65 }
      }
    },
    {
      id: 'at_risk',
      name: 'At Risk',
      color: '#EF4444',
      description: 'No transactions for 65+ days, critical risk zone',
      criteria: {
        inactiveDays: { min: 65, max: 90 }
      }
    },
    {
      id: 'lost',
      name: 'Lost',
      color: '#6B7280',
      description: 'No purchases for 90+ days, considered inactive/lost',
      criteria: {
        inactiveDays: { min: 90 }
      }
    },
    {
      id: 'new',
      name: 'New',
      color: '#3B82F6',
      description: 'First-time buyers, single entry in system',
      criteria: {
        totalOrders: { min: 1, max: 1 },
        inactiveDays: { max: 30 }
      }
    },
    {
      id: 'potential_loyalist',
      name: 'Potential Loyalist',
      color: '#22C55E',
      description: 'High spenders but with irregular purchase intervals',
      criteria: {
        avgOrderValue: { min: 80 },
        frequency: { min: 2, max: 3 },
        inactiveDays: { min: 20, max: 40 }
      }
    }
  ];

  /**
   * Get customer insights overview
   */
  async getCustomerInsights(options: {
    organizationId: string;
    startDate?: Date;
    endDate?: Date;
    period?: 'daily' | 'weekly' | 'monthly';
  }): Promise<CustomerInsights> {
    try {
      const { organizationId, startDate, endDate, period = 'monthly' } = options;

      // Build date filter
      const dateFilter = this.buildDateFilter(startDate, endDate);

      // Get basic customer metrics
      const customerMetrics = await this.getCustomerMetrics(organizationId, dateFilter);
      
      // Get segment data
      const segmentData = await this.getSegmentData(organizationId, dateFilter);
      
      // Get trend data
      const trendData = await this.getTrendData(organizationId, dateFilter, period);

      return {
        totalCustomers: customerMetrics.totalCustomers,
        newCustomers: customerMetrics.newCustomers,
        repeatCustomers: customerMetrics.repeatCustomers,
        activeCustomers: customerMetrics.activeCustomers,
        retentionRate: customerMetrics.retentionRate,
        averageOrderValue: customerMetrics.averageOrderValue,
        customerEngagement: customerMetrics.engagement,
        segments: segmentData,
        trends: trendData
      };
    } catch (error) {
      console.error('Error getting customer insights:', error);
      throw new Error('Failed to get customer insights');
    }
  }

  /**
   * Get customers by segment
   */
  async getCustomersBySegment(options: {
    organizationId: string;
    segmentId?: string;
    limit?: number;
    offset?: number;
    startDate?: Date;
    endDate?: Date;
  }): Promise<{ customers: CustomerSegmentData[]; total: number }> {
    try {
      const { organizationId, segmentId, limit = 50, offset = 0, startDate, endDate } = options;

      // Build date filter
      const dateFilter = this.buildDateFilter(startDate, endDate);

      // Get all customers with their AOV and frequency metrics
      const query = `
        SELECT 
          c.id,
          c.first_name as "firstName",
          c.last_name as "lastName",
          c.email,
          c.phone,
          c.total_orders as "totalOrders",
          c.total_spent as "totalSpent",
          c.average_order_value as "avgOrderValue",
          c.last_order_date as "lastOrderDate",
          c.created_at as "createdAt",
          c.updated_at as "updatedAt",
          c.tier,
          c.status,
          c.metadata,
          -- AOV and frequency metrics
          COALESCE(cm.lifetime_aov, 0) as "lifetimeAov",
          COALESCE(cm.aov_90d, 0) as "aov90d",
          COALESCE(cm.aov_180d, 0) as "aov180d",
          COALESCE(cm.aov_365d, 0) as "aov365d",
          COALESCE(cm.last_gap_days, EXTRACT(DAYS FROM NOW() - c.last_order_date)) as "lastGapDays",
          cm.avg_gap_days as "avgGapDays",
          cm.median_gap_days as "medianGapDays",
          cm.gap_std_days as "gapStdDays",
          COALESCE(cm.frequency_type, 'new') as "frequencyType",
          COALESCE(cm.aov_trend, 'new') as "aovTrend",
          COALESCE(cm.total_orders, c.total_orders) as "totalOrders",
          COALESCE(cm.total_spent, c.total_spent) as "totalSpent",
          COALESCE(cm.first_order_at, c.last_order_date) as "firstOrderAt",
          COALESCE(cm.last_order_at, c.last_order_date) as "lastOrderAt",
          -- Calculate inactive days
          CASE 
            WHEN c.last_order_date IS NULL THEN EXTRACT(DAYS FROM NOW() - c.created_at)
            ELSE EXTRACT(DAYS FROM NOW() - c.last_order_date)
          END as "inactiveDays"
        FROM customers c
        LEFT JOIN customer_metrics cm ON c.id = cm.customer_id AND c.organization_id = cm.organization_id
        WHERE c.organization_id = $1
        ${dateFilter.where}
        ORDER BY COALESCE(cm.lifetime_aov, c.average_order_value) DESC
        LIMIT $${dateFilter.params.length + 2} OFFSET $${dateFilter.params.length + 3}
      `;

      const params = [organizationId, ...dateFilter.params, limit, offset];
      const result = await sequelize.query(query, {
        replacements: params,
        type: QueryTypes.SELECT
      });

      // Classify customers into segments
      const customers = result.map((customer: any) => {
        const segment = this.classifyCustomer(customer);
        return {
          id: customer.id,
          name: `${customer.firstName || ''} ${customer.lastName || ''}`.trim() || 'Unknown',
          email: customer.email,
          phone: customer.phone,
          totalOrders: customer.totalOrders || 0,
          totalSpent: customer.totalSpent || 0,
          avgOrderValue: customer.avgOrderValue || 0,
          lastOrderDate: customer.lastOrderDate,
          inactiveDays: customer.inactiveDays || 0,
          segment: segment.name,
          segmentColor: segment.color,
          createdAt: customer.createdAt
        };
      });

      // Filter by segment if specified
      const filteredCustomers = segmentId 
        ? customers.filter(c => c.segment.toLowerCase().replace(/\s+/g, '_') === segmentId)
        : customers;

      // Get total count
      const countQuery = `
        SELECT COUNT(*) as total
        FROM customers c
        WHERE c.organization_id = $1
        ${dateFilter.where}
      `;
      
      const countResult = await sequelize.query(countQuery, {
        replacements: [organizationId, ...dateFilter.params],
        type: QueryTypes.SELECT
      });

      return {
        customers: filteredCustomers,
        total: parseInt((countResult[0] as any)?.total || '0')
      };
    } catch (error) {
      console.error('Error getting customers by segment:', error);
      throw new Error('Failed to get customers by segment');
    }
  }

  /**
   * Classify a customer into a segment using AOV and frequency data
   */
  private classifyCustomer(customer: any): CustomerSegment {
    const { 
      totalOrders, 
      avgOrderValue, 
      inactiveDays,
      lifetimeAov,
      avgGapDays,
      frequencyType,
      lastGapDays
    } = customer;
    
    // Use AOV data if available, otherwise fallback to avgOrderValue
    const aov = lifetimeAov || avgOrderValue || 0;
    
    // Use frequency data if available
    const frequency = avgGapDays ? (30 / avgGapDays) : (totalOrders > 0 ? totalOrders / Math.max(1, inactiveDays / 30) : 0);
    
    // Use lastGapDays if available, otherwise fallback to inactiveDays
    const recency = lastGapDays !== null ? lastGapDays : inactiveDays;

    // Check each segment criteria
    for (const segment of this.segments) {
      if (this.matchesCriteria({ 
        totalOrders, 
        avgOrderValue: aov, 
        inactiveDays: recency,
        frequencyType,
        avgGapDays 
      }, segment.criteria, frequency)) {
        return segment;
      }
    }

    // Default to "Lost" if no criteria match
    return this.segments.find(s => s.id === 'lost') || this.segments[0];
  }

  /**
   * Check if customer matches segment criteria
   */
  private matchesCriteria(customer: any, criteria: any, frequency: number): boolean {
    const { totalOrders, avgOrderValue, inactiveDays } = customer;

    // Check average order value
    if (criteria.avgOrderValue) {
      if (criteria.avgOrderValue.min && avgOrderValue < criteria.avgOrderValue.min) return false;
      if (criteria.avgOrderValue.max && avgOrderValue > criteria.avgOrderValue.max) return false;
    }

    // Check frequency
    if (criteria.frequency) {
      if (criteria.frequency.min && frequency < criteria.frequency.min) return false;
      if (criteria.frequency.max && frequency > criteria.frequency.max) return false;
    }

    // Check total orders
    if (criteria.totalOrders) {
      if (criteria.totalOrders.min && totalOrders < criteria.totalOrders.min) return false;
      if (criteria.totalOrders.max && totalOrders > criteria.totalOrders.max) return false;
    }

    // Check inactive days
    if (criteria.inactiveDays) {
      if (criteria.inactiveDays.min && inactiveDays < criteria.inactiveDays.min) return false;
      if (criteria.inactiveDays.max && inactiveDays > criteria.inactiveDays.max) return false;
    }

    return true;
  }

  /**
   * Get customer metrics
   */
  private async getCustomerMetrics(organizationId: string, dateFilter: any): Promise<any> {
    const query = `
      SELECT 
        COUNT(*) as "totalCustomers",
        COUNT(CASE WHEN c.created_at >= $2 THEN 1 END) as "newCustomers",
        COUNT(CASE WHEN c.total_orders > 1 THEN 1 END) as "repeatCustomers",
        COUNT(CASE WHEN c.last_order_date >= NOW() - INTERVAL '30 days' THEN 1 END) as "activeCustomers",
        AVG(c.average_order_value) as "averageOrderValue",
        CASE 
          WHEN COUNT(*) > 0 THEN 
            (COUNT(CASE WHEN c.total_orders > 1 THEN 1 END)::FLOAT / COUNT(*)::FLOAT) * 100
          ELSE 0 
        END as "retentionRate"
      FROM customers c
      WHERE c.organization_id = $1
      ${dateFilter.where}
    `;

    const params = [organizationId, ...dateFilter.params];
    const result = await sequelize.query(query, {
      replacements: params,
      type: QueryTypes.SELECT
    });

    const metrics = result[0];
    
    // Calculate engagement metrics
    const engagementQuery = `
      SELECT 
        COUNT(*) as "totalInteractions",
        AVG(interaction_count) as "avgInteractionsPerCustomer"
      FROM (
        SELECT c.id, COUNT(*) as interaction_count
        FROM customers c
        LEFT JOIN whatsapp_messages wm ON c.id = wm.customer_id
        WHERE c.organization_id = $1
        ${dateFilter.where}
        GROUP BY c.id
      ) interactions
    `;

    const engagementResult = await sequelize.query(engagementQuery, {
      replacements: params,
      type: QueryTypes.SELECT
    });

    return {
      totalCustomers: parseInt((metrics as any)?.totalCustomers) || 0,
      newCustomers: parseInt((metrics as any)?.newCustomers) || 0,
      repeatCustomers: parseInt((metrics as any)?.repeatCustomers) || 0,
      activeCustomers: parseInt((metrics as any)?.activeCustomers) || 0,
      retentionRate: parseFloat((metrics as any)?.retentionRate) || 0,
      averageOrderValue: parseFloat((metrics as any)?.averageOrderValue) || 0,
      engagement: {
        totalInteractions: parseInt((engagementResult[0] as any)?.totalInteractions) || 0,
        avgInteractionsPerCustomer: parseFloat((engagementResult[0] as any)?.avgInteractionsPerCustomer) || 0,
        engagementRate: 0 // Will be calculated based on active customers
      }
    };
  }

  /**
   * Get segment data
   */
  private async getSegmentData(organizationId: string, dateFilter: any): Promise<any> {
    const customers = await this.getCustomersBySegment({
      organizationId,
      limit: 10000, // Get all customers for segmentation
      startDate: dateFilter.startDate,
      endDate: dateFilter.endDate
    });

    const segmentStats: any = {};
    const totalCustomers = customers.customers.length;

    // Initialize all segments
    this.segments.forEach(segment => {
      segmentStats[segment.id] = {
        count: 0,
        percentage: 0,
        totalValue: 0,
        avgValue: 0
      };
    });

    // Count customers in each segment
    customers.customers.forEach(customer => {
      const segmentId = customer.segment.toLowerCase().replace(/\s+/g, '_');
      if (segmentStats[segmentId]) {
        segmentStats[segmentId].count++;
        segmentStats[segmentId].totalValue += customer.totalSpent;
      }
    });

    // Calculate percentages and averages
    Object.keys(segmentStats).forEach(segmentId => {
      const stats = segmentStats[segmentId];
      stats.percentage = totalCustomers > 0 ? (stats.count / totalCustomers) * 100 : 0;
      stats.avgValue = stats.count > 0 ? stats.totalValue / stats.count : 0;
    });

    return segmentStats;
  }

  /**
   * Get trend data
   */
  private async getTrendData(organizationId: string, dateFilter: any, period: string): Promise<any> {
    const interval = period === 'daily' ? 'day' : period === 'weekly' ? 'week' : 'month';
    
    const query = `
      SELECT 
        DATE_TRUNC('${interval}', c.created_at) as period,
        COUNT(CASE WHEN c.created_at >= $2 THEN 1 END) as "newCustomers",
        COUNT(CASE WHEN c.last_order_date >= DATE_TRUNC('${interval}', c.created_at) THEN 1 END) as "activeCustomers",
        SUM(c.total_spent) as "totalValue"
      FROM customers c
      WHERE c.organization_id = $1
      ${dateFilter.where}
      GROUP BY DATE_TRUNC('${interval}', c.created_at)
      ORDER BY period DESC
      LIMIT 12
    `;

    const params = [organizationId, ...dateFilter.params];
    const result = await sequelize.query(query, {
      replacements: params,
      type: QueryTypes.SELECT
    });

    return {
      daily: period === 'daily' ? result : [],
      monthly: period === 'monthly' ? result : []
    };
  }

  /**
   * Build date filter for queries
   */
  private buildDateFilter(startDate?: Date, endDate?: Date): any {
    if (!startDate && !endDate) {
      return {
        where: '',
        params: [],
        startDate: null,
        endDate: null
      };
    }

    let where = '';
    const params: any[] = [];

    if (startDate) {
      where += ' AND c.created_at >= $' + (params.length + 1);
      params.push(startDate);
    }

    if (endDate) {
      where += ' AND c.created_at <= $' + (params.length + 1);
      params.push(endDate);
    }

    return {
      where,
      params,
      startDate,
      endDate
    };
  }

  /**
   * Get all segments configuration
   */
  getSegments(): CustomerSegment[] {
    return this.segments;
  }

  /**
   * Get segment by ID
   */
  getSegmentById(segmentId: string): CustomerSegment | undefined {
    return this.segments.find(segment => segment.id === segmentId);
  }

  /**
   * Compare different customer segments
   */
  async compareSegments(organizationId: string, segmentIds: string[], dateFilter: any): Promise<any> {
    try {
      const results = [];
      for (const segmentId of segmentIds) {
        const segment = this.getSegmentById(segmentId);
        if (segment) {
          const customers = await this.getCustomersBySegment({
            organizationId,
            segmentId,
            limit: 1000,
            offset: 0,
            startDate: dateFilter.startDate,
            endDate: dateFilter.endDate
          });
          results.push({
            segmentId,
            segmentName: segment.name,
            customerCount: customers.total,
            customers: customers.customers
          });
        }
      }
      return results;
    } catch (error) {
      console.error('Error comparing segments:', error);
      throw new Error('Failed to compare segments');
    }
  }

  /**
   * Compare different time periods
   */
  async comparePeriods(organizationId: string, periods: any): Promise<any> {
    try {
      const currentPeriod = await this.getCustomerInsights({
        organizationId,
        startDate: periods.current.startDate,
        endDate: periods.current.endDate,
        period: 'monthly'
      });

      const comparePeriod = await this.getCustomerInsights({
        organizationId,
        startDate: periods.compare.startDate,
        endDate: periods.compare.endDate,
        period: 'monthly'
      });

      return {
        current: currentPeriod,
        compare: comparePeriod,
        changes: {
          totalCustomers: currentPeriod.totalCustomers - comparePeriod.totalCustomers,
          newCustomers: currentPeriod.newCustomers - comparePeriod.newCustomers,
          averageOrderValue: currentPeriod.averageOrderValue - comparePeriod.averageOrderValue,
          retentionRate: currentPeriod.retentionRate - comparePeriod.retentionRate
        }
      };
    } catch (error) {
      console.error('Error comparing periods:', error);
      throw new Error('Failed to compare periods');
    }
  }

  /**
   * Export customer data
   */
  async exportCustomerData(options: {
    organizationId: string;
    segmentId?: string;
    format: 'csv' | 'pdf';
    startDate?: Date;
    endDate?: Date;
  }): Promise<Buffer> {
    try {
      const { organizationId, segmentId, format, startDate, endDate } = options;
      
      const customers = await this.getCustomersBySegment({
        organizationId,
        segmentId,
        limit: 10000,
        startDate,
        endDate
      });

      if (format === 'csv') {
        return this.generateCSV(customers.customers);
      } else {
        return this.generatePDF(customers.customers);
      }
    } catch (error) {
      console.error('Error exporting customer data:', error);
      throw new Error('Failed to export customer data');
    }
  }

  /**
   * Generate CSV export
   */
  private generateCSV(customers: CustomerSegmentData[]): Buffer {
    const headers = [
      'Name', 'Email', 'Phone', 'Total Orders', 'Total Spent', 
      'Avg Order Value', 'Last Order Date', 'Inactive Days', 'Segment'
    ];

    const rows = customers.map(customer => [
      customer.name,
      customer.email,
      customer.phone || '',
      customer.totalOrders,
      customer.totalSpent,
      customer.avgOrderValue,
      customer.lastOrderDate?.toISOString().split('T')[0] || '',
      customer.inactiveDays,
      customer.segment
    ]);

    const csvContent = [headers, ...rows]
      .map(row => row.map(field => `"${field}"`).join(','))
      .join('\n');

    return Buffer.from(csvContent, 'utf-8');
  }

  /**
   * Generate PDF export
   */
  private generatePDF(customers: CustomerSegmentData[]): Buffer {
    // This would integrate with a PDF generation library like puppeteer or jsPDF
    // For now, return a placeholder
    return Buffer.from('PDF export not implemented yet', 'utf-8');
  }
}

export default new CustomerInsightsService();
