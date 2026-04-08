import { TaskBoardSkeleton } from '@/components/tasks/TaskBoardSkeleton'

export default function Loading() {
  return (
    <div className="flex flex-col gap-4 h-full p-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
        {/* Chat placeholder */}
        <div className="bg-gray-900 rounded-xl animate-pulse" style={{ minHeight: '300px' }} />
        {/* TaskBoard skeleton */}
        <TaskBoardSkeleton />
      </div>
    </div>
  )
}
