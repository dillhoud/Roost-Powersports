"use client";

import { startTransition, type FormEvent } from "react";

/**
 * React 19 clears a form after its action runs — fine for a one-line search, painful when a
 * dealer's 20-field form comes back with one error. Use as the form's onSubmit (keep the
 * `action` prop too, so it still works without JavaScript):
 *
 *   <form action={action} onSubmit={keepForm(action)}>
 */
export function keepForm(action: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => action(fd));
  };
}
