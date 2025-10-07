/**
 * Automatic Customer Segmentation Service
 * Automatically updates customer segments when customers are created or orders are placed
 */

import { Customer } from '../models/Customer';
import { CustomerMetrics } from '../models/CustomerMetrics';
import { CustomerSegment } from '../models/CustomerSegment';
import { Order } from '../models/Order';
import { sequelize } from '../config/database';
import { Op } from 'sequelize';

export interface SegmentUpdateResult {
  customerId: string;
  oldSegment?: string;
  newSegment: string;
  updated: boolean;
  reason: string;
}

class AutoSegmentationService {
  // Define the 10 customer segments with criteria
  private readonly segments = [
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
      description: 'No activity for 90+ days',
      criteria: {
        inactiveDays: { min: 90 }
      }
    },
    {
      id: 'new',
      name: 'New',
      color: '#3B82F6',
      description: 'Recently acquired customers',
      criteria: {
        totalOrders: { max: 1 },
        customerAge: { max: 30 } // days since first order
      }
    },
    {
      id: 'potential_loyalist',
      name: 'Potential Loyalist',
      color: '#8B5CF6',
      description: 'New customers with high potential',
      criteria: {
        totalOrders: { min: 2, max: 3 },
        avgOrderValue: { min: 50 },
        customerAge: { max: 60 }
      }
    }
  ];

  /**
   * Automatically update customer segment when customer is created
   */
  async updateCustomerSegmentOnCreate(customerId: string, organizationId: string): Promise<SegmentUpdateResult> {
    try {
      const customer = await Customer.findByPk(customerId);
      if (!customer) {
        throw new Error('Customer not found');
      }

      // For new customers, default to 'New' segment
      const newSegment = 'new';
      const oldSegment = customer.segment;

      // Update customer segment
      await customer.update({ segment: newSegment });

      return {
        customerId,
        oldSegment,
        newSegment,
        updated: true,
        reason: 'New customer - assigned to New segment'
      };
    } catch (error) {
      console.error('Error updating customer segment on create:', error);
      throw new Error('Failed to update customer segment');
    }
  }

  /**
   * Automatically update customer segment when order is placed
   */
  async updateCustomerSegmentOnOrder(customerId: string, organizationId: string): Promise<SegmentUpdateResult> {
    try {
      const customer = await Customer.findByPk(customerId);
      if (!customer) {
        throw new Error('Customer not found');
      }

      // Get customer metrics
      const metrics = await CustomerMetrics.findOne({
        where: { customerId, organizationId }
      });

      if (!metrics) {
        // If no metrics, create basic ones
        const orders = await Order.findAll({
          where: { customerId, organizationId },
          order: [['orderDate', 'ASC']]
        });

        if (orders.length === 0) {
          throw new Error('No orders found for customer');
        }

        const totalSpent = orders.reduce((sum, order) => sum + order.amount, 0);
        const avgOrderValue = totalSpent / orders.length;
        const firstOrderDate = orders[0].orderDate;
        const lastOrderDate = orders[orders.length - 1].orderDate;
        const inactiveDays = Math.floor((Date.now() - lastOrderDate.getTime()) / (1000 * 60 * 60 * 24));

        // Calculate frequency (orders per month)
        const customerAge = Math.floor((Date.now() - firstOrderDate.getTime()) / (1000 * 60 * 60 * 24));
        const frequency = customerAge > 0 ? (orders.length / customerAge) * 30 : 0;

        const newSegment = this.classifyCustomer({
          totalOrders: orders.length,
          avgOrderValue,
          inactiveDays,
          customerAge,
          frequency
        });

        const oldSegment = customer.segment;

        // Update customer segment
        await customer.update({ segment: newSegment });

        return {
          customerId,
          oldSegment,
          newSegment,
          updated: true,
          reason: `Order placed - recalculated segment based on ${orders.length} orders`
        };
      }

      // Use existing metrics
      const totalOrders = metrics.totalOrders || 0;
      const avgOrderValue = metrics.lifetimeAov || 0;
      const inactiveDays = metrics.lastGapDays || 0;
      const customerAge = metrics.firstOrderAt ? Math.floor((Date.now() - metrics.firstOrderAt.getTime()) / (1000 * 60 * 60 * 24)) : 0;
      const frequency = metrics.avgGapDays ? (30 / metrics.avgGapDays) : 0;

      const newSegment = this.classifyCustomer({
        totalOrders,
        avgOrderValue,
        inactiveDays,
        customerAge,
        frequency
      });

      const oldSegment = customer.segment;

      // Only update if segment changed
      if (oldSegment !== newSegment) {
        await customer.update({ segment: newSegment });

        return {
          customerId,
          oldSegment,
          newSegment,
          updated: true,
          reason: `Order placed - segment changed from ${oldSegment} to ${newSegment}`
        };
      }

      return {
        customerId,
        oldSegment,
        newSegment,
        updated: false,
        reason: 'Order placed - segment unchanged'
      };
    } catch (error) {
      console.error('Error updating customer segment on order:', error);
      throw new Error('Failed to update customer segment');
    }
  }

  /**
   * Classify customer into appropriate segment
   */
  private classifyCustomer(customer: {
    totalOrders: number;
    avgOrderValue: number;
    inactiveDays: number;
    customerAge: number;
    frequency: number;
  }): string {
    const { totalOrders, avgOrderValue, inactiveDays, customerAge, frequency } = customer;

    // Check each segment criteria
    for (const segment of this.segments) {
      if (this.matchesCriteria(customer, segment.criteria)) {
        return segment.id;
      }
    }

    // Default to 'Lost' if no criteria match
    return 'lost';
  }

  /**
   * Check if customer matches segment criteria
   */
  private matchesCriteria(customer: any, criteria: any): boolean {
    const { totalOrders, avgOrderValue, inactiveDays, customerAge, frequency } = customer;

    // Check avgOrderValue criteria
    if (criteria.avgOrderValue) {
      if (criteria.avgOrderValue.min && avgOrderValue < criteria.avgOrderValue.min) return false;
      if (criteria.avgOrderValue.max && avgOrderValue > criteria.avgOrderValue.max) return false;
    }

    // Check frequency criteria
    if (criteria.frequency) {
      if (criteria.frequency.min && frequency < criteria.frequency.min) return false;
      if (criteria.frequency.max && frequency > criteria.frequency.max) return false;
    }

    // Check totalOrders criteria
    if (criteria.totalOrders) {
      if (criteria.totalOrders.min && totalOrders < criteria.totalOrders.min) return false;
      if (criteria.totalOrders.max && totalOrders > criteria.totalOrders.max) return false;
    }

    // Check inactiveDays criteria
    if (criteria.inactiveDays) {
      if (criteria.inactiveDays.min && inactiveDays < criteria.inactiveDays.min) return false;
      if (criteria.inactiveDays.max && inactiveDays > criteria.inactiveDays.max) return false;
    }

    // Check customerAge criteria
    if (criteria.customerAge) {
      if (criteria.customerAge.min && customerAge < criteria.customerAge.min) return false;
      if (criteria.customerAge.max && customerAge > criteria.customerAge.max) return false;
    }

    return true;
  }

  /**
   * Bulk update segments for all customers in an organization
   */
  async bulkUpdateSegments(organizationId: string): Promise<{
    totalCustomers: number;
    updatedCustomers: number;
    results: SegmentUpdateResult[];
  }> {
    try {
      const customers = await Customer.findAll({
        where: { organizationId },
        include: [{
          model: CustomerMetrics,
          as: 'metrics',
          required: false
        }]
      });

      const results: SegmentUpdateResult[] = [];
      let updatedCustomers = 0;

      for (const customer of customers) {
        const metrics = customer.metrics;
        
        if (!metrics) {
          // Skip customers without metrics
          continue;
        }

        const totalOrders = metrics.totalOrders || 0;
        const avgOrderValue = metrics.lifetimeAov || 0;
        const inactiveDays = metrics.lastGapDays || 0;
        const customerAge = metrics.firstOrderAt ? Math.floor((Date.now() - metrics.firstOrderAt.getTime()) / (1000 * 60 * 60 * 24)) : 0;
        const frequency = metrics.avgGapDays ? (30 / metrics.avgGapDays) : 0;

        const newSegment = this.classifyCustomer({
          totalOrders,
          avgOrderValue,
          inactiveDays,
          customerAge,
          frequency
        });

        const oldSegment = customer.segment;

        if (oldSegment !== newSegment) {
          await customer.update({ segment: newSegment });
          updatedCustomers++;
        }

        results.push({
          customerId: customer.id,
          oldSegment,
          newSegment,
          updated: oldSegment !== newSegment,
          reason: oldSegment !== newSegment ? `Bulk update - segment changed from ${oldSegment} to ${newSegment}` : 'Bulk update - segment unchanged'
        });
      }

      return {
        totalCustomers: customers.length,
        updatedCustomers,
        results
      };
    } catch (error) {
      console.error('Error in bulk update segments:', error);
      throw new Error('Failed to bulk update segments');
    }
  }

  /**
   * Get segment statistics for an organization
   */
  async getSegmentStatistics(organizationId: string): Promise<Record<string, number>> {
    try {
      const segments = await Customer.findAll({
        where: { organizationId },
        attributes: ['segment'],
        group: ['segment'],
        raw: true
      });

      const stats: Record<string, number> = {};
      
      // Initialize all segments with 0
      this.segments.forEach(segment => {
        stats[segment.id] = 0;
      });

      // Count customers in each segment
      segments.forEach((segment: any) => {
        if (segment.segment) {
          stats[segment.segment] = (stats[segment.segment] || 0) + 1;
        }
      });

      return stats;
    } catch (error) {
      console.error('Error getting segment statistics:', error);
      throw new Error('Failed to get segment statistics');
    }
  }
}

export default new AutoSegmentationService();
