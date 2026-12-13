// Agencies, coin sellers and regional offices. These are created by the
// super admin and referenced by scoped sub-accounts (role + orgId).

export const ORGANIZATIONS = {
  agency: [],
  seller: [],
  office: [],
};

export const ORG_TYPES = ['agency', 'seller', 'office'];

export function listOrganizations(type) {
  if (!ORG_TYPES.includes(type)) return [];
  return ORGANIZATIONS[type];
}

export function findOrganization(type, id) {
  if (!ORG_TYPES.includes(type) || !id) return null;
  return ORGANIZATIONS[type].find((org) => org.id === id) ?? null;
}

export function createOrganization(type, input) {
  if (!ORG_TYPES.includes(type)) return { error: 'Unknown organization type.' };
  const name = String(input?.name ?? '').trim().slice(0, 60);
  if (name.length < 2) return { error: 'Give the organization a name.' };
  const id = `org-${type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const org = {
    id,
    name,
    region: String(input?.region ?? '').trim().slice(0, 40) || null,
    ownerId: input?.ownerId ? String(input.ownerId) : null,
    contact: String(input?.contact ?? '').trim().slice(0, 80) || null,
    createdAt: Date.now(),
  };
  ORGANIZATIONS[type].push(org);
  return { org };
}

export function updateOrganization(type, id, patch) {
  const org = findOrganization(type, id);
  if (!org) return { error: 'Organization not found.' };
  for (const key of ['name', 'region', 'ownerId', 'contact']) {
    if (patch[key] !== undefined) org[key] = patch[key];
  }
  if (patch.name !== undefined) org.name = String(patch.name).trim().slice(0, 60);
  return { org };
}

export function deleteOrganization(type, id) {
  if (!ORG_TYPES.includes(type)) return false;
  const list = ORGANIZATIONS[type];
  const index = list.findIndex((org) => org.id === id);
  if (index === -1) return false;
  list.splice(index, 1);
  return true;
}
