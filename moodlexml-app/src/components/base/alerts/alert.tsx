"use client";

import { useState } from "react";
import { AlertCircle, X } from "@untitledui/icons";
import { AlertCardProps } from "@/types/alert.type";

function AlertCard({ alertConstants, state }: AlertCardProps) {
  const [isVisible, setIsVisible] = useState<boolean>(true);

  if (!isVisible) return null;

  return (
    <div className="relative flex flex-col gap-4 rounded-xl border border-primary bg-primary_alt p-4 shadow-xs md:flex-row">
      <div className="relative flex size-5 shrink-0 items-center justify-center text-fg-error-primary before:absolute before:size-7 before:rounded-full before:border-2 before:border-fg-error-primary/30 after:absolute after:size-9 after:rounded-full after:border-2 after:border-fg-error-primary/10">
        <AlertCircle className="z-10 size-5" aria-hidden="true" />
      </div>
      <div className="flex flex-1 flex-col gap-3 md:w-0">
        <div className="flex flex-col gap-1 overflow-auto">
          <p className="pr-8 text-sm font-semibold text-secondary md:pr-0">{alertConstants.title}</p>

          <p className="text-sm text-tertiary">{alertConstants.message ?? "There was a problem with that action. Please try again."}</p>
        </div>
        <div className="flex gap-3">
          <button type="button" onClick={() => setIsVisible(false)} className="rounded p-0! text-sm font-semibold text-tertiary hover:text-tertiary_hover">
            Dismiss
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setIsVisible(false)}
        aria-label="Dismiss"
        className="absolute top-2 right-2 flex size-9 cursor-pointer items-center justify-center rounded-lg p-2 text-fg-quaternary transition duration-100 ease-linear hover:bg-primary_hover hover:text-fg-quaternary_hover focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <X className="size-5 shrink-0" />
      </button>
    </div>
  );
}

export default AlertCard;
