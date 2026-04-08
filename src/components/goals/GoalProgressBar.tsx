interface GoalProgressBarProps {
  completed: number
  total: number
}

export function GoalProgressBar({ completed, total }: GoalProgressBarProps) {
  const pct = total === 0 ? 0 : Math.round((completed / total) * 100)
  const isComplete = total > 0 && pct === 100

  return (
    <div>
      <div
        className="w-full bg-gray-700 rounded-full h-2"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={
            'rounded-full h-2 transition-all duration-300 ' +
            (isComplete ? 'bg-green-500' : 'bg-violet-500')
          }
          style={{ width: `${pct}%` }}
        />
      </div>
      {total === 0 && (
        <p className="text-xs text-gray-500 mt-1">Link tasks to track progress</p>
      )}
    </div>
  )
}
