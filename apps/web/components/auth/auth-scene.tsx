"use client"

import type { ReactNode } from "react"

/** The sign-in page; the characters above the form follow the pointer. */
export function AuthScene({ children }: { children: ReactNode }) {
  return (
    <main
      className="group/auth relative grid min-h-svh place-items-center bg-surface px-6 pt-22 pb-12 sm:pb-22"
      onPointerMove={(event) => {
        const box = event.currentTarget.getBoundingClientRect()
        const style = event.currentTarget.style
        style.setProperty(
          "--eye-x",
          `${((event.clientX - box.left) / box.width - 0.5) * 7}px`
        )
        style.setProperty(
          "--eye-y",
          `${((event.clientY - box.top) / box.height - 0.36) * 5}px`
        )
      }}
    >
      {children}
    </main>
  )
}
