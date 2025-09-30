import { Sequelize } from 'sequelize';
import { initUserCredits } from './UserCredits';
import { initCreditTransaction } from './CreditTransaction';
import { initCampaignLink } from './CampaignLink';
import { initCampaignEvent } from './CampaignEvent';
import { initCampaignTemplate } from './CampaignTemplate';
import { initCustomerSegment } from './CustomerSegment';
import { initOrganization } from './Organization';
import { initAdminCampaignManagement } from './AdminCampaignManagement';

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

  return {
    UserCredits: UserCreditsModel,
    CreditTransaction: CreditTransactionModel,
    CampaignLink: CampaignLinkModel,
    CampaignEvent: CampaignEventModel,
    CampaignTemplate: CampaignTemplateModel,
    CustomerSegment: CustomerSegmentModel,
    Organization: OrganizationModel,
    AdminCampaignManagement: AdminCampaignManagementModel,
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
