"use client"

import { useState } from "react"
import { useSession } from "next-auth/react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import {
  getAllAgents, getNamespaces, createAgent, createNamespace,
  addAgentToNamespace, removeAgentFromNamespace, deleteAgent,
  getAgentSkills, createAgentSkill, updateAgentSkill, deleteAgentSkill,
} from "@/lib/api"
import type { Agent, Namespace, AgentSkill } from "@/lib/types"
import { DataTable } from "@/components/data-table"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { CopyInput } from "@/components/copy-input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Trash2, Plus, Link, Unlink, KeyRound, BookOpen, Pencil, ChevronRight } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

// ── Skill form schema ─────────────────────────────────────────
const skillSchema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  content: z.string().min(1, "Content is required").max(50000),
  description: z.string().max(500).optional(),
  category: z.string().max(100).optional(),
})
type SkillForm = z.infer<typeof skillSchema>

const SKILL_CATEGORIES = ["instructions", "persona", "tools", "knowledge", "context", "other"]

// ── Skills panel (shown inside agent detail sheet) ────────────
function AgentSkillsPanel({ agent, token }: { agent: Agent; token: string }) {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [skillFormOpen, setSkillFormOpen] = useState(false)
  const [editingSkill, setEditingSkill] = useState<AgentSkill | null>(null)

  const { data: skills = [], isLoading } = useQuery({
    queryKey: ["agent-skills", agent.id],
    queryFn: () => getAgentSkills(token, agent.id),
    enabled: !!token,
  })

  const { register, handleSubmit, reset, setValue, formState: { errors, isSubmitting } } = useForm<SkillForm>({
    resolver: zodResolver(skillSchema),
  })

  const openCreate = () => {
    setEditingSkill(null)
    reset({ name: "", content: "", description: "", category: "" })
    setSkillFormOpen(true)
  }

  const openEdit = (skill: AgentSkill) => {
    setEditingSkill(skill)
    reset({ name: skill.name, content: skill.content, description: skill.description ?? "", category: skill.category ?? "" })
    setSkillFormOpen(true)
  }

  const saveMutation = useMutation({
    mutationFn: (data: SkillForm) => {
      const payload = {
        name: data.name,
        content: data.content,
        description: data.description || undefined,
        category: data.category || undefined,
      }
      return editingSkill
        ? updateAgentSkill(token, agent.id, editingSkill.id, payload)
        : createAgentSkill(token, agent.id, payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agent-skills", agent.id] })
      toast({ title: editingSkill ? "Skill updated" : "Skill added" })
      setSkillFormOpen(false)
      setEditingSkill(null)
      reset()
    },
    onError: (err) => {
      toast({ title: "Failed to save skill", description: err instanceof Error ? err.message : "Unknown", variant: "destructive" })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (skillId: string) => deleteAgentSkill(token, agent.id, skillId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agent-skills", agent.id] })
      toast({ title: "Skill deleted" })
    },
    onError: (err) => {
      toast({ title: "Failed to delete skill", description: err instanceof Error ? err.message : "Unknown", variant: "destructive" })
    },
  })

  // Group by category
  const grouped = skills.reduce<Record<string, AgentSkill[]>>((acc, s) => {
    const key = s.category || "uncategorized"
    acc[key] = [...(acc[key] ?? []), s]
    return acc
  }, {})

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">Skills</span>
          <Badge variant="secondary">{skills.length}</Badge>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-3 w-3 mr-1" />Add Skill
        </Button>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Loading skills...</p>}

      {!isLoading && skills.length === 0 && (
        <p className="text-sm text-muted-foreground py-4 text-center border border-dashed rounded-lg">
          No skills yet. Add one to give this agent instructions, a persona, or tools config.
        </p>
      )}

      {Object.entries(grouped).map(([category, categorySkills]) => (
        <div key={category} className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{category}</p>
          {categorySkills.map((skill) => (
            <div key={skill.id} className="border rounded-lg p-3 space-y-1 bg-muted/20">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">{skill.name}</p>
                  {skill.description && (
                    <p className="text-xs text-muted-foreground">{skill.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(skill)}>
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <ConfirmDialog
                    title="Delete Skill"
                    description={`Delete skill "${skill.name}"?`}
                    onConfirm={() => deleteMutation.mutateAsync(skill.id)}
                    isLoading={deleteMutation.isPending}
                    trigger={
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive">
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    }
                  />
                </div>
              </div>
              <pre className="text-xs text-muted-foreground bg-background rounded p-2 max-h-24 overflow-auto whitespace-pre-wrap font-mono">
                {skill.content.length > 300 ? skill.content.slice(0, 300) + "…" : skill.content}
              </pre>
            </div>
          ))}
        </div>
      ))}

      {/* Add/Edit skill dialog */}
      <Dialog open={skillFormOpen} onOpenChange={(open) => { setSkillFormOpen(open); if (!open) { setEditingSkill(null); reset() } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingSkill ? "Edit Skill" : "Add Skill"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit((d) => saveMutation.mutate(d))} className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input placeholder="e.g. System Prompt" {...register("name")} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Category <span className="text-muted-foreground">(optional)</span></Label>
                <Select
                  defaultValue={editingSkill?.category ?? ""}
                  onValueChange={(v) => setValue("category", (!v || v === "none") ? undefined : v)}
                >
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {SKILL_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Description <span className="text-muted-foreground">(optional)</span></Label>
                <Input placeholder="Short summary" {...register("description")} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Content</Label>
              <Textarea rows={8} placeholder="Skill text, instructions, config..." {...register("content")} className="font-mono text-sm" />
              {errors.content && <p className="text-xs text-destructive">{errors.content.message}</p>}
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting || saveMutation.isPending}>
              {saveMutation.isPending ? "Saving..." : editingSkill ? "Update Skill" : "Add Skill"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────
export default function AgentsPage() {
  const { data: session } = useSession()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [assignAgent, setAssignAgent] = useState<Agent | null>(null)
  const [selectedNs, setSelectedNs] = useState("")
  const [createOpen, setCreateOpen] = useState(false)
  const [detailAgent, setDetailAgent] = useState<Agent | null>(null)
  const [newAgentKey, setNewAgentKey] = useState<{ name: string; apiKey: string; namespaceSlug: string } | null>(null)

  const token = session?.accessToken ?? ""

  const createSchema = z.object({
    name: z.string().min(1, "Name is required").max(100),
    description: z.string().max(500).optional(),
  })
  type CreateForm = z.infer<typeof createSchema>

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<CreateForm>({
    resolver: zodResolver(createSchema),
  })

  const { data: agents = [], isLoading } = useQuery({
    queryKey: ["agents-all"],
    queryFn: () => getAllAgents(token),
    enabled: !!token,
  })

  const { data: namespacesData } = useQuery({
    queryKey: ["namespaces"],
    queryFn: () => getNamespaces(token),
    enabled: !!token,
  })
  const namespaces: Namespace[] = namespacesData?.items ?? []

  const assignMutation = useMutation({
    mutationFn: ({ agentId, nsId }: { agentId: string; nsId: string }) =>
      addAgentToNamespace(token, agentId, nsId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agents-all"] })
      toast({ title: "Agent assigned to namespace" })
      setAssignAgent(null)
      setSelectedNs("")
    },
    onError: (err) => {
      toast({ title: "Failed to assign", description: err instanceof Error ? err.message : "Unknown", variant: "destructive" })
    },
  })

  const unassignMutation = useMutation({
    mutationFn: ({ agentId, nsId }: { agentId: string; nsId: string }) =>
      removeAgentFromNamespace(token, agentId, nsId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agents-all"] })
      toast({ title: "Agent removed from namespace" })
    },
    onError: (err) => {
      toast({ title: "Failed to remove", description: err instanceof Error ? err.message : "Unknown", variant: "destructive" })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (agentId: string) => deleteAgent(token, "", agentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["agents-all"] })
      if (detailAgent?.id === deleteMutation.variables) setDetailAgent(null)
      toast({ title: "Agent deleted" })
    },
    onError: (err) => {
      toast({ title: "Failed to delete", description: err instanceof Error ? err.message : "Unknown", variant: "destructive" })
    },
  })

  const createMutation = useMutation({
    mutationFn: async (data: CreateForm) => {
      const slug = "agent-" + data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
      const ns = await createNamespace(token, {
        slug,
        displayName: data.name,
        description: `${data.name} private agent memory namespace`,
        isPublic: false,
        ownerId: (session?.userId ?? "") as string,
      })
      const agent = await createAgent(token, ns.id, {
        namespaceId: ns.id,
        name: data.name,
        description: data.description ?? "",
        requesterId: "",
      })
      return { agent, ns }
    },
    onSuccess: ({ agent, ns }) => {
      queryClient.invalidateQueries({ queryKey: ["agents-all"] })
      queryClient.invalidateQueries({ queryKey: ["namespaces"] })
      setCreateOpen(false)
      reset()
      setNewAgentKey({ name: agent.name, apiKey: agent.apiKey ?? "", namespaceSlug: ns.slug })
      toast({ title: "Agent created" })
    },
    onError: (err) => {
      toast({ title: "Failed to create agent", description: err instanceof Error ? err.message : "Unknown", variant: "destructive" })
    },
  })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const columns: any[] = [
    {
      accessorKey: "name",
      header: "Name",
      cell: ({ row }: { row: { original: Agent } }) => (
        <button
          className="font-medium text-primary hover:underline text-left"
          onClick={() => setDetailAgent(row.original)}
        >
          {row.original.name}
        </button>
      ),
    },
    {
      accessorKey: "description",
      header: "Description",
      cell: ({ row }: { row: { original: Agent } }) => (
        <span className="text-sm text-muted-foreground">{row.original.description || "—"}</span>
      ),
    },
    {
      accessorKey: "namespaceIds",
      header: "Namespaces",
      cell: ({ row }: { row: { original: Agent } }) => {
        const nsIds: string[] = row.original.namespaceIds ?? []
        if (nsIds.length === 0) return <span className="text-sm text-muted-foreground">None</span>
        return (
          <div className="flex flex-wrap gap-1">
            {nsIds.map((nsId) => {
              const ns = namespaces.find((n) => n.id === nsId)
              return (
                <Badge key={nsId} variant="secondary" className="flex items-center gap-1">
                  {ns?.slug ?? nsId.slice(0, 8)}
                  <button
                    className="ml-1 hover:text-destructive"
                    onClick={() => unassignMutation.mutate({ agentId: row.original.id, nsId })}
                    title="Remove from namespace"
                  >
                    <Unlink className="h-3 w-3" />
                  </button>
                </Badge>
              )
            })}
          </div>
        )
      },
    },
    {
      accessorKey: "createdAt",
      header: "Created",
      cell: ({ row }: { row: { original: Agent } }) =>
        new Date(row.original.createdAt).toLocaleDateString(),
    },
    {
      id: "actions",
      cell: ({ row }: { row: { original: Agent } }) => (
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setDetailAgent(row.original)}>
            <BookOpen className="h-4 w-4 mr-1" />Skills
          </Button>
          <Button variant="outline" size="sm" onClick={() => { setAssignAgent(row.original); setSelectedNs("") }}>
            <Link className="h-4 w-4 mr-1" />Assign
          </Button>
          <ConfirmDialog
            title="Delete Agent"
            description={`Delete agent "${row.original.name}"? This removes it from all namespaces.`}
            onConfirm={() => deleteMutation.mutateAsync(row.original.id)}
            isLoading={deleteMutation.isPending}
            trigger={
              <Button variant="destructive" size="sm"><Trash2 className="h-4 w-4" /></Button>
            }
          />
        </div>
      ),
    },
  ]

  const unassignedNamespaces = assignAgent
    ? namespaces.filter((ns) => !assignAgent.namespaceIds?.includes(ns.id))
    : []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Agents</h1>
          <p className="text-muted-foreground mt-1">All agents across your namespaces. Click an agent name to manage its skills.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />Create Agent
        </Button>
      </div>

      <DataTable columns={columns} data={agents} isLoading={isLoading} />

      {/* Agent detail sheet (skills) */}
      <Sheet open={!!detailAgent} onOpenChange={(open) => { if (!open) setDetailAgent(null) }}>
        <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
          {detailAgent && (
            <>
              <SheetHeader className="mb-4">
                <SheetTitle className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5" />
                  {detailAgent.name}
                </SheetTitle>
                {detailAgent.description && (
                  <p className="text-sm text-muted-foreground">{detailAgent.description}</p>
                )}
              </SheetHeader>
              <div className="space-y-1 mb-4">
                <Label className="text-xs text-muted-foreground">Agent ID</Label>
                <p className="font-mono text-xs">{detailAgent.id}</p>
              </div>
              <Separator className="my-4" />
              <AgentSkillsPanel agent={detailAgent} token={token} />
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* Create agent sheet */}
      <Sheet open={createOpen} onOpenChange={(open) => { setCreateOpen(open); if (!open) reset() }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Create Agent</SheetTitle>
          </SheetHeader>
          <p className="text-sm text-muted-foreground mt-2 mb-6">
            A private namespace will be automatically created and associated with the new agent.
          </p>
          <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input placeholder="e.g. my-agent" {...register("name")} />
              {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label>Description <span className="text-muted-foreground">(optional)</span></Label>
              <Textarea rows={3} placeholder="What does this agent do?" {...register("description")} />
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting || createMutation.isPending}>
              {createMutation.isPending ? "Creating..." : "Create Agent"}
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* API key reveal dialog */}
      <Dialog open={!!newAgentKey} onOpenChange={(open) => { if (!open) setNewAgentKey(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5" />
              Agent Created — Save Your API Key
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              This API key is only shown once. Copy it now and store it securely.
            </p>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Agent</Label>
              <p className="font-medium">{newAgentKey?.name}</p>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Private Namespace</Label>
              <p className="font-mono text-sm">{newAgentKey?.namespaceSlug}</p>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">API Key</Label>
              <CopyInput value={newAgentKey?.apiKey ?? ""} />
            </div>
            <Button className="w-full" onClick={() => setNewAgentKey(null)}>Done</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Assign to namespace dialog */}
      <Dialog open={!!assignAgent} onOpenChange={(open) => { if (!open) setAssignAgent(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign &ldquo;{assignAgent?.name}&rdquo; to a Namespace</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {unassignedNamespaces.length === 0 ? (
              <p className="text-sm text-muted-foreground">This agent is already in all your namespaces.</p>
            ) : (
              <>
                <div className="space-y-2">
                  <Label>Namespace</Label>
                  <Select value={selectedNs} onValueChange={(v: string | null) => setSelectedNs(v ?? "")}>
                    <SelectTrigger><SelectValue placeholder="Select a namespace..." /></SelectTrigger>
                    <SelectContent>
                      {unassignedNamespaces.map((ns) => (
                        <SelectItem key={ns.id} value={ns.id}>{ns.displayName} ({ns.slug})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  className="w-full"
                  disabled={!selectedNs || assignMutation.isPending}
                  onClick={() => assignAgent && assignMutation.mutate({ agentId: assignAgent.id, nsId: selectedNs })}
                >
                  {assignMutation.isPending ? "Assigning..." : "Assign to Namespace"}
                </Button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
