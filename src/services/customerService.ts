/**
 * Customer Service
 * Comprehensive customer management service with all features from Instruction 30
 */

import { Op, QueryTypes } from 'sequelize';
import { sequelize } from '../config/database';
import { Customer } from '../models/Customer';
import { CustomerLifecycle } from '../models/CustomerLifecycle';
import customerValidationService from './customerValidationService';
import aovFrequencyService from './aovFrequencyService';
// import autoSegmentationService from './autoSegmentationService';

export interface CustomerFilters {
  search?: string;
  segment?: string;
  source?: string;
  dateFrom?: Date;
  dateTo?: Date;
  isBlocked?: boolean;
}

export interface CustomerListOptions {
  organizationId: string;
  filters?: CustomerFilters;
  page?: number;
  size?: number;
  sort?: {
    field: string;
    direction: 'ASC' | 'DESC';
  };
}

export interface CustomerListResult {
  customers: Customer[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface CustomerDetailResult {
  customer: Customer;
  lifecycle: CustomerLifecycle[];
  metrics?: any;
}

export interface BulkActionResult {
  success: boolean;
  processed: number;
  failed: number;
  errors: Array<{
    customerId: string;
    error: string;
  }>;
}

class CustomerService {
  /**
   * Get customers with filters, search, and pagination
   */
  async getCustomers(options: CustomerListOptions): Promise<CustomerListResult> {
    try {
      const { organizationId, filters = {}, page = 1, size = 50, sort = { field: 'createdAt', direction: 'DESC' } } = options;
      
      // Build where clause
      const whereClause: any = { organizationId };
      
      // Search filter
      if (filters.search) {
        whereClause[Op.or] = [
          { firstName: { [Op.iLike]: `%${filters.search}%` } },
          { lastName: { [Op.iLike]: `%${filters.search}%` } },
          { email: { [Op.iLike]: `%${filters.search}%` } },
          { mobileNumber: { [Op.iLike]: `%${filters.search}%` } },
          { companyName: { [Op.iLike]: `%${filters.search}%` } }
        ];
      }
      
      // Segment filter
      if (filters.segment && filters.segment !== 'all') {
        whereClause.segment = filters.segment;
      }
      
      // Source filter
      if (filters.source && filters.source !== 'all') {
        whereClause.source = filters.source;
      }
      
      // Date range filter
      if (filters.dateFrom || filters.dateTo) {
        whereClause.createdAt = {};
        if (filters.dateFrom) {
          whereClause.createdAt[Op.gte] = filters.dateFrom;
        }
        if (filters.dateTo) {
          whereClause.createdAt[Op.lte] = filters.dateTo;
        }
      }
      
      // Blocked filter
      if (filters.isBlocked !== undefined) {
        whereClause.isBlocked = filters.isBlocked;
      }
      
      // Get total count
      const total = await Customer.count({ where: whereClause });
      
      // Get customers with pagination
      const customers = await Customer.findAll({
        where: whereClause,
        order: [[sort.field, sort.direction]],
        limit: size,
        offset: (page - 1) * size
      });
      
      const totalPages = Math.ceil(total / size);
      
      return {
        customers,
        total,
        page,
        size,
        totalPages
      };
    } catch (error) {
      console.error('Error getting customers:', error);
      throw new Error('Failed to get customers');
    }
  }

  /**
   * Get customer by ID with lifecycle and metrics
   */
  async getCustomerById(customerId: string, organizationId: string): Promise<CustomerDetailResult> {
    try {
      const customer = await Customer.findOne({
        where: {
          id: customerId,
          organizationId
        }
      });

      if (!customer) {
        throw new Error('Customer not found');
      }

      // Get lifecycle activities
      const lifecycle = await CustomerLifecycle.findAll({
        where: {
          customerId,
          organizationId
        },
        order: [['activityDate', 'DESC']],
        limit: 100
      });

      // Get AOV and frequency metrics
      let metrics;
      try {
        metrics = await aovFrequencyService.getCustomerMetrics(customerId, organizationId);
      } catch (error) {
        console.warn('Could not get customer metrics:', error);
      }

      return {
        customer,
        lifecycle,
        metrics
      };
    } catch (error) {
      console.error('Error getting customer by ID:', error);
      throw new Error('Failed to get customer');
    }
  }

  /**
   * Create a new customer
   */
  async createCustomer(customerData: any, organizationId: string, userId?: string): Promise<Customer> {
    try {
      // Validate customer data
      const validation = customerValidationService.validateCustomerData(customerData);
      if (!validation.isValid) {
        throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
      }

      // Check for duplicates
      const duplicateCheck = await customerValidationService.checkDuplicate(customerData, organizationId);
      if (duplicateCheck.isDuplicate) {
        throw new Error('Customer already exists with this email or phone number');
      }

      // Normalize data
      const normalizedData = customerValidationService.normalizeCustomerData(customerData);
      
      // Create customer
      const customer = await Customer.create({
        ...normalizedData,
        organizationId,
        source: normalizedData.source || 'Manual'
      });

      // Log activity
      await customerValidationService.logActivity(
        customer.id,
        organizationId,
        'source_change',
        'Customer Created',
        `Customer created via ${customer.source}`,
        {
          source: customer.source,
          createdBy: userId
        }
      );

      // Automatically assign segment for new customer
      try {
        // await autoSegmentationService.updateCustomerSegmentOnCreate(customer.id, organizationId);
      } catch (error) {
        console.error('Error updating customer segment on create:', error);
        // Don't fail customer creation if segmentation fails
      }

      return customer;
    } catch (error) {
      console.error('Error creating customer:', error);
      throw new Error('Failed to create customer');
    }
  }

  /**
   * Update customer
   */
  async updateCustomer(customerId: string, organizationId: string, updateData: any, userId?: string): Promise<Customer> {
    try {
      const customer = await Customer.findOne({
        where: {
          id: customerId,
          organizationId
        }
      });

      if (!customer) {
        throw new Error('Customer not found');
      }

      // Validate update data
      const validation = customerValidationService.validateCustomerData(updateData);
      if (!validation.isValid) {
        throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
      }

      // Track changes
      const changes: string[] = [];
      const oldValues: Record<string, any> = {};
      const newValues: Record<string, any> = {};

      Object.keys(updateData).forEach(key => {
        if (updateData[key] !== undefined && (customer as any)[key] !== updateData[key]) {
          changes.push(key);
          oldValues[key] = (customer as any)[key];
          newValues[key] = updateData[key];
        }
      });

      if (changes.length === 0) {
        return customer; // No changes
      }

      // Normalize update data
      const normalizedData = customerValidationService.normalizeCustomerData(updateData);

      // Update customer
      await customer.update(normalizedData);

      // Log activity
      await customerValidationService.logActivity(
        customerId,
        organizationId,
        'profile_edit',
        'Profile Updated',
        `Updated fields: ${changes.join(', ')}`,
        {
          changedFields: changes,
          oldValues,
          newValues,
          updatedBy: userId
        }
      );

      return customer;
    } catch (error) {
      console.error('Error updating customer:', error);
      throw new Error('Failed to update customer');
    }
  }

  /**
   * Block/Unblock customer
   */
  async toggleBlockCustomer(customerId: string, organizationId: string, isBlocked: boolean, reason?: string, userId?: string): Promise<Customer> {
    try {
      const customer = await Customer.findOne({
        where: {
          id: customerId,
          organizationId
        }
      });

      if (!customer) {
        throw new Error('Customer not found');
      }

      if (customer.isBlocked === isBlocked) {
        return customer; // Already in desired state
      }

      // Update blocked status
      await customer.update({ isBlocked });

      // Log activity
      await customerValidationService.logActivity(
        customerId,
        organizationId,
        isBlocked ? 'block' : 'unblock',
        isBlocked ? 'Customer Blocked' : 'Customer Unblocked',
        reason || (isBlocked ? 'Customer blocked from communications' : 'Customer unblocked'),
        {
          reason,
          blockedBy: userId
        }
      );

      return customer;
    } catch (error) {
      console.error('Error toggling customer block status:', error);
      throw new Error('Failed to update customer block status');
    }
  }

  /**
   * Delete customer
   */
  async deleteCustomer(customerId: string, organizationId: string, userId?: string): Promise<void> {
    try {
      const customer = await Customer.findOne({
        where: {
          id: customerId,
          organizationId
        }
      });

      if (!customer) {
        throw new Error('Customer not found');
      }

      // Log activity before deletion
      await customerValidationService.logActivity(
        customerId,
        organizationId,
        'profile_edit',
        'Customer Deleted',
        'Customer record deleted (historical data preserved)',
        {
          deletedBy: userId,
          customerData: {
            firstName: customer.firstName,
            lastName: customer.lastName,
            email: customer.email,
            mobileNumber: customer.mobileNumber
          }
        }
      );

      // Delete customer
      await customer.destroy();
    } catch (error) {
      console.error('Error deleting customer:', error);
      throw new Error('Failed to delete customer');
    }
  }

  /**
   * Import customers from CSV
   */
  async importCustomers(csvData: any[], organizationId: string, userId?: string): Promise<{
    success: boolean;
    imported: number;
    skipped: number;
    errors: Array<{ row: number; error: string }>;
  }> {
    try {
      const validation = await customerValidationService.validateImportData(csvData, organizationId);
      
      const result = {
        success: true,
        imported: 0,
        skipped: 0,
        errors: [] as Array<{ row: number; error: string }>
      };

      // Process valid rows
      for (let i = 0; i < csvData.length; i++) {
        const row = csvData[i];
        const rowNumber = i + 1;

        try {
          // Skip duplicates
          const duplicateCheck = await customerValidationService.checkDuplicate(row, organizationId);
          if (duplicateCheck.isDuplicate) {
            result.skipped++;
            continue;
          }

          // Create customer
          await this.createCustomer(row, organizationId, userId);
          result.imported++;

        } catch (error) {
          result.errors.push({
            row: rowNumber,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
        }
      }

      return result;
    } catch (error) {
      console.error('Error importing customers:', error);
      throw new Error('Failed to import customers');
    }
  }

  /**
   * Bulk actions on customers
   */
  async bulkAction(customerIds: string[], organizationId: string, action: 'block' | 'unblock' | 'export' | 'assign_source' | 'segment_refresh', data?: any, userId?: string): Promise<BulkActionResult> {
    try {
      const result: BulkActionResult = {
        success: true,
        processed: 0,
        failed: 0,
        errors: []
      };

      for (const customerId of customerIds) {
        try {
          switch (action) {
            case 'block':
              await this.toggleBlockCustomer(customerId, organizationId, true, data?.reason, userId);
              break;
            case 'unblock':
              await this.toggleBlockCustomer(customerId, organizationId, false, data?.reason, userId);
              break;
            case 'assign_source':
              await this.updateCustomer(customerId, organizationId, { source: data?.source }, userId);
              break;
            case 'segment_refresh':
              await aovFrequencyService.updateCustomerMetrics(customerId, organizationId);
              break;
            case 'export':
              // Export is handled separately
              break;
          }
          result.processed++;
        } catch (error) {
          result.failed++;
          result.errors.push({
            customerId,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
        }
      }

      return result;
    } catch (error) {
      console.error('Error performing bulk action:', error);
      throw new Error('Failed to perform bulk action');
    }
  }

  /**
   * Get customer statistics
   */
  async getCustomerStatistics(organizationId: string, dateFrom?: Date, dateTo?: Date): Promise<{
    totalCustomers: number;
    newCustomers: number;
    blockedCustomers: number;
    customersBySegment: Record<string, number>;
    customersBySource: Record<string, number>;
    averageLifetimeValue: number;
    averageOrderCount: number;
  }> {
    try {
      let whereClause: any = { organizationId };
      
      if (dateFrom || dateTo) {
        whereClause.createdAt = {};
        if (dateFrom) whereClause.createdAt[Op.gte] = dateFrom;
        if (dateTo) whereClause.createdAt[Op.lte] = dateTo;
      }

      const customers = await Customer.findAll({
        where: whereClause
      });

      const totalCustomers = customers.length;
      const newCustomers = customers.filter(c => c.source === 'Manual').length;
      const blockedCustomers = customers.filter(c => c.isBlocked).length;

      // Customers by segment
      const customersBySegment: Record<string, number> = {};
      customers.forEach(customer => {
        const segment = customer.segment || 'Unassigned';
        customersBySegment[segment] = (customersBySegment[segment] || 0) + 1;
      });

      // Customers by source
      const customersBySource: Record<string, number> = {};
      customers.forEach(customer => {
        customersBySource[customer.source] = (customersBySource[customer.source] || 0) + 1;
      });

      // Calculate averages
      const averageLifetimeValue = totalCustomers > 0 
        ? customers.reduce((sum, c) => sum + parseFloat(c.lifetimeValue.toString()), 0) / totalCustomers 
        : 0;

      const averageOrderCount = totalCustomers > 0 
        ? customers.reduce((sum, c) => sum + c.orderCount, 0) / totalCustomers 
        : 0;

      return {
        totalCustomers,
        newCustomers,
        blockedCustomers,
        customersBySegment,
        customersBySource,
        averageLifetimeValue,
        averageOrderCount
      };
    } catch (error) {
      console.error('Error getting customer statistics:', error);
      throw new Error('Failed to get customer statistics');
    }
  }

  /**
   * Export customer data
   */
  async exportCustomerData(customerIds: string[], organizationId: string, format: 'csv' | 'pdf' = 'csv'): Promise<string> {
    try {
      const customers = await Customer.findAll({
        where: {
          id: customerIds,
          organizationId
        }
      });

      if (format === 'csv') {
        return this.generateCSV(customers);
      } else {
        // PDF generation would be implemented here
        throw new Error('PDF export not implemented yet');
      }
    } catch (error) {
      console.error('Error exporting customer data:', error);
      throw new Error('Failed to export customer data');
    }
  }

  /**
   * Generate CSV from customers
   */
  private generateCSV(customers: Customer[]): string {
    const headers = [
      'first_name', 'last_name', 'mobile_number', 'whatsapp_number', 'email',
      'preferred_contact_method', 'date_of_birth', 'anniversary_date',
      'address_line1', 'address_line2', 'city', 'state', 'zip', 'country',
      'company_name', 'title', 'industry', 'source', 'segment',
      'last_order_at', 'order_count', 'lifetime_value', 'aov', 'is_blocked',
      'created_at', 'updated_at'
    ];

    const rows = customers.map(customer => [
      customer.firstName,
      customer.lastName,
      customer.mobileNumber || '',
      customer.whatsappNumber || '',
      customer.email || '',
      customer.preferredContactMethod || '',
      customer.dateOfBirth?.toISOString().split('T')[0] || '',
      customer.anniversaryDate?.toISOString().split('T')[0] || '',
      customer.addressLine1 || '',
      customer.addressLine2 || '',
      customer.city || '',
      customer.state || '',
      customer.zip || '',
      customer.country || '',
      customer.companyName || '',
      customer.title || '',
      customer.industry || '',
      customer.source,
      customer.segment || '',
      customer.lastOrderAt?.toISOString() || '',
      customer.orderCount.toString(),
      customer.lifetimeValue.toString(),
      customer.aov.toString(),
      customer.isBlocked.toString(),
      customer.createdAt.toISOString(),
      customer.updatedAt.toISOString()
    ]);

    return [headers, ...rows].map(row => row.map(field => `"${field}"`).join(',')).join('\n');
  }

  /**
   * Generate sample CSV
   */
  generateSampleCSV(): string {
    const headers = [
      'first_name', 'last_name', 'country_code', 'phone', 'whatsapp_country_code', 'whatsapp_phone',
      'email', 'preferred_contact_method', 'date_of_birth', 'anniversary_date',
      'address_line1', 'address_line2', 'city', 'state', 'zip', 'country',
      'company_name', 'title', 'industry', 'source',
      'special_date_label_1', 'special_date_1', 'special_date_label_2', 'special_date_2'
    ];

    const sampleRows = [
      [
        'John', 'Doe', '+1', '5551234567', '+1', '5551234567',
        'john.doe@email.com', 'Email', '1990-05-15', '2020-06-20',
        '123 Main St', 'Apt 4B', 'New York', 'NY', '10001', 'US',
        'Tech Corp', 'Software Engineer', 'Technology', 'Manual',
        'Birthday', '1990-05-15', 'Anniversary', '2020-06-20'
      ],
      [
        'Jane', 'Smith', '+1', '5559876543', '', '',
        'jane.smith@email.com', 'WhatsApp', '1985-12-10', '',
        '456 Oak Ave', '', 'Los Angeles', 'CA', '90210', 'US',
        'Design Studio', 'Graphic Designer', 'Creative', 'Website',
        'Birthday', '1985-12-10', '', ''
      ],
      [
        'Mike', 'Johnson', '+91', '9876543210', '+91', '9876543210',
        'mike.johnson@email.com', 'WhatsApp', '1992-08-25', '2018-03-15',
        '789 Park Road', 'Floor 2', 'Mumbai', 'MH', '400001', 'IN',
        'Finance Ltd', 'Accountant', 'Finance', 'POS',
        'Birthday', '1992-08-25', 'Work Anniversary', '2018-03-15'
      ]
    ];

    return [headers, ...sampleRows].map(row => row.map(field => `"${field}"`).join(',')).join('\n');
  }
}

export default new CustomerService();
