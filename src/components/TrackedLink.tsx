"use client";

import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from "react";
import { track } from "@vercel/analytics";

type TrackedLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  children: ReactNode;
  eventName: string;
  eventProperties: Record<string, string | number | boolean>;
};

export default function TrackedLink({ children, eventName, eventProperties, onClick, ...props }: TrackedLinkProps) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (!event.defaultPrevented) track(eventName, eventProperties);
  }

  return <a {...props} onClick={handleClick}>{children}</a>;
}
