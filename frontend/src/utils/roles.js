const MANAGER_ROLES = ['admin', 'owner']
const TREASURY_ROLES = ['admin', 'owner', 'treasurer']

/** ¿El usuario puede gestionar esta asociación (propietario o administrador)? */
export const canManage = (association) => MANAGER_ROLES.includes(association?.role)

/** ¿Puede llevar la tesorería (gestión o tesorero)? */
export const canHandleTreasury = (association) => TREASURY_ROLES.includes(association?.role)

/** ¿Entra al panel? Gestores y tesoreros (estos, solo a Tesorería). */
export const canAccessPanel = canHandleTreasury

/** Clave de traducción del rol. */
export const roleLabelKey = (role) =>
  ({
    owner: 'membersPage.roleOwner',
    admin: 'membersPage.roleAdmin',
    treasurer: 'membersPage.roleTreasurer',
  })[role] ?? 'membersPage.roleMember'
