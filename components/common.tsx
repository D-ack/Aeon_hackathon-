"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { CircleAlertIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { setLowData } from "@/app/actions/auth";

export type ActionState = { error?: string; ok?: string } | undefined;

export function SubmitButton({
  children,
  pendingText = "Working…",
  className,
  variant,
  size,
}: {
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className={className} variant={variant} size={size}>
      {pending ? (
        <>
          <Loader2Icon className="animate-spin" />
          {pendingText}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

/** Inline error + success toast for a server-action result. */
export function FormMessage({ state, inlineOk = false }: { state?: ActionState; inlineOk?: boolean }) {
  const last = useRef<ActionState>(undefined);
  useEffect(() => {
    if (state && state !== last.current) {
      last.current = state;
      if (state.ok) toast.success(state.ok);
    }
  }, [state]);
  if (state?.error)
    return (
      <p className="animate-rise flex items-start gap-2 rounded-xl bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
        <CircleAlertIcon className="mt-0.5 size-4 shrink-0" />
        {state.error}
      </p>
    );
  if (inlineOk && state?.ok)
    return <p className="animate-rise rounded-xl bg-primary/10 px-3 py-2.5 text-sm text-primary">{state.ok}</p>;
  return null;
}

export function Illustration({
  name,
  alt = "",
  className,
  priority,
}: {
  name: string;
  alt?: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={`/illustrations/${name}.svg`}
      alt={alt}
      width={320}
      height={220}
      priority={priority}
      unoptimized
      className={cn("heavy pointer-events-none h-auto select-none", className)}
    />
  );
}

export function LowDataToggle({ initial, className }: { initial: boolean; className?: string }) {
  const [on, setOn] = useState(initial);
  const [, start] = useTransition();
  const router = useRouter();
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Label htmlFor="lowdata" className="cursor-pointer text-xs font-semibold">
        Low data
      </Label>
      <Switch
        id="lowdata"
        checked={on}
        onCheckedChange={(next) => {
          setOn(next);
          document.documentElement.classList.toggle("low-data", next);
          toast(next ? "Low-data mode on" : "Low-data mode off", {
            description: next ? "Illustrations and heavy charts are hidden." : undefined,
          });
          start(async () => {
            await setLowData(next);
            router.refresh();
          });
        }}
      />
    </div>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground md:text-base">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** Full-screen overlay rendered into <body> (escapes transformed/animated ancestors). */
export function Overlay({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] grid place-items-center bg-background/85 p-6 backdrop-blur-sm">{children}</div>,
    document.body
  );
}
