"use client";

import { useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/server/form";

type Action = (state: ActionState, fd: FormData) => Promise<ActionState>;

/** Form wrapper that shows validation errors / success messages returned by a server action. */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnSuccess && state?.message && !state.error) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} action={formAction} className={className} aria-busy={pending}>
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      {state?.error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      {state?.message && !state.error && (
        <p role="status" className="mt-2 text-sm text-green-700">
          {state.message}
        </p>
      )}
    </form>
  );
}
