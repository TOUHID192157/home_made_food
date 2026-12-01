import { createContext, useContext, useEffect, useState, type PropsWithChildren, type Dispatch, type SetStateAction } from 'react'
import type { WorkspaceData } from './workspaceData'
import { readWorkspaceData } from './workspaceData'

type WorkspaceContextValue = {
  data: WorkspaceData
  setData: Dispatch<SetStateAction<WorkspaceData>>
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null)

export function WorkspaceProvider({ userId, children }: PropsWithChildren<{ userId: string }>) {
  const storageKey = `home-made-food-workspace:${userId}`
  const [data, setData] = useState(() => readWorkspaceData(storageKey))

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data))
    } catch {
      // Portal actions remain available in this session if browser storage is disabled.
    }
  }, [data, storageKey])

  return <WorkspaceContext.Provider value={{ data, setData }}>{children}</WorkspaceContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useWorkspace() {
  const context = useContext(WorkspaceContext)
  if (!context) throw new Error('useWorkspace must be used inside WorkspaceProvider.')
  return context
}
