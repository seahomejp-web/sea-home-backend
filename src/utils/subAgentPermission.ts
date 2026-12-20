import PropertyPermissionRequest, {
  PermissionResourceType,
  PermissionActionType,
} from '../models/property-permission-request.model';
import { getEffectiveCompanyId } from '../middleware/auth';

export interface SubAgentAccessCheckParams {
  user: any;
  resourceType: PermissionResourceType;
  resourceId: string;
  ownerUserIds: Array<string | undefined | null>;
  requiredAction: 'edit' | 'delete' | 'approve';
}

/**
 * Checks whether a sub-agent (company_agent) is allowed to perform an action
 * on a company resource (property, application, visit_request, property_request).
 * - Non-sub-agent roles (company owner, admin) are always allowed.
 * - Sub-agent who owns/created the resource (or its parent property) is allowed.
 * - Otherwise requires an approved PropertyPermissionRequest from the owner/company.
 */
export const checkSubAgentResourceAccess = async (
  params: SubAgentAccessCheckParams
): Promise<{ allowed: boolean; message?: string }> => {
  const { user, resourceType, resourceId, ownerUserIds, requiredAction } = params;
  if (!user || user.role !== 'company_agent') {
    return { allowed: true };
  }

  const requesterId = String(user.id || user._id || '').trim();
  const cleanOwners = ownerUserIds.filter(Boolean).map((id) => String(id).trim());
  if (requesterId && cleanOwners.includes(requesterId)) {
    return { allowed: true };
  }

  const companyId = getEffectiveCompanyId(user);
  const matchingActions: PermissionActionType[] = [requiredAction, 'manage', 'both'];

  const query: any = {
    companyId,
    requesterId,
    status: 'approved',
    actionType: { $in: matchingActions },
    $or: [
      { resourceType, resourceId },
      ...(resourceType === 'property' ? [{ apartmentId: resourceId }] : []),
    ],
  };

  const approved = await PropertyPermissionRequest.findOne(query).lean();
  if (approved) {
    return { allowed: true };
  }

  const labels: Record<PermissionResourceType, string> = {
    property: 'property',
    application: 'property application',
    visit_request: 'visit request',
    property_request: 'property request',
  };

  return {
    allowed: false,
    message: `Approval from the ${labels[resourceType]} owner or company is required to ${requiredAction} this ${labels[resourceType]}.`,
  };
};
