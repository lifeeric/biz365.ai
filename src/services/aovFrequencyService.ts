/**
 * AOV & Frequency Calculation Service
 * Handles live AOV calculations and purchase frequency analysis
 */

import { Op, QueryTypes } from 'sequelize';
import { sequelize } from '../config/database';
import { CustomerMetrics } from '../models/CustomerMetrics';
import { Order } from '../models/Order';
// import autoSegmentationService from './autoSegmentationService';

export interface AOVCalculationResult {
  lifetimeAov: number;
  aov90d: number;
  aov180d: number;
  aov365d: number;
  totalOrders: number;
  totalSpent: number;
  firstOrderAt: Date | null;
  lastOrderAt: Date | null;
}

export interface FrequencyCalculationResult {
  lastGapDays: number | null;
  avgGapDays: number | null;
  medianGapDays: number | null;
  gapStdDays: number | null;
  frequencyType: 'short' | 'regular' | 'wide' | 'irregular' | 'new';
}

export interface OrderGap {
  orderDate: Date;
  gapDays: number | null; // null for first order
}

class AOVFrequencyService {
  /**
   * Calculate AOV for different time windows
   */
  async calculateAOV(customerId: string, organizationId: string): Promise<AOVCalculationResult> {
    try {
      const now = new Date();
      const date90d = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      const date180d = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
      const date365d = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);

      // Get all completed orders for the customer
      const orders = await Order.findAll({
        where: {
          customerId,
          organizationId,
          status: 'completed'
        },
        order: [['orderDate', 'ASC']]
      });

      if (orders.length === 0) {
        return {
          lifetimeAov: 0,
          aov90d: 0,
          aov180d: 0,
          aov365d: 0,
          totalOrders: 0,
          totalSpent: 0,
          firstOrderAt: null,
          lastOrderAt: null
        };
      }

      const totalSpent = orders.reduce((sum, order) => sum + parseFloat(order.amount.toString()), 0);
      const lifetimeAov = totalSpent / orders.length;

      // Calculate windowed AOVs
      const orders90d = orders.filter(order => order.orderDate >= date90d);
      const orders180d = orders.filter(order => order.orderDate >= date180d);
      const orders365d = orders.filter(order => order.orderDate >= date365d);

      const aov90d = orders90d.length > 0 
        ? orders90d.reduce((sum, order) => sum + parseFloat(order.amount.toString()), 0) / orders90d.length 
        : 0;

      const aov180d = orders180d.length > 0 
        ? orders180d.reduce((sum, order) => sum + parseFloat(order.amount.toString()), 0) / orders180d.length 
        : 0;

      const aov365d = orders365d.length > 0 
        ? orders365d.reduce((sum, order) => sum + parseFloat(order.amount.toString()), 0) / orders365d.length 
        : 0;

      return {
        lifetimeAov,
        aov90d,
        aov180d,
        aov365d,
        totalOrders: orders.length,
        totalSpent,
        firstOrderAt: orders[0].orderDate,
        lastOrderAt: orders[orders.length - 1].orderDate
      };
    } catch (error) {
      console.error('Error calculating AOV:', error);
      throw new Error('Failed to calculate AOV');
    }
  }

  /**
   * Calculate purchase frequency metrics
   */
  async calculateFrequency(customerId: string, organizationId: string): Promise<FrequencyCalculationResult> {
    try {
      // Get all completed orders ordered by date
      const orders = await Order.findAll({
        where: {
          customerId,
          organizationId,
          status: 'completed'
        },
        order: [['orderDate', 'ASC']]
      });

      if (orders.length === 0) {
        return {
          lastGapDays: null,
          avgGapDays: null,
          medianGapDays: null,
          gapStdDays: null,
          frequencyType: 'new'
        };
      }

      if (orders.length === 1) {
        const lastGapDays = Math.floor((Date.now() - orders[0].orderDate.getTime()) / (24 * 60 * 60 * 1000));
        return {
          lastGapDays,
          avgGapDays: null,
          medianGapDays: null,
          gapStdDays: null,
          frequencyType: 'new'
        };
      }

      // Calculate gaps between consecutive orders
      const gaps: number[] = [];
      for (let i = 1; i < orders.length; i++) {
        const gapMs = orders[i].orderDate.getTime() - orders[i - 1].orderDate.getTime();
        const gapDays = Math.floor(gapMs / (24 * 60 * 60 * 1000));
        gaps.push(gapDays);
      }

      // Calculate last gap (days since last order)
      const lastOrderDate = orders[orders.length - 1].orderDate;
      const lastGapDays = Math.floor((Date.now() - lastOrderDate.getTime()) / (24 * 60 * 60 * 1000));

      // Calculate statistics
      const avgGapDays = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
      
      // Calculate median
      const sortedGaps = [...gaps].sort((a, b) => a - b);
      const medianGapDays = sortedGaps.length % 2 === 0
        ? (sortedGaps[sortedGaps.length / 2 - 1] + sortedGaps[sortedGaps.length / 2]) / 2
        : sortedGaps[Math.floor(sortedGaps.length / 2)];

      // Calculate standard deviation
      const variance = gaps.reduce((sum, gap) => sum + Math.pow(gap - avgGapDays, 2), 0) / gaps.length;
      const gapStdDays = Math.sqrt(variance);

      // Classify frequency type
      const frequencyType = this.classifyFrequencyType(avgGapDays, gapStdDays, lastGapDays);

      return {
        lastGapDays,
        avgGapDays,
        medianGapDays,
        gapStdDays,
        frequencyType
      };
    } catch (error) {
      console.error('Error calculating frequency:', error);
      throw new Error('Failed to calculate frequency');
    }
  }

  /**
   * Classify frequency type based on average gap and standard deviation
   */
  private classifyFrequencyType(avgGapDays: number, gapStdDays: number, lastGapDays: number): 'short' | 'regular' | 'wide' | 'irregular' | 'new' {
    // If no orders or only one order
    if (avgGapDays === 0 || isNaN(avgGapDays)) {
      return 'new';
    }

    // If customer hasn't ordered in a long time
    if (lastGapDays > 90) {
      return 'wide';
    }

    // Calculate coefficient of variation (CV) to measure consistency
    const cv = gapStdDays / avgGapDays;

    // Classify based on average gap and consistency
    if (avgGapDays <= 7) {
      return cv > 0.5 ? 'irregular' : 'short';
    } else if (avgGapDays <= 30) {
      return cv > 0.7 ? 'irregular' : 'regular';
    } else {
      return cv > 0.8 ? 'irregular' : 'wide';
    }
  }

  /**
   * Calculate AOV trend (increasing, decreasing, stable)
   */
  async calculateAOVTrend(customerId: string, organizationId: string): Promise<'increasing' | 'decreasing' | 'stable' | 'new'> {
    try {
      const orders = await Order.findAll({
        where: {
          customerId,
          organizationId,
          status: 'completed'
        },
        order: [['orderDate', 'ASC']]
      });

      if (orders.length < 3) {
        return 'new';
      }

      // Calculate AOV for first half and second half of orders
      const midPoint = Math.floor(orders.length / 2);
      const firstHalf = orders.slice(0, midPoint);
      const secondHalf = orders.slice(midPoint);

      const firstHalfAOV = firstHalf.reduce((sum, order) => sum + parseFloat(order.amount.toString()), 0) / firstHalf.length;
      const secondHalfAOV = secondHalf.reduce((sum, order) => sum + parseFloat(order.amount.toString()), 0) / secondHalf.length;

      const changePercent = ((secondHalfAOV - firstHalfAOV) / firstHalfAOV) * 100;

      if (changePercent > 10) {
        return 'increasing';
      } else if (changePercent < -10) {
        return 'decreasing';
      } else {
        return 'stable';
      }
    } catch (error) {
      console.error('Error calculating AOV trend:', error);
      return 'stable';
    }
  }

  /**
   * Update customer metrics with latest AOV and frequency data
   */
  async updateCustomerMetrics(customerId: string, organizationId: string): Promise<CustomerMetrics> {
    try {
      const [aovResult, frequencyResult, aovTrend] = await Promise.all([
        this.calculateAOV(customerId, organizationId),
        this.calculateFrequency(customerId, organizationId),
        this.calculateAOVTrend(customerId, organizationId)
      ]);

      // Find or create customer metrics
      const [metrics, created] = await CustomerMetrics.findOrCreate({
        where: {
          customerId,
          organizationId
        },
        defaults: {
          customerId,
          organizationId,
          lifetimeAov: aovResult.lifetimeAov,
          aov90d: aovResult.aov90d,
          aov180d: aovResult.aov180d,
          aov365d: aovResult.aov365d,
          lastGapDays: frequencyResult.lastGapDays,
          avgGapDays: frequencyResult.avgGapDays,
          medianGapDays: frequencyResult.medianGapDays,
          gapStdDays: frequencyResult.gapStdDays,
          totalOrders: aovResult.totalOrders,
          totalSpent: aovResult.totalSpent,
          firstOrderAt: aovResult.firstOrderAt,
          lastOrderAt: aovResult.lastOrderAt,
          frequencyType: frequencyResult.frequencyType,
          aovTrend
        }
      });

      if (!created) {
        // Update existing metrics
        await metrics.update({
          lifetimeAov: aovResult.lifetimeAov,
          aov90d: aovResult.aov90d,
          aov180d: aovResult.aov180d,
          aov365d: aovResult.aov365d,
          lastGapDays: frequencyResult.lastGapDays,
          avgGapDays: frequencyResult.avgGapDays,
          medianGapDays: frequencyResult.medianGapDays,
          gapStdDays: frequencyResult.gapStdDays,
          totalOrders: aovResult.totalOrders,
          totalSpent: aovResult.totalSpent,
          firstOrderAt: aovResult.firstOrderAt,
          lastOrderAt: aovResult.lastOrderAt,
          frequencyType: frequencyResult.frequencyType,
          aovTrend
        });
      }

      return metrics;
    } catch (error) {
      console.error('Error updating customer metrics:', error);
      throw new Error('Failed to update customer metrics');
    }
  }

  /**
   * Process new order and update metrics atomically
   */
  async processNewOrder(orderData: {
    customerId: string;
    organizationId: string;
    orderNumber: string;
    amount: number;
    currency?: string;
    orderDate?: Date;
    paymentMethod?: string;
    items?: Array<{
      name: string;
      quantity: number;
      price: number;
      category?: string;
    }>;
    metadata?: Record<string, any>;
  }): Promise<{ order: Order; metrics: CustomerMetrics }> {
    const transaction = await sequelize.transaction();

    try {
      // Create the order
      const order = await Order.create({
        customerId: orderData.customerId,
        organizationId: orderData.organizationId,
        orderNumber: orderData.orderNumber,
        amount: orderData.amount,
        currency: orderData.currency || 'USD',
        status: 'completed',
        orderDate: orderData.orderDate || new Date(),
        paymentMethod: orderData.paymentMethod,
        items: orderData.items,
        metadata: orderData.metadata
      }, { transaction });

      // Update customer metrics
      const metrics = await this.updateCustomerMetrics(orderData.customerId, orderData.organizationId);

      // Automatically update customer segment
      try {
        // await autoSegmentationService.updateCustomerSegmentOnOrder(orderData.customerId, orderData.organizationId);
      } catch (error) {
        console.error('Error updating customer segment on order:', error);
        // Don't fail order processing if segmentation fails
      }

      await transaction.commit();

      return { order, metrics };
    } catch (error) {
      await transaction.rollback();
      console.error('Error processing new order:', error);
      throw new Error('Failed to process new order');
    }
  }

  /**
   * Get customer metrics with AOV and frequency data
   */
  async getCustomerMetrics(customerId: string, organizationId: string): Promise<CustomerMetrics | null> {
    try {
      return await CustomerMetrics.findOne({
        where: {
          customerId,
          organizationId
        }
      });
    } catch (error) {
      console.error('Error getting customer metrics:', error);
      throw new Error('Failed to get customer metrics');
    }
  }

  /**
   * Get AOV and frequency distributions for organization
   */
  async getAOVFrequencyDistributions(organizationId: string, dateFrom?: Date, dateTo?: Date): Promise<{
    aovDistribution: Array<{ range: string; count: number; percentage: number }>;
    frequencyDistribution: Array<{ type: string; count: number; percentage: number }>;
    totalCustomers: number;
  }> {
    try {
      let whereClause = { organizationId };
      
      if (dateFrom || dateTo) {
        whereClause = {
          ...whereClause,
          ...(dateFrom && { lastOrderAt: { [Op.gte]: dateFrom } }),
          ...(dateTo && { lastOrderAt: { [Op.lte]: dateTo } })
        };
      }

      const metrics = await CustomerMetrics.findAll({
        where: whereClause
      });

      const totalCustomers = metrics.length;

      // AOV Distribution
      const aovRanges = [
        { min: 0, max: 25, label: '$0-$25' },
        { min: 25, max: 50, label: '$25-$50' },
        { min: 50, max: 100, label: '$50-$100' },
        { min: 100, max: 200, label: '$100-$200' },
        { min: 200, max: 500, label: '$200-$500' },
        { min: 500, max: Infinity, label: '$500+' }
      ];

      const aovDistribution = aovRanges.map(range => {
        const count = metrics.filter(m => 
          m.lifetimeAov >= range.min && m.lifetimeAov < range.max
        ).length;
        return {
          range: range.label,
          count,
          percentage: totalCustomers > 0 ? (count / totalCustomers) * 100 : 0
        };
      });

      // Frequency Distribution
      const frequencyTypes = ['short', 'regular', 'wide', 'irregular', 'new'];
      const frequencyDistribution = frequencyTypes.map(type => {
        const count = metrics.filter(m => m.frequencyType === type).length;
        return {
          type,
          count,
          percentage: totalCustomers > 0 ? (count / totalCustomers) * 100 : 0
        };
      });

      return {
        aovDistribution,
        frequencyDistribution,
        totalCustomers
      };
    } catch (error) {
      console.error('Error getting AOV frequency distributions:', error);
      throw new Error('Failed to get AOV frequency distributions');
    }
  }
}

export default new AOVFrequencyService();
