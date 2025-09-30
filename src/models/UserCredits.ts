import { Model, DataTypes, Sequelize } from 'sequelize';

export interface UserCreditsAttributes {
  id: string;
  userId: string;
  organizationId?: string;
  smsCredits: number;
  emailCredits: number;
  whatsappCredits: number;
  totalCreditsUsed: number;
  smsUsed?: number;
  emailUsed?: number;
  whatsappUsed?: number;
  totalSmsTransactions?: number;
  totalEmailTransactions?: number;
  totalWhatsappTransactions?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserCreditsCreationAttributes {
  id?: string;
  userId: string;
  organizationId?: string;
  smsCredits?: number;
  emailCredits?: number;
  whatsappCredits?: number;
  totalCreditsUsed?: number;
}

class UserCredits extends Model<UserCreditsAttributes, UserCreditsCreationAttributes> {
  public id!: string;
  public userId!: string;
  public organizationId?: string;
  public smsCredits!: number;
  public emailCredits!: number;
  public whatsappCredits!: number;
  public totalCreditsUsed!: number;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

export const initUserCredits = (sequelize: Sequelize) => {
  UserCredits.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
      },
      organizationId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: 'organizations',
          key: 'id',
        },
      },
      smsCredits: {
        type: DataTypes.INTEGER,
        defaultValue: 100,
        allowNull: false,
      },
      emailCredits: {
        type: DataTypes.INTEGER,
        defaultValue: 100,
        allowNull: false,
      },
      whatsappCredits: {
        type: DataTypes.INTEGER,
        defaultValue: 100,
        allowNull: false,
      },
      totalCreditsUsed: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        allowNull: false,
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
      tableName: 'user_credits',
      timestamps: true,
    }
  );

  return UserCredits;
};

export default UserCredits;
