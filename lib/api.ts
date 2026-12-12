import type {
  AuthTokens,
  Namespace,
  PagedResult,
  Memory,
  MemoryAccessLog,
  Agent,
  AgentSkill,
  Member,
  Secret,
  SecretReveal,
  AppUser,
  Organization,
  OrgMember,
  OrgNamespace,
} from "@/lib/types"
import { OrgRole } from "@/lib/types"

// Server-side: hit the API directly (with self-signed cert bypass via proxy route)
// Client-side (browser): route through /api/proxy to avoid mixed-content + cert issues
const BASE_URL =
  typeof window === "undefined"
    ? process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "http://3.129.106.237:5228"
    : "/api/proxy"

async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  })

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText)
    throw new Error(`API error ${res.status}: ${text}`)
  }

  if (res.status === 204) return undefined as unknown as T

  return res.json() as Promise<T>
}

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` }
}

// Auth
export async function login(
  email: string,
  password: string
): Promise<AuthTokens> {
  return apiFetch<AuthTokens>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  })
}

export async function register(data: {
  email: string
  password: string
  firstName: string
  lastName: string
  organizationName: string
}): Promise<void> {
  return apiFetch<void>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(data),
  })
}

// Namespaces
export async function getNamespaces(
  token: string,
  page = 1,
  pageSize = 20
): Promise<PagedResult<Namespace>> {
  return apiFetch<PagedResult<Namespace>>(
    `/api/namespaces?page=${page}&pageSize=${pageSize}`,
    { headers: authHeaders(token) }
  )
}

export async function createNamespace(
  token: string,
  data: {
    slug: string
    displayName: string
    description: string
    isPublic: boolean
    ownerId: string
  }
): Promise<Namespace> {
  return apiFetch<Namespace>("/api/namespaces", {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(data),
  })
}

export async function updateNamespace(
  token: string,
  id: string,
  data: { displayName: string; description: string; isPublic: boolean }
): Promise<Namespace> {
  return apiFetch<Namespace>(`/api/namespaces/${id}`, {
    method: "PUT",
    headers: authHeaders(token),
    body: JSON.stringify(data),
  })
}

export async function deleteNamespace(
  token: string,
  id: string
): Promise<void> {
  return apiFetch<void>(`/api/namespaces/${id}`, {
    method: "DELETE",
    headers: authHeaders(token),
  })
}

export async function getNamespaceBySlug(
  token: string,
  slug: string
): Promise<Namespace> {
  return apiFetch<Namespace>(`/api/namespaces/${slug}`, {
    headers: authHeaders(token),
  })
}

// Memories
export async function getMemories(
  token: string,
  namespaceId: string,
  params?: {
    page?: number
    pageSize?: number
    agentId?: string
    since?: string
  }
): Promise<PagedResult<Memory>> {
  const q = new URLSearchParams()
  if (params?.page) q.set("page", String(params.page))
  if (params?.pageSize) q.set("pageSize", String(params.pageSize))
  if (params?.agentId) q.set("agentId", params.agentId)
  if (params?.since) q.set("since", params.since)
  const qs = q.toString() ? `?${q.toString()}` : ""
  return apiFetch<PagedResult<Memory>>(
    `/api/namespaces/${namespaceId}/memories${qs}`,
    { headers: authHeaders(token) }
  )
}

export async function getMemoryById(
  token: string,
  namespaceId: string,
  memoryId: string
): Promise<Memory> {
  return apiFetch<Memory>(`/api/namespaces/${namespaceId}/memories/${memoryId}`, {
    headers: authHeaders(token),
  })
}

export async function searchMemories(
  token: string,
  namespaceId: string,
  q: string,
  topK = 10
): Promise<Memory[]> {
  return apiFetch<Memory[]>(
    `/api/namespaces/${namespaceId}/memories/search?q=${encodeURIComponent(q)}&topK=${topK}`,
    { headers: authHeaders(token) }
  )
}

export async function createMemory(
  token: string,
  namespaceId: string,
  data: {
    content: string
    type: number
    visibility: number
    source?: string
    expiresAt?: string
  }
): Promise<Memory> {
  return apiFetch<Memory>(`/api/namespaces/${namespaceId}/memories`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(data),
  })
}

export async function deleteMemory(
  token: string,
  namespaceId: string,
  memoryId: string
): Promise<void> {
  return apiFetch<void>(
    `/api/namespaces/${namespaceId}/memories/${memoryId}`,
    {
      method: "DELETE",
      headers: authHeaders(token),
    }
  )
}

export async function getMemoryAccessLogs(
  token: string,
  namespaceId: string,
  params?: {
    page?: number
    pageSize?: number
    agentId?: string
    memoryId?: string
    operation?: number
    since?: string
    until?: string
  }
): Promise<PagedResult<MemoryAccessLog>> {
  const q = new URLSearchParams()
  if (params?.page) q.set("page", String(params.page))
  if (params?.pageSize) q.set("pageSize", String(params.pageSize))
  if (params?.agentId) q.set("agentId", params.agentId)
  if (params?.memoryId) q.set("memoryId", params.memoryId)
  if (params?.operation !== undefined) q.set("operation", String(params.operation))
  if (params?.since) q.set("since", params.since)
  if (params?.until) q.set("until", params.until)
  const qs = q.toString() ? `?${q.toString()}` : ""
  return apiFetch<PagedResult<MemoryAccessLog>>(
    `/api/namespaces/${namespaceId}/memories/access-logs${qs}`,
    { headers: authHeaders(token) }
  )
}

// Agents
export async function getAgents(
  token: string,
  namespaceId: string
): Promise<Agent[]> {
  return apiFetch<Agent[]>(`/api/namespaces/${namespaceId}/agents`, {
    headers: authHeaders(token),
  })
}

export async function getAllAgents(
  token: string
): Promise<Agent[]> {
  return apiFetch<Agent[]>(`/api/agents`, {
    headers: authHeaders(token),
  })
}

export async function createAgent(
  token: string,
  namespaceId: string,
  data: { namespaceId: string; name: string; description: string; requesterId: string }
): Promise<Agent> {
  return apiFetch<Agent>(`/api/namespaces/${namespaceId}/agents`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ name: data.name, description: data.description }),
  })
}

export async function addAgentToNamespace(
  token: string,
  agentId: string,
  namespaceId: string,
  permissions: number = 3 // ReadWrite default
): Promise<Agent> {
  return apiFetch<Agent>(`/api/agents/${agentId}/namespaces/${namespaceId}`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ permissions }),
  })
}

export async function updateAgentPermissions(
  token: string,
  agentId: string,
  namespaceId: string,
  permissions: number
): Promise<Agent> {
  return apiFetch<Agent>(`/api/agents/${agentId}/namespaces/${namespaceId}/permissions`, {
    method: "PUT",
    headers: authHeaders(token),
    body: JSON.stringify({ permissions }),
  })
}

export async function removeAgentFromNamespace(
  token: string,
  agentId: string,
  namespaceId: string
): Promise<void> {
  return apiFetch<void>(`/api/agents/${agentId}/namespaces/${namespaceId}`, {
    method: "DELETE",
    headers: authHeaders(token),
  })
}

export async function deleteAgent(
  token: string,
  _namespaceId: string,
  agentId: string
): Promise<void> {
  return apiFetch<void>(`/api/agents/${agentId}`, {
    method: "DELETE",
    headers: authHeaders(token),
  })
}

export async function rotateAgentKey(
  token: string,
  _namespaceId: string,
  agentId: string
): Promise<{ apiKey: string }> {
  return apiFetch<{ apiKey: string }>(
    `/api/agents/${agentId}/rotate-key`,
    {
      method: "POST",
      headers: authHeaders(token),
    }
  )
}

// Agent Skills
export async function getAgentSkills(
  token: string,
  agentId: string,
  category?: string
): Promise<AgentSkill[]> {
  const q = category ? `?category=${encodeURIComponent(category)}` : ""
  return apiFetch<AgentSkill[]>(`/api/agents/${agentId}/skills${q}`, {
    headers: authHeaders(token),
  })
}

export async function createAgentSkill(
  token: string,
  agentId: string,
  data: { name: string; content: string; description?: string; category?: string }
): Promise<AgentSkill> {
  return apiFetch<AgentSkill>(`/api/agents/${agentId}/skills`, {
    method: "POST",
    headers: { ...authHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
}

export async function updateAgentSkill(
  token: string,
  agentId: string,
  skillId: string,
  data: { name: string; content: string; description?: string; category?: string }
): Promise<AgentSkill> {
  return apiFetch<AgentSkill>(`/api/agents/${agentId}/skills/${skillId}`, {
    method: "PUT",
    headers: { ...authHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
}

export async function deleteAgentSkill(
  token: string,
  agentId: string,
  skillId: string
): Promise<void> {
  return apiFetch<void>(`/api/agents/${agentId}/skills/${skillId}`, {
    method: "DELETE",
    headers: authHeaders(token),
  })
}

// Users
export async function createUser(
  token: string,
  data: { email: string; password: string; firstName: string; lastName: string }
): Promise<void> {
  return apiFetch<void>("/api/auth/register", {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(data),
  })
}

export async function getUsers(
  token: string
): Promise<AppUser[]> {
  return apiFetch<AppUser[]>("/api/users", {
    headers: authHeaders(token),
  })
}

export async function lookupUserByEmail(
  token: string,
  email: string
): Promise<{ id: string; email: string; fullName: string }> {
  return apiFetch<{ id: string; email: string; fullName: string }>(
    `/api/users/lookup?email=${encodeURIComponent(email)}`,
    { headers: authHeaders(token) }
  )
}

export async function getUserById(token: string, id: string): Promise<AppUser> {
  return apiFetch<AppUser>(`/api/users/${id}`, { headers: authHeaders(token) })
}

export async function updateUser(
  token: string,
  id: string,
  data: { firstName: string; lastName: string; email: string }
): Promise<AppUser> {
  return apiFetch<AppUser>(`/api/users/${id}`, {
    method: "PUT",
    headers: authHeaders(token),
    body: JSON.stringify(data),
  })
}

export async function deleteUser(token: string, id: string): Promise<void> {
  return apiFetch<void>(`/api/users/${id}`, {
    method: "DELETE",
    headers: authHeaders(token),
  })
}

export async function resetUserPassword(
  token: string,
  id: string,
  newPassword: string
): Promise<void> {
  return apiFetch<void>(`/api/users/${id}/reset-password`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ newPassword }),
  })
}

export async function assignUserRole(
  token: string,
  id: string,
  role: string
): Promise<void> {
  return apiFetch<void>(`/api/users/${id}/roles`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ role }),
  })
}

export async function removeUserRole(
  token: string,
  id: string,
  role: string
): Promise<void> {
  return apiFetch<void>(`/api/users/${id}/roles/${role}`, {
    method: "DELETE",
    headers: authHeaders(token),
  })
}

// Members
export async function getMembers(
  token: string,
  namespaceId: string
): Promise<Member[]> {
  return apiFetch<Member[]>(`/api/namespaces/${namespaceId}/members`, {
    headers: authHeaders(token),
  })
}

export async function addMember(
  token: string,
  namespaceId: string,
  userId: string,
  role: number
): Promise<Member> {
  return apiFetch<Member>(`/api/namespaces/${namespaceId}/members`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ userId, role: Number(role) }),
  })
}

export async function updateMemberRole(
  token: string,
  namespaceId: string,
  memberId: string,
  role: number
): Promise<void> {
  return apiFetch<void>(
    `/api/namespaces/${namespaceId}/members/${memberId}`,
    {
      method: "PUT",
      headers: authHeaders(token),
      body: JSON.stringify({ role }),
    }
  )
}

export async function removeMember(
  token: string,
  namespaceId: string,
  memberId: string
): Promise<void> {
  return apiFetch<void>(
    `/api/namespaces/${namespaceId}/members/${memberId}`,
    {
      method: "DELETE",
      headers: authHeaders(token),
    }
  )
}

// Secrets
export async function getSecrets(
  token: string,
  namespaceId: string
): Promise<Secret[]> {
  return apiFetch<Secret[]>(`/api/namespaces/${namespaceId}/secrets`, {
    headers: authHeaders(token),
  })
}

export async function createSecret(
  token: string,
  namespaceId: string,
  data: { name: string; value: string; description?: string }
): Promise<Secret> {
  return apiFetch<Secret>(`/api/namespaces/${namespaceId}/secrets`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(data),
  })
}

export async function updateSecret(
  token: string,
  namespaceId: string,
  secretId: string,
  data: { name: string; value: string; description?: string }
): Promise<Secret> {
  return apiFetch<Secret>(`/api/namespaces/${namespaceId}/secrets/${secretId}`, {
    method: "PUT",
    headers: authHeaders(token),
    body: JSON.stringify(data),
  })
}

export async function revealSecret(
  token: string,
  namespaceId: string,
  secretId: string
): Promise<SecretReveal> {
  return apiFetch<SecretReveal>(
    `/api/namespaces/${namespaceId}/secrets/${secretId}/reveal`,
    {
      method: "POST",
      headers: authHeaders(token),
    }
  )
}

export async function deleteSecret(
  token: string,
  namespaceId: string,
  secretId: string
): Promise<void> {
  return apiFetch<void>(`/api/namespaces/${namespaceId}/secrets/${secretId}`, {
    method: "DELETE",
    headers: authHeaders(token),
  })
}

// ─── Organizations ────────────────────────────────────────────────────────────
export async function getOrganizations(token: string): Promise<Organization[]> {
  return apiFetch<Organization[]>("/api/organizations", { headers: authHeaders(token) })
}

export async function createOrganization(
  token: string,
  data: { slug: string; displayName: string; description?: string }
): Promise<Organization> {
  return apiFetch<Organization>("/api/organizations", {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(data),
  })
}

export async function updateOrganization(
  token: string,
  id: string,
  data: { displayName: string; description?: string }
): Promise<Organization> {
  return apiFetch<Organization>(`/api/organizations/${id}`, {
    method: "PUT",
    headers: authHeaders(token),
    body: JSON.stringify(data),
  })
}

export async function deleteOrganization(token: string, id: string): Promise<void> {
  return apiFetch<void>(`/api/organizations/${id}`, {
    method: "DELETE",
    headers: authHeaders(token),
  })
}

export async function getOrgMembers(token: string, orgId: string): Promise<OrgMember[]> {
  return apiFetch<OrgMember[]>(`/api/organizations/${orgId}/members`, { headers: authHeaders(token) })
}

export async function addOrgMember(
  token: string,
  orgId: string,
  data: { userId?: string; email?: string; role: OrgRole }
): Promise<void> {
  return apiFetch<void>(`/api/organizations/${orgId}/members`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ userId: data.userId ?? "00000000-0000-0000-0000-000000000000", email: data.email, role: data.role }),
  })
}

export async function updateOrgMemberRole(
  token: string,
  orgId: string,
  userId: string,
  role: OrgRole
): Promise<void> {
  return apiFetch<void>(`/api/organizations/${orgId}/members/${userId}`, {
    method: "PUT",
    headers: authHeaders(token),
    body: JSON.stringify({ role }),
  })
}

export async function removeOrgMember(token: string, orgId: string, userId: string): Promise<void> {
  return apiFetch<void>(`/api/organizations/${orgId}/members/${userId}`, {
    method: "DELETE",
    headers: authHeaders(token),
  })
}

export async function getOrgNamespaces(token: string, orgId: string): Promise<OrgNamespace[]> {
  return apiFetch<OrgNamespace[]>(`/api/organizations/${orgId}/namespaces`, { headers: authHeaders(token) })
}

export async function attachNamespaceToOrg(token: string, orgId: string, namespaceId: string): Promise<void> {
  return apiFetch<void>(`/api/organizations/${orgId}/namespaces/${namespaceId}`, {
    method: "POST",
    headers: authHeaders(token),
  })
}

export async function detachNamespaceFromOrg(token: string, orgId: string, namespaceId: string): Promise<void> {
  return apiFetch<void>(`/api/organizations/${orgId}/namespaces/${namespaceId}`, {
    method: "DELETE",
    headers: authHeaders(token),
  })
}
