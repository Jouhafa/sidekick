import { createWorkspace } from '@/actions/workspace'

export default function OnboardingPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-950">
      <div className="w-full max-w-sm space-y-6 px-4">
        <div>
          <h1 className="text-2xl font-bold text-white">create your workspace</h1>
          <p className="mt-1 text-sm text-gray-400">
            a workspace holds all your projects and collaborators.
          </p>
        </div>
        <form action={createWorkspace} className="space-y-4">
          <input
            name="name"
            type="text"
            placeholder="my side project"
            required
            minLength={1}
            maxLength={100}
            className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
          <button
            type="submit"
            className="w-full px-4 py-2 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white rounded-md font-medium transition-all duration-200"
          >
            let's go →
          </button>
        </form>
      </div>
    </div>
  )
}
