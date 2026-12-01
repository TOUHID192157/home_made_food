export const workspaceRoles = ['customer', 'chef', 'supplier', 'delivery', 'admin'] as const
export type WorkspaceRole = typeof workspaceRoles[number]
export type ProfileStatus = 'active' | 'pending' | 'suspended'
export type UserProfile = { userId: string; displayName: string; role: WorkspaceRole; status: ProfileStatus }

export const workspaceRoleLabels: Record<WorkspaceRole, string> = {
  customer: 'Customer',
  chef: 'Home chef',
  supplier: 'Supplier',
  delivery: 'Delivery partner',
  admin: 'Administrator',
}
