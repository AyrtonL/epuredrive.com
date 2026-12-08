// lib/navigation/role-access.ts
//
// Which dashboard sections each role may open. The sidebar used to hide these
// links on its own while the pages stayed reachable by typing the URL; the
// middleware now enforces the same list, so both read from here.

/** Dashboard sections (path prefixes) a role may not open. Roles not listed have full access. */
const BLOCKED_SECTIONS: Readonly<Record<string, readonly string[]>> = {
  staff: [
    '/dashboard/finance',
    '/dashboard/clients',
    '/dashboard/marketing',
    '/dashboard/settings',
    '/dashboard/team',
    '/dashboard/admin',
  ],
  finance: [
    '/dashboard/maintenance',
    '/dashboard/integrations',
    '/dashboard/settings/roles',
    '/dashboard/team',
    '/dashboard/admin',
  ],
}

function under(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

/**
 * A missing role keeps full access: a brand-new owner's profile can be read
 * before provisioning sets the role, and locking them out of their own
 * dashboard is worse than the alternative (restricted roles are always set).
 */
export function blockedSectionsFor(role: string | null | undefined): readonly string[] {
  return role ? BLOCKED_SECTIONS[role] ?? [] : []
}

export function canAccessPath(role: string | null | undefined, pathname: string): boolean {
  return !blockedSectionsFor(role).some((prefix) => under(pathname, prefix))
}

const ALL_BLOCKED = Array.from(new Set(Object.values(BLOCKED_SECTIONS).flat()))

/** True when at least one role may not open this path — only then is the role lookup worth doing. */
export function isRestrictedPath(pathname: string): boolean {
  return ALL_BLOCKED.some((prefix) => under(pathname, prefix))
}
