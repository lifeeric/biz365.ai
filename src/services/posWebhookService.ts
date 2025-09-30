/**
 * POS Webhook Service
 * Handles real-time order processing from POS systems
 */

import { Request, Response } from 'express';
import { Op } from 'sequelize';
import aovFrequencyService from './aovFrequencyService';
import { Order } from '../models/Order';
import { Customer } from '../models/Customer';

export interface POSOrderData {
  customerId: string;
  organizationId: string;
  orderNumber: string;
  amount: number;
  currency?: string;
  orderDate?: string;
  paymentMethod?: string;
  items?: Array<{
    name: string;
    quantity: number;
    price: number;
    category?: string;
  }>;
  customerInfo?: {
    email?: string;
    phone?: string;
    firstName?: string;
    lastName?: string;
  };
  metadata?: Record<string, any>;
}

export interface POSWebhookPayload {
  eventType: 'order.created' | 'order.updated' | 'order.cancelled' | 'order.refunded';
  orderId: string;
  orderData: POSOrderData;
  timestamp: string;
  signature?: string;
}

class POSWebhookService {
  /**
   * Process POS webhook for order events
   */
  async processWebhook(payload: POSWebhookPayload): Promise<{
    success: boolean;
    message: string;
    orderId?: string;
    metricsUpdated?: boolean;
  }> {
    try {
      const { eventType, orderId, orderData, timestamp } = payload;

      // Validate required fields
      if (!orderData.customerId || !orderData.organizationId || !orderData.orderNumber || !orderData.amount) {
        return {
          success: false,
          message: 'Missing required fields: customerId, organizationId, orderNumber, amount'
        };
      }

      // Handle different event types
      switch (eventType) {
        case 'order.created':
          return await this.handleOrderCreated(orderData, orderId);
        
        case 'order.updated':
          return await this.handleOrderUpdated(orderData, orderId);
        
        case 'order.cancelled':
          return await this.handleOrderCancelled(orderData, orderId);
        
        case 'order.refunded':
          return await this.handleOrderRefunded(orderData, orderId);
        
        default:
          return {
            success: false,
            message: `Unsupported event type: ${eventType}`
          };
      }
    } catch (error) {
      console.error('Error processing POS webhook:', error);
      return {
        success: false,
        message: 'Internal server error processing webhook'
      };
    }
  }

  /**
   * Handle order created event
   */
  private async handleOrderCreated(orderData: POSOrderData, orderId: string): Promise<{
    success: boolean;
    message: string;
    orderId?: string;
    metricsUpdated?: boolean;
  }> {
    try {
      // Check if order already exists (idempotency)
      const existingOrder = await Order.findOne({
        where: {
          orderNumber: orderData.orderNumber,
          organizationId: orderData.organizationId
        }
      });

      if (existingOrder) {
        return {
          success: true,
          message: 'Order already processed',
          orderId: existingOrder.id,
          metricsUpdated: false
        };
      }

      // Ensure customer exists
      await this.ensureCustomerExists(orderData);

      // Process the order and update metrics
      const { order, metrics } = await aovFrequencyService.processNewOrder({
        customerId: orderData.customerId,
        organizationId: orderData.organizationId,
        orderNumber: orderData.orderNumber,
        amount: orderData.amount,
        currency: orderData.currency,
        orderDate: orderData.orderDate ? new Date(orderData.orderDate) : undefined,
        paymentMethod: orderData.paymentMethod,
        items: orderData.items,
        metadata: {
          ...orderData.metadata,
          posOrderId: orderId,
          processedAt: new Date().toISOString()
        }
      });

      return {
        success: true,
        message: 'Order processed successfully',
        orderId: order.id,
        metricsUpdated: true
      };
    } catch (error) {
      console.error('Error handling order created:', error);
      return {
        success: false,
        message: 'Failed to process order creation'
      };
    }
  }

  /**
   * Handle order updated event
   */
  private async handleOrderUpdated(orderData: POSOrderData, orderId: string): Promise<{
    success: boolean;
    message: string;
    orderId?: string;
    metricsUpdated?: boolean;
  }> {
    try {
      const order = await Order.findOne({
        where: {
          orderNumber: orderData.orderNumber,
          organizationId: orderData.organizationId
        }
      });

      if (!order) {
        return {
          success: false,
          message: 'Order not found for update'
        };
      }

      // Update order
      await order.update({
        amount: orderData.amount,
        currency: orderData.currency || order.currency,
        paymentMethod: orderData.paymentMethod || order.paymentMethod,
        items: orderData.items || order.items,
        metadata: {
          ...order.metadata,
          ...orderData.metadata,
          posOrderId: orderId,
          updatedAt: new Date().toISOString()
        }
      });

      // Recalculate metrics
      await aovFrequencyService.updateCustomerMetrics(orderData.customerId, orderData.organizationId);

      return {
        success: true,
        message: 'Order updated successfully',
        orderId: order.id,
        metricsUpdated: true
      };
    } catch (error) {
      console.error('Error handling order updated:', error);
      return {
        success: false,
        message: 'Failed to process order update'
      };
    }
  }

  /**
   * Handle order cancelled event
   */
  private async handleOrderCancelled(orderData: POSOrderData, orderId: string): Promise<{
    success: boolean;
    message: string;
    orderId?: string;
    metricsUpdated?: boolean;
  }> {
    try {
      const order = await Order.findOne({
        where: {
          orderNumber: orderData.orderNumber,
          organizationId: orderData.organizationId
        }
      });

      if (!order) {
        return {
          success: false,
          message: 'Order not found for cancellation'
        };
      }

      // Update order status
      await order.update({
        status: 'cancelled',
        metadata: {
          ...order.metadata,
          posOrderId: orderId,
          cancelledAt: new Date().toISOString()
        }
      });

      // Recalculate metrics (excluding cancelled order)
      await aovFrequencyService.updateCustomerMetrics(orderData.customerId, orderData.organizationId);

      return {
        success: true,
        message: 'Order cancelled successfully',
        orderId: order.id,
        metricsUpdated: true
      };
    } catch (error) {
      console.error('Error handling order cancelled:', error);
      return {
        success: false,
        message: 'Failed to process order cancellation'
      };
    }
  }

  /**
   * Handle order refunded event
   */
  private async handleOrderRefunded(orderData: POSOrderData, orderId: string): Promise<{
    success: boolean;
    message: string;
    orderId?: string;
    metricsUpdated?: boolean;
  }> {
    try {
      const order = await Order.findOne({
        where: {
          orderNumber: orderData.orderNumber,
          organizationId: orderData.organizationId
        }
      });

      if (!order) {
        return {
          success: false,
          message: 'Order not found for refund'
        };
      }

      // Update order status
      await order.update({
        status: 'refunded',
        metadata: {
          ...order.metadata,
          posOrderId: orderId,
          refundedAt: new Date().toISOString(),
          refundAmount: orderData.amount
        }
      });

      // Recalculate metrics (excluding refunded order)
      await aovFrequencyService.updateCustomerMetrics(orderData.customerId, orderData.organizationId);

      return {
        success: true,
        message: 'Order refunded successfully',
        orderId: order.id,
        metricsUpdated: true
      };
    } catch (error) {
      console.error('Error handling order refunded:', error);
      return {
        success: false,
        message: 'Failed to process order refund'
      };
    }
  }

  /**
   * Ensure customer exists in the system
   */
  private async ensureCustomerExists(orderData: POSOrderData): Promise<void> {
    try {
      const existingCustomer = await Customer.findOne({
        where: {
          id: orderData.customerId,
          organizationId: orderData.organizationId
        }
      });

      if (!existingCustomer && orderData.customerInfo) {
        // Create customer if doesn't exist
        await Customer.create({
          id: orderData.customerId,
          organizationId: orderData.organizationId,
          firstName: orderData.customerInfo.firstName || 'Unknown',
          lastName: orderData.customerInfo.lastName || 'Customer',
          email: orderData.customerInfo.email || '',
          phone: orderData.customerInfo.phone || '',
          tier: 'bronze',
          totalOrders: 0,
          totalSpent: 0,
          averageOrderValue: 0,
          status: 'active',
          metadata: {
            createdFromPOS: true,
            createdAt: new Date().toISOString()
          }
        });
      }
    } catch (error) {
      console.error('Error ensuring customer exists:', error);
      // Don't throw error - customer might exist but with different ID format
    }
  }

  /**
   * Validate webhook signature (if provided)
   */
  private validateSignature(payload: string, signature: string, secret: string): boolean {
    // Implement signature validation based on your POS system
    // This is a placeholder implementation
    try {
      const crypto = require('crypto');
      const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(payload)
        .digest('hex');
      
      return signature === expectedSignature;
    } catch (error) {
      console.error('Error validating signature:', error);
      return false;
    }
  }

  /**
   * Get order history for customer
   */
  async getCustomerOrderHistory(customerId: string, organizationId: string, limit: number = 50): Promise<Order[]> {
    try {
      return await Order.findAll({
        where: {
          customerId,
          organizationId,
          status: 'completed'
        },
        order: [['orderDate', 'DESC']],
        limit
      });
    } catch (error) {
      console.error('Error getting customer order history:', error);
      throw new Error('Failed to get customer order history');
    }
  }

  /**
   * Get order statistics for organization
   */
  async getOrderStatistics(organizationId: string, dateFrom?: Date, dateTo?: Date): Promise<{
    totalOrders: number;
    totalRevenue: number;
    averageOrderValue: number;
    ordersByStatus: Record<string, number>;
    ordersByDay: Array<{ date: string; count: number; revenue: number }>;
  }> {
    try {
      let whereClause: any = { organizationId };
      
      if (dateFrom || dateTo) {
        whereClause.orderDate = {};
        if (dateFrom) whereClause.orderDate[Op.gte] = dateFrom;
        if (dateTo) whereClause.orderDate[Op.lte] = dateTo;
      }

      const orders = await Order.findAll({
        where: whereClause,
        order: [['orderDate', 'ASC']]
      });

      const totalOrders = orders.length;
      const totalRevenue = orders.reduce((sum, order) => sum + parseFloat(order.amount.toString()), 0);
      const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

      // Orders by status
      const ordersByStatus = orders.reduce((acc, order) => {
        acc[order.status] = (acc[order.status] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      // Orders by day
      const ordersByDay = orders.reduce((acc, order) => {
        const date = order.orderDate.toISOString().split('T')[0];
        if (!acc[date]) {
          acc[date] = { date, count: 0, revenue: 0 };
        }
        acc[date].count += 1;
        acc[date].revenue += parseFloat(order.amount.toString());
        return acc;
      }, {} as Record<string, { date: string; count: number; revenue: number }>);

      return {
        totalOrders,
        totalRevenue,
        averageOrderValue,
        ordersByStatus,
        ordersByDay: Object.values(ordersByDay)
      };
    } catch (error) {
      console.error('Error getting order statistics:', error);
      throw new Error('Failed to get order statistics');
    }
  }
}

export default new POSWebhookService();
