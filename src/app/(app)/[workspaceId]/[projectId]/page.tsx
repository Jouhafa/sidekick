export default function ProjectPage({
  params,
}: {
  params: { workspaceId: string; projectId: string }
}) {
  return (
    <div className="flex h-full items-center justify-center">
      <p className="text-gray-500 text-sm">
        Chat, tasks, notes, and goals coming in Phase 3+.
      </p>
    </div>
  )
}
