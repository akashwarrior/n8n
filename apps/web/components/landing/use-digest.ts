import { useEffect, useState } from "react"

export type Digest = ReturnType<typeof useDigest>

export function useDigest(revision = 0) {
  const [step, setStep] = useState(-1)
  const [empty, setEmpty] = useState(false)
  const [selected, select] = useState(0)
  const [logs, setLogs] = useState(false)
  const [runs, setRuns] = useState<boolean[]>([])
  const [previousRevision, setRevision] = useState(revision)
  const running = step >= 0 && step < 4
  const done = step === 4
  const last = empty ? 4 : 3

  // Reset the sample on replay, keeping the inspection and run history.
  if (previousRevision !== revision) {
    setRevision(revision)
    setStep(-1)
    setEmpty(false)
  }

  useEffect(() => {
    if (!running) return
    const timer = setTimeout(() => {
      if (step === 3) setRuns((previous) => [...previous, empty])
      setStep(step + 1)
    }, 780)
    return () => clearTimeout(timer)
  }, [running, step, empty])

  function inspect(index: number) {
    setLogs(false)
    select(index)
  }

  function run() {
    inspect(last)
    setStep(0)
  }

  function changeSample(noOrders: boolean) {
    setEmpty(noOrders)
    setStep(-1)
    inspect(1)
  }

  function showRun(noOrders: boolean) {
    setEmpty(noOrders)
    setStep(4)
    inspect(noOrders ? 4 : 3)
  }

  return {
    step,
    empty,
    done,
    running,
    logs,
    setLogs,
    runs,
    run,
    active: running ? (step === 3 ? last : step) : selected,
    inspect,
    changeSample,
    showRun,
  }
}
