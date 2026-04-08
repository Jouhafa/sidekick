export function TaskBoardSkeleton() {
  const columns = ['cooking', 'shipping', 'shipped']

  return (
    <div className="flex gap-4 h-full overflow-x-auto">
      {columns.map((col) => (
        <div
          key={col}
          className="flex-1 min-w-[240px] bg-gray-900 rounded-xl p-3 flex flex-col border border-gray-800/60"
        >
          <div className="h-4 w-20 bg-gray-800 animate-pulse rounded mb-3" />
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-gray-800 animate-pulse rounded-xl h-20 w-full mb-2" />
          ))}
        </div>
      ))}
    </div>
  )
}
