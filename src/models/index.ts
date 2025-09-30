import { Sequelize } from 'sequelize';
import { initUserCredits } from './UserCredits';
import { initCreditTransaction } from './CreditTransaction';
import { initCampaignLink } from './CampaignLink';
import { initCampaignEvent } from './CampaignEvent';
import { initCampaignTemplate } from './CampaignTemplate';
import { initCustomerSegment } from './CustomerSegment';
import { initOrganization } from './Organization';
import { initAdminCampaignManagement } from './AdminCampaignManagement';
import { initCustomer } from './Customer';
import { initWhatsAppMessage } from './WhatsAppMessage';
import { initMembership } from './Membership';
import { initCustomerMetrics } from './CustomerMetrics';
import { initOrder } from './Order';
import { initCustomerLifecycle } from './CustomerLifecycle';
import { initUser } from './User';
import { initCreditLedger } from './CreditLedger';
import { initCreditRules } from './CreditRules';
import Feedback from './Feedback';
import FeedbackTemplate from './FeedbackTemplate';
import Review from './Review';

// Initialize all models
export const initializeModels = (sequelize: Sequelize) => {
  const UserCreditsModel = initUserCredits(sequelize);
  const CreditTransactionModel = initCreditTransaction(sequelize);
  const CampaignLinkModel = initCampaignLink(sequelize);
  const CampaignEventModel = initCampaignEvent(sequelize);
  const CampaignTemplateModel = initCampaignTemplate(sequelize);
  const CustomerSegmentModel = initCustomerSegment(sequelize);
  const OrganizationModel = initOrganization(sequelize);
  const AdminCampaignManagementModel = initAdminCampaignManagement(sequelize);
  const CustomerModel = initCustomer(sequelize);
  const WhatsAppMessageModel = initWhatsAppMessage(sequelize);
  const MembershipModel = initMembership(sequelize);
  const CustomerMetricsModel = initCustomerMetrics(sequelize);
  const OrderModel = initOrder(sequelize);
  const CustomerLifecycleModel = initCustomerLifecycle(sequelize);
  const UserModel = initUser(sequelize);
  const CreditLedgerModel = initCreditLedger(sequelize);
  const CreditRulesModel = initCreditRules(sequelize);

  // Store models globally for easy access
  (global as any).UserCredits = UserCreditsModel;
  (global as any).CreditTransaction = CreditTransactionModel;
  (global as any).CampaignLink = CampaignLinkModel;
  (global as any).CampaignEvent = CampaignEventModel;
  (global as any).CampaignTemplate = CampaignTemplateModel;
  (global as any).CustomerSegment = CustomerSegmentModel;
  (global as any).Organization = OrganizationModel;
  (global as any).AdminCampaignManagement = AdminCampaignManagementModel;
  (global as any).Customer = CustomerModel;
  (global as any).WhatsAppMessage = WhatsAppMessageModel;
  (global as any).Membership = MembershipModel;
  (global as any).CustomerMetrics = CustomerMetricsModel;
  (global as any).Order = OrderModel;
  (global as any).CustomerLifecycle = CustomerLifecycleModel;
  (global as any).User = UserModel;
  (global as any).CreditLedger = CreditLedgerModel;
  (global as any).CreditRules = CreditRulesModel;
  (global as any).Feedback = Feedback;
  (global as any).FeedbackTemplate = FeedbackTemplate;
  (global as any).Review = Review;

  // Define associations
  UserCreditsModel.belongsTo(OrganizationModel, { foreignKey: 'organizationId', as: 'organization' });
  CreditTransactionModel.belongsTo(OrganizationModel, { foreignKey: 'organizationId', as: 'organization' });
  CreditTransactionModel.belongsTo(CampaignLinkModel, { foreignKey: 'campaignId', as: 'campaign' });
  CampaignLinkModel.belongsTo(CampaignEventModel, { foreignKey: 'campaignId', as: 'campaign' });
  CampaignTemplateModel.belongsTo(CampaignEventModel, { foreignKey: 'eventId', as: 'event' });
  CampaignTemplateModel.belongsTo(OrganizationModel, { foreignKey: 'organizationId', as: 'organization' });
  CustomerSegmentModel.belongsTo(OrganizationModel, { foreignKey: 'organizationId', as: 'organization' });
  CampaignEventModel.belongsTo(OrganizationModel, { foreignKey: 'organizationId', as: 'organization' });
  AdminCampaignManagementModel.belongsTo(OrganizationModel, { foreignKey: 'adminId', as: 'admin' });
  
  // AOV & Frequency associations
  CustomerMetricsModel.belongsTo(CustomerModel, { foreignKey: 'customerId', as: 'customer' });
  CustomerMetricsModel.belongsTo(OrganizationModel, { foreignKey: 'organizationId', as: 'organization' });
  OrderModel.belongsTo(CustomerModel, { foreignKey: 'customerId', as: 'customer' });
  OrderModel.belongsTo(OrganizationModel, { foreignKey: 'organizationId', as: 'organization' });
  
  // Customer Lifecycle associations
  CustomerLifecycleModel.belongsTo(CustomerModel, { foreignKey: 'customerId', as: 'customer' });
  CustomerLifecycleModel.belongsTo(OrganizationModel, { foreignKey: 'organizationId', as: 'organization' });
  
  // User associations
  UserModel.belongsTo(OrganizationModel, { foreignKey: 'organizationId', as: 'organization' });
  
  // Credit associations
  UserCreditsModel.belongsTo(UserModel, { foreignKey: 'userId', as: 'user' });
  CreditLedgerModel.belongsTo(UserModel, { foreignKey: 'userId', as: 'user' });
  CreditLedgerModel.belongsTo(OrganizationModel, { foreignKey: 'organizationId', as: 'organization' });
  CreditLedgerModel.belongsTo(CampaignLinkModel, { foreignKey: 'campaignId', as: 'campaign' });
  CreditRulesModel.belongsTo(OrganizationModel, { foreignKey: 'organizationId', as: 'organization' });

  return {
    UserCredits: UserCreditsModel,
    CreditTransaction: CreditTransactionModel,
    CampaignLink: CampaignLinkModel,
    CampaignEvent: CampaignEventModel,
    CampaignTemplate: CampaignTemplateModel,
    CustomerSegment: CustomerSegmentModel,
    Organization: OrganizationModel,
    AdminCampaignManagement: AdminCampaignManagementModel,
    Customer: CustomerModel,
    WhatsAppMessage: WhatsAppMessageModel,
    Membership: MembershipModel,
    CustomerMetrics: CustomerMetricsModel,
    Order: OrderModel,
    CustomerLifecycle: CustomerLifecycleModel,
    User: UserModel,
    CreditLedger: CreditLedgerModel,
    CreditRules: CreditRulesModel,
    Feedback,
    FeedbackTemplate,
    Review,
  };
};

// Export all models
export type { UserCreditsAttributes, UserCreditsCreationAttributes } from './UserCredits';
export type { CreditTransactionAttributes, CreditTransactionCreationAttributes } from './CreditTransaction';
export type { CampaignLinkAttributes, CampaignLinkCreationAttributes } from './CampaignLink';
export type { CampaignEventAttributes, CampaignEventCreationAttributes } from './CampaignEvent';
export type { CampaignTemplateAttributes, CampaignTemplateCreationAttributes } from './CampaignTemplate';
export type { CustomerSegmentAttributes, CustomerSegmentCreationAttributes } from './CustomerSegment';
export type { OrganizationAttributes, OrganizationCreationAttributes } from './Organization';
export type { AdminCampaignManagementAttributes, AdminCampaignManagementCreationAttributes } from './AdminCampaignManagement';
export type { FeedbackAttributes, FeedbackCreationAttributes } from './Feedback';
export type { FeedbackTemplateAttributes, FeedbackTemplateCreationAttributes } from './FeedbackTemplate';
export type { CustomerMetricsAttributes, CustomerMetricsCreationAttributes } from './CustomerMetrics';
export type { OrderAttributes, OrderCreationAttributes } from './Order';
export type { CustomerLifecycleAttributes, CustomerLifecycleCreationAttributes } from './CustomerLifecycle';
export type { UserAttributes, UserCreationAttributes } from './User';
export type { CreditLedgerAttributes, CreditLedgerCreationAttributes } from './CreditLedger';
export type { CreditRulesAttributes, CreditRulesCreationAttributes } from './CreditRules';
