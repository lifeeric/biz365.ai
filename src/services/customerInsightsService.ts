/**
 * Customer Insights Service (Updated for PostgreSQL)
 * Handles customer segmentation, analytics, and insights
 * Works with app.customers and app.pos_transactions tables
 */

import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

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
  };
}

class CustomerInsightsService {
  // Define the 10 customer segments with exact color coding
  private readonly segments: CustomerSegment[] = [
    {
      id: 'vip',
      name: 'VIP',
      color: '#8B5CF6', // Purple
      description: 'High average spend + frequent purchases',
      criteria: {
        avgOrderValue: { min: 100 },
        totalOrders: { min: 5 },
        inactiveDays: { max: 30 }
      }
    },
    {
      id: 'loyal',
      name: 'Loyal',
      color: '#10B981', // Emerald Green
      description: 'Consistently active with varying spend',
      criteria: {
        totalOrders: { min: 3 },
        inactiveDays: { max: 30 }
      }
    },
    {
      id: 'cant_lose',
      name: "Can't Lose",
      color: '#F59E0B', // Amber
      description: 'High value + frequent, trusted repeat buyers',
      criteria: {
        avgOrderValue: { min: 75 },
        totalOrders: { min: 4 },
        inactiveDays: { min: 30, max: 50 }
      }
    },
    {
      id: 'promising',
      name: 'Promising',
      color: '#06B6D4', // Cyan
      description: 'Irregular but definite buyers, potential to upgrade',
      criteria: {
        totalOrders: { min: 2, max: 4 },
        inactiveDays: { max: 50 }
      }
    },
    {
      id: 'need_attention',
      name: 'Need Attention',
      color: '#F97316', // Orange
      description: 'Good past spend, inactive for 30+ days',
      criteria: {
        totalOrders: { min: 2 },
        inactiveDays: { min: 30, max: 50 }
      }
    },
    {
      id: 'about_to_sleep',
      name: 'About to Sleep',
      color: '#EAB308', // Yellow
      description: 'No purchases in last 50+ days, near inactivity',
      criteria: {
        totalOrders: { min: 1 },
        inactiveDays: { min: 50, max: 65 }
      }
    },
    {
      id: 'at_risk',
      name: 'At Risk',
      color: '#EF4444', // Red
      description: 'No transactions for 65+ days, critical risk zone',
      criteria: {
        totalOrders: { min: 1 },
        inactiveDays: { min: 65, max: 90 }
      }
    },
    {
      id: 'lost',
      name: 'Lost',
      color: '#6B7280', // Gray
      description: 'No purchases for 90+ days, considered inactive/lost',
      criteria: {
        inactiveDays: { min: 90 }
      }
    },
    {
      id: 'new',
      name: 'New',
      color: '#3B82F6', // Blue
      description: 'First-time buyers, single entry in system',
      criteria: {
        totalOrders: { max: 1 },
        inactiveDays: { max: 30 }
      }
    },
    {
      id: 'potential_loyalist',
      name: 'Potential Loyalist',
      color: '#22C55E', // Bright Green
      description: 'High spenders but with irregular purchase intervals',
      criteria: {
        avgOrderValue: { min: 80 },
        totalOrders: { min: 2, max: 4 }
      }
    }
  ];

  /**
   * Get all segment definitions
   */
  getSegments(): CustomerSegment[] {
    return this.segments;
  }

  /**
   * Classify a customer into a segment based on their metrics
   */
  classifyCustomer(customer: any): CustomerSegment {
    const aov = customer.aov || customer.avgOrderValue || 0;
    const totalOrders = customer.order_count || customer.totalOrders || 0;
    const inactiveDays = customer.inactiveDays || 0;

    // Check segments in priority order
    // VIP - highest priority
    if (aov >= 100 && totalOrders >= 5 && inactiveDays <= 30) {
      return this.segments.find(s => s.id === 'vip')!;
    }

    // Can't Lose - high value but becoming inactive
    if (aov >= 75 && totalOrders >= 4 && inactiveDays >= 30 && inactiveDays <= 50) {
      return this.segments.find(s => s.id === 'cant_lose')!;
    }

    // Loyal - consistently active
    if (totalOrders >= 3 && inactiveDays <= 30) {
      return this.segments.find(s => s.id === 'loyal')!;
    }

    // Potential Loyalist - high spend but irregular
    if (aov >= 80 && totalOrders >= 2 && totalOrders <= 4) {
      return this.segments.find(s => s.id === 'potential_loyalist')!;
    }

    // Promising - irregular but buying
    if (totalOrders >= 2 && totalOrders <= 4 && inactiveDays <= 50) {
      return this.segments.find(s => s.id === 'promising')!;
    }

    // Need Attention - was good, now inactive
    if (totalOrders >= 2 && inactiveDays >= 30 && inactiveDays < 50) {
      return this.segments.find(s => s.id === 'need_attention')!;
    }

    // About to Sleep
    if (totalOrders >= 1 && inactiveDays >= 50 && inactiveDays < 65) {
      return this.segments.find(s => s.id === 'about_to_sleep')!;
    }

    // At Risk
    if (totalOrders >= 1 && inactiveDays >= 65 && inactiveDays < 90) {
      return this.segments.find(s => s.id === 'at_risk')!;
    }

    // Lost
    if (inactiveDays >= 90) {
      return this.segments.find(s => s.id === 'lost')!;
    }

    // New - default for first-time buyers
    return this.segments.find(s => s.id === 'new')!;
  }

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
      const { organizationId, startDate, endDate, period = 'daily' } = options;

      // Build date filter
      let dateWhere = '';
      const params: any[] = [organizationId];
      let paramIndex = 2;

      if (startDate) {
        dateWhere += ` AND c.created_at >= $${paramIndex}`;
        params.push(startDate);
        paramIndex++;
      }

      if (endDate) {
        dateWhere += ` AND c.created_at <= $${paramIndex}`;
        params.push(endDate);
        paramIndex++;
      }

      // Get total customers
      const totalQuery = `
        SELECT COUNT(*) as total
        FROM app.customers c
        WHERE c.organization_id = $1
        ${dateWhere}
      `;
      const totalResult = await pool.query(totalQuery, params);
      const totalCustomers = parseInt(totalResult.rows[0].total);

      // Get new customers (created in date range)
      const newCustomersQuery = `
        SELECT COUNT(*) as total
        FROM app.customers c
        WHERE c.organization_id = $1
        ${dateWhere}
      `;
      const newCustomersResult = await pool.query(newCustomersQuery, params);
      const newCustomers = parseInt(newCustomersResult.rows[0].total);

      // Get repeat customers (order_count > 1)
      const repeatCustomersQuery = `
        SELECT COUNT(*) as total
        FROM app.customers c
        WHERE c.organization_id = $1
        AND c.order_count > 1
        ${dateWhere}
      `;
      const repeatCustomersResult = await pool.query(repeatCustomersQuery, params);
      const repeatCustomers = parseInt(repeatCustomersResult.rows[0].total);

      // Get active customers (ordered in last 30 days)
      const activeCustomersQuery = `
        SELECT COUNT(*) as total
        FROM app.customers c
        WHERE c.organization_id = $1
        AND c.last_order_at >= NOW() - INTERVAL '30 days'
        ${dateWhere}
      `;
      const activeCustomersResult = await pool.query(activeCustomersQuery, params);
      const activeCustomers = parseInt(activeCustomersResult.rows[0].total);

      // Calculate retention rate
      const retentionRate = totalCustomers > 0 ? (repeatCustomers / totalCustomers) * 100 : 0;

      // Get average order value
      const aovQuery = `
        SELECT AVG(c.aov) as avg_aov
        FROM app.customers c
        WHERE c.organization_id = $1
        AND c.aov > 0
        ${dateWhere}
      `;
      const aovResult = await pool.query(aovQuery, params);
      const averageOrderValue = parseFloat(aovResult.rows[0].avg_aov) || 0;

      // Get customer engagement (total interactions)
      const engagementQuery = `
        SELECT 
          COUNT(DISTINCT c.id) as unique_customers,
          SUM(c.order_count) as total_orders
        FROM app.customers c
        WHERE c.organization_id = $1
        ${dateWhere}
      `;
      const engagementResult = await pool.query(engagementQuery, params);
      const totalInteractions = parseInt(engagementResult.rows[0].total_orders) || 0;
      const uniqueCustomers = parseInt(engagementResult.rows[0].unique_customers) || 1;

      // Get segment data
      const segmentData = await this.getSegmentData(organizationId, startDate, endDate);

      // Get trend data
      const trendData = await this.getTrendData(organizationId, startDate, endDate, period);

      return {
        totalCustomers,
        newCustomers,
        repeatCustomers,
        activeCustomers,
        retentionRate,
        averageOrderValue,
        customerEngagement: {
          totalInteractions,
          avgInteractionsPerCustomer: totalInteractions / uniqueCustomers,
          engagementRate: totalCustomers > 0 ? (activeCustomers / totalCustomers) * 100 : 0
        },
        segments: segmentData,
        trends: trendData
      };
    } catch (error) {
      console.error('Error getting customer insights:', error);
      throw new Error('Failed to get customer insights');
    }
  }

  /**
   * Get segment data (count and value per segment)
   */
  private async getSegmentData(
    organizationId: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<{ [key: string]: { count: number; percentage: number; totalValue: number; avgValue: number } }> {
    try {
      // Get all customers with metrics
      let dateWhere = '';
      const params: any[] = [organizationId];
      let paramIndex = 2;

      if (startDate) {
        dateWhere += ` AND c.created_at >= $${paramIndex}`;
        params.push(startDate);
        paramIndex++;
      }

      if (endDate) {
        dateWhere += ` AND c.created_at <= $${paramIndex}`;
        params.push(endDate);
        paramIndex++;
      }

      const query = `
        SELECT 
          c.id,
          c.order_count,
          c.lifetime_value,
          c.aov,
          c.last_order_at,
          c.created_at,
          CASE 
            WHEN c.last_order_at IS NULL THEN EXTRACT(DAY FROM NOW() - c.created_at)
            ELSE EXTRACT(DAY FROM NOW() - c.last_order_at)
          END as inactive_days
        FROM app.customers c
        WHERE c.organization_id = $1
        ${dateWhere}
      `;

      const result = await pool.query(query, params);
      const customers = result.rows;

      // Classify each customer and aggregate by segment
      const segmentStats: { [key: string]: { count: number; totalValue: number } } = {};

      this.segments.forEach(segment => {
        segmentStats[segment.id] = { count: 0, totalValue: 0 };
      });

      customers.forEach((customer: any) => {
        const segment = this.classifyCustomer({
          aov: customer.aov || 0,
          order_count: customer.order_count || 0,
          inactiveDays: customer.inactive_days || 0
        });

        segmentStats[segment.id].count++;
        segmentStats[segment.id].totalValue += customer.lifetime_value || 0;
      });

      // Calculate percentages and averages
      const totalCustomers = customers.length;
      const result_formatted: any = {};

      Object.keys(segmentStats).forEach(segmentId => {
        const stats = segmentStats[segmentId];
        result_formatted[segmentId] = {
          count: stats.count,
          percentage: totalCustomers > 0 ? (stats.count / totalCustomers) * 100 : 0,
          totalValue: stats.totalValue,
          avgValue: stats.count > 0 ? stats.totalValue / stats.count : 0
        };
      });

      return result_formatted;
    } catch (error) {
      console.error('Error getting segment data:', error);
      throw error;
    }
  }

  /**
   * Get trend data
   */
  private async getTrendData(
    organizationId: string,
    startDate?: Date,
    endDate?: Date,
    period: 'daily' | 'weekly' | 'monthly' = 'daily'
  ): Promise<{ daily: any[] }> {
    try {
      let dateWhere = '';
      const params: any[] = [organizationId];
      let paramIndex = 2;

      if (startDate) {
        dateWhere += ` AND c.created_at >= $${paramIndex}`;
        params.push(startDate);
        paramIndex++;
      }

      if (endDate) {
        dateWhere += ` AND c.created_at <= $${paramIndex}`;
        params.push(endDate);
        paramIndex++;
      }

      const query = `
        SELECT 
          DATE(c.created_at) as date,
          COUNT(*) as new_customers,
          COUNT(CASE WHEN c.last_order_at >= NOW() - INTERVAL '30 days' THEN 1 END) as active_customers,
          SUM(c.lifetime_value) as total_value
        FROM app.customers c
        WHERE c.organization_id = $1
        ${dateWhere}
        GROUP BY DATE(c.created_at)
        ORDER BY DATE(c.created_at) DESC
        LIMIT 30
      `;

      const result = await pool.query(query, params);

      return {
        daily: result.rows.map(row => ({
          date: row.date,
          newCustomers: parseInt(row.new_customers),
          activeCustomers: parseInt(row.active_customers),
          totalValue: parseFloat(row.total_value) || 0
        }))
      };
    } catch (error) {
      console.error('Error getting trend data:', error);
      return { daily: [] };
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
  }): Promise<{ customers: any[]; total: number }> {
    try {
      const { organizationId, segmentId, limit = 50, offset = 0, startDate, endDate } = options;

      // Build date filter
      let dateWhere = '';
      const params: any[] = [organizationId];
      let paramIndex = 2;

      if (startDate) {
        dateWhere += ` AND c.created_at >= $${paramIndex}`;
        params.push(startDate);
        paramIndex++;
      }

      if (endDate) {
        dateWhere += ` AND c.created_at <= $${paramIndex}`;
        params.push(endDate);
        paramIndex++;
      }

      // Get all customers with metrics
      const query = `
        SELECT 
          c.id,
          c.firstname,
          c.lastname,
          c.email,
          c.mobile_number,
          c.order_count,
          c.lifetime_value,
          c.aov,
          c.last_order_at,
          c.created_at,
          CASE 
            WHEN c.last_order_at IS NULL THEN EXTRACT(DAY FROM NOW() - c.created_at)
            ELSE EXTRACT(DAY FROM NOW() - c.last_order_at)
          END as inactive_days
        FROM app.customers c
        WHERE c.organization_id = $1
        ${dateWhere}
        ORDER BY c.created_at DESC
      `;

      const result = await pool.query(query, params);
      const allCustomers = result.rows;

      // Classify and filter by segment
      let filteredCustomers = allCustomers.map((customer: any) => {
        const segment = this.classifyCustomer(customer);
        return {
          ...customer,
          name: `${customer.firstname || ''} ${customer.lastname || ''}`.trim() || 'Unknown',
          totalOrders: customer.order_count || 0,
          totalSpent: customer.lifetime_value || 0,
          avgOrderValue: customer.aov || 0,
          lastOrderDate: customer.last_order_at,
          inactiveDays: customer.inactive_days || 0,
          segment: segment.id,
          segmentName: segment.name,
          segmentColor: segment.color
        };
      });

      // Filter by specific segment if requested
      if (segmentId) {
        filteredCustomers = filteredCustomers.filter(c => c.segment === segmentId);
      }

      const total = filteredCustomers.length;
      const paginatedCustomers = filteredCustomers.slice(offset, offset + limit);

      return {
        customers: paginatedCustomers,
        total
      };
    } catch (error) {
      console.error('Error getting customers by segment:', error);
      throw error;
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
  }): Promise<string> {
    try {
      const { organizationId, segmentId, format, startDate, endDate } = options;

      // Get customers
      const result = await this.getCustomersBySegment({
        organizationId,
        segmentId,
        limit: 10000,
        offset: 0,
        startDate,
        endDate
      });

      if (format === 'csv') {
        // Generate CSV
        const headers = ['Name', 'Email', 'Phone', 'Orders', 'Total Spent', 'Avg Order', 'Last Order', 'Inactive Days', 'Segment'];
        const rows = result.customers.map(c => [
          c.name,
          c.email || '',
          c.mobile_number || '',
          c.totalOrders,
          c.totalSpent.toFixed(2),
          c.avgOrderValue.toFixed(2),
          c.lastOrderDate ? new Date(c.lastOrderDate).toLocaleDateString() : 'Never',
          c.inactiveDays,
          c.segmentName
        ]);

        const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
        return csv;
      } else {
        // For PDF, return a simple text representation
        // In production, you'd use a PDF library like pdfkit
        return 'PDF export not yet implemented';
      }
    } catch (error) {
      console.error('Error exporting customer data:', error);
      throw error;
    }
  }

  /**
   * Compare segments
   */
  async compareSegments(
    organizationId: string,
    segmentIds: string[],
    dateFilter: { startDate?: Date; endDate?: Date }
  ): Promise<any> {
    const comparison: any = {};

    for (const segmentId of segmentIds) {
      const result = await this.getCustomersBySegment({
        organizationId,
        segmentId,
        limit: 10000,
        ...dateFilter
      });

      comparison[segmentId] = {
        count: result.total,
        totalValue: result.customers.reduce((sum, c) => sum + c.totalSpent, 0),
        avgValue: result.total > 0 
          ? result.customers.reduce((sum, c) => sum + c.totalSpent, 0) / result.total 
          : 0
      };
    }

    return comparison;
  }

  /**
   * Compare periods
   */
  async comparePeriods(
    organizationId: string,
    periods: {
      current: { startDate?: Date; endDate?: Date };
      compare: { startDate?: Date; endDate?: Date };
    }
  ): Promise<any> {
    const currentInsights = await this.getCustomerInsights({
      organizationId,
      ...periods.current
    });

    const compareInsights = await this.getCustomerInsights({
      organizationId,
      ...periods.compare
    });

    return {
      current: currentInsights,
      compare: compareInsights,
      changes: {
        totalCustomers: currentInsights.totalCustomers - compareInsights.totalCustomers,
        newCustomers: currentInsights.newCustomers - compareInsights.newCustomers,
        activeCustomers: currentInsights.activeCustomers - compareInsights.activeCustomers,
        averageOrderValue: currentInsights.averageOrderValue - compareInsights.averageOrderValue,
        retentionRate: currentInsights.retentionRate - compareInsights.retentionRate
      }
    };
  }
}

export default new CustomerInsightsService();

