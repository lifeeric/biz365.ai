/**
 * Enhanced Customer Model
 * Comprehensive customer data model with all required fields from Instruction 30
 */

import { DataTypes, Model, Sequelize } from 'sequelize';
import { Op } from 'sequelize';

export interface CustomerAttributes {
  id: string;
  organizationId: string;
  
  // Identity
  firstName: string;
  lastName: string;
  
  // Contacts
  mobileNumber?: string;           // E.164 format
  whatsappNumber?: string;        // E.164 format (if different from mobile)
  email?: string;                 // RFC-valid email
  preferredContactMethod?: 'WhatsApp' | 'Email';
  
  // Dates
  dateOfBirth?: Date;
  anniversaryDate?: Date;
  specialDates?: Array<{         // Optional multi-date field
    label: string;
    date: Date;
  }>;
  
  // Address
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  
  // Professional (optional)
  companyName?: string;
  title?: string;
  industry?: string;
  
  // Meta
  source: 'Manual' | 'CSV Import' | 'POS' | 'Referral' | 'Website';
  createdAt: Date;
  updatedAt: Date;
  
  // Lifecycle/Segmentation (system-managed)
  segment?: 'VIP' | 'Loyal' | 'Can\'t Lose' | 'Promising' | 'Need Attention' | 'About to Sleep' | 'At Risk' | 'Lost' | 'New' | 'Potential Loyalist';
  lastOrderAt?: Date;
  orderCount: number;
  lifetimeValue: number;
  aov: number;
  
  // Status
  isBlocked: boolean;            // Blocks all outbound communications
  
  // Additional metadata
  metadata?: Record<string, any>;
}

export interface CustomerCreationAttributes {
  id?: string;
  organizationId: string;
  firstName: string;
  lastName: string;
  mobileNumber?: string;
  whatsappNumber?: string;
  email?: string;
  preferredContactMethod?: 'WhatsApp' | 'Email';
  dateOfBirth?: Date;
  anniversaryDate?: Date;
  specialDates?: Array<{
    label: string;
    date: Date;
  }>;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  companyName?: string;
  title?: string;
  industry?: string;
  source?: 'Manual' | 'CSV Import' | 'POS' | 'Referral' | 'Website';
  segment?: 'VIP' | 'Loyal' | 'Can\'t Lose' | 'Promising' | 'Need Attention' | 'About to Sleep' | 'At Risk' | 'Lost' | 'New' | 'Potential Loyalist';
  lastOrderAt?: Date;
  orderCount?: number;
  lifetimeValue?: number;
  aov?: number;
  isBlocked?: boolean;
  metadata?: Record<string, any>;
}

export class Customer extends Model<CustomerAttributes, CustomerCreationAttributes> {
  public id!: string;
  public organizationId!: string;
  public firstName!: string;
  public lastName!: string;
  public mobileNumber?: string;
  public whatsappNumber?: string;
  public email?: string;
  public preferredContactMethod?: 'WhatsApp' | 'Email';
  public dateOfBirth?: Date;
  public anniversaryDate?: Date;
  public specialDates?: Array<{
    label: string;
    date: Date;
  }>;
  public addressLine1?: string;
  public addressLine2?: string;
  public city?: string;
  public state?: string;
  public zip?: string;
  public country?: string;
  public companyName?: string;
  public title?: string;
  public industry?: string;
  public source!: 'Manual' | 'CSV Import' | 'POS' | 'Referral' | 'Website';
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
  public segment?: 'VIP' | 'Loyal' | 'Can\'t Lose' | 'Promising' | 'Need Attention' | 'About to Sleep' | 'At Risk' | 'Lost' | 'New' | 'Potential Loyalist';
  public lastOrderAt?: Date;
  public orderCount!: number;
  public lifetimeValue!: number;
  public aov!: number;
  public isBlocked!: boolean;
  public metadata?: Record<string, any>;
}

export const initCustomer = (sequelize: Sequelize): typeof Customer => {
  Customer.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      organizationId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'organizations',
          key: 'id',
        },
      },
      
      // Identity
      firstName: {
        type: DataTypes.STRING,
        allowNull: false,
        comment: 'Customer first name',
      },
      lastName: {
        type: DataTypes.STRING,
        allowNull: false,
        comment: 'Customer last name',
      },
      
      // Contacts
      mobileNumber: {
        type: DataTypes.STRING(20),
        allowNull: true,
        comment: 'Mobile number in E.164 format',
      },
      whatsappNumber: {
        type: DataTypes.STRING(20),
        allowNull: true,
        comment: 'WhatsApp number in E.164 format (if different from mobile)',
      },
      email: {
        type: DataTypes.STRING,
        allowNull: true,
        validate: {
          isEmail: true,
        },
        comment: 'RFC-valid email address',
      },
      preferredContactMethod: {
        type: DataTypes.ENUM('WhatsApp', 'Email'),
        allowNull: true,
        comment: 'Preferred contact method',
      },
      
      // Dates
      dateOfBirth: {
        type: DataTypes.DATEONLY,
        allowNull: true,
        comment: 'Date of birth',
      },
      anniversaryDate: {
        type: DataTypes.DATEONLY,
        allowNull: true,
        comment: 'Anniversary date',
      },
      specialDates: {
        type: DataTypes.JSONB,
        allowNull: true,
        comment: 'Special dates array with labels',
      },
      
      // Address
      addressLine1: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'Address line 1',
      },
      addressLine2: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'Address line 2 (optional)',
      },
      city: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'City',
      },
      state: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'State/Province',
      },
      zip: {
        type: DataTypes.STRING(20),
        allowNull: true,
        comment: 'ZIP/Postal code',
      },
      country: {
        type: DataTypes.STRING(2),
        allowNull: true,
        comment: 'Country code (ISO 3166-1 alpha-2)',
      },
      
      // Professional
      companyName: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'Company name',
      },
      title: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'Job title',
      },
      industry: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'Industry',
      },
      
      // Meta
      source: {
        type: DataTypes.ENUM('Manual', 'CSV Import', 'POS', 'Referral', 'Website'),
        allowNull: false,
        defaultValue: 'Manual',
        comment: 'Customer source',
      },
      
      // Lifecycle/Segmentation
      segment: {
        type: DataTypes.ENUM('VIP', 'Loyal', 'Can\'t Lose', 'Promising', 'Need Attention', 'About to Sleep', 'At Risk', 'Lost', 'New', 'Potential Loyalist'),
        allowNull: true,
        comment: 'Customer segment',
      },
      lastOrderAt: {
        type: DataTypes.DATE,
        allowNull: true,
        comment: 'Date of last order',
      },
      orderCount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        comment: 'Total number of orders',
      },
      lifetimeValue: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'Lifetime value',
      },
      aov: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'Average order value',
      },
      
      // Status
      isBlocked: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        comment: 'Blocks all outbound communications',
      },
      
      // Metadata
      metadata: {
        type: DataTypes.JSONB,
        allowNull: true,
        comment: 'Additional customer metadata',
      },
      
      createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updatedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      sequelize,
      tableName: 'customers',
      timestamps: true,
      indexes: [
        {
          fields: ['organizationId'],
        },
        {
          fields: ['email'],
        },
        {
          fields: ['mobileNumber'],
        },
        {
          fields: ['whatsappNumber'],
        },
        {
          fields: ['firstName', 'lastName'],
        },
        {
          fields: ['segment'],
        },
        {
          fields: ['source'],
        },
        {
          fields: ['isBlocked'],
        },
        {
          fields: ['lastOrderAt'],
        },
        {
          fields: ['createdAt'],
        },
        {
          fields: ['organizationId', 'email'],
          unique: true,
          where: {
            email: {
              [Op.ne]: null,
            },
          },
        },
        {
          fields: ['organizationId', 'mobileNumber'],
          unique: true,
          where: {
            mobileNumber: {
              [Op.ne]: null,
            },
          },
        },
      ],
    }
  );

  return Customer;
};

export default Customer;