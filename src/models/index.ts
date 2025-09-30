import { Sequelize } from 'sequelize';
import { initUserCredits, UserCredits } from './UserCredits';
import { initCreditTransaction, CreditTransaction } from './CreditTransaction';
import { initCampaignLink, CampaignLink } from './CampaignLink';
import { initCampaignEvent, CampaignEvent } from './CampaignEvent';
import { initCampaignTemplate, CampaignTemplate } from './CampaignTemplate';
import { initCustomerSegment, CustomerSegment } from './CustomerSegment';
import { initOrganization, Organization } from './Organization';
import { initAdminCampaignManagement, AdminCampaignManagement } from './AdminCampaignManagement';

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
export {
  UserCredits,
  CreditTransaction,
  CampaignLink,
  CampaignEvent,
  CampaignTemplate,
  CustomerSegment,
  Organization,
  AdminCampaignManagement,
};
