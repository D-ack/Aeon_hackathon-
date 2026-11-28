"use client";
import { useActionState, useState } from "react";
import { saveProfile } from "@/app/actions/profile";
import { FACULTIES, INSTITUTIONS, LEVELS, OTHER, SESSIONS } from "@/lib/institutions";
import { FormMessage, SubmitButton } from "@/components/common";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** shadcn Select with an "Other (type it)" option that reveals a text box. Posts as a normal form field. */
function SelectOther({
  name,
  label,
  options,
  defaultValue,
  onChange,
}: {
  name: string;
  label: string;
  options: string[];
  defaultValue?: string | null;
  onChange?: (v: string) => void;
}) {
  const initialIsOther = !!defaultValue && !options.includes(defaultValue);
  const [value, setValue] = useState(initialIsOther ? OTHER : defaultValue ?? "");
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      {/* own hidden input: Radix's built-in form select can post a stale value */}
      <input type="hidden" name={name} value={value} />
      <Select
        value={value}
        onValueChange={(v) => {
          setValue(v);
          onChange?.(v);
        }}
      >
        <SelectTrigger id={name} className="w-full">
          <SelectValue placeholder={`Choose ${label.toLowerCase()}`} />
        </SelectTrigger>
        <SelectContent position="popper" className="max-h-72">
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
          <SelectItem value={OTHER}>{OTHER}</SelectItem>
        </SelectContent>
      </Select>
      {value === OTHER && (
        <Input
          name={`${name}_other`}
          className="animate-rise"
          placeholder={`Type your ${label.toLowerCase()}`}
          defaultValue={initialIsOther ? defaultValue ?? "" : ""}
          required
          autoFocus
        />
      )}
    </div>
  );
}

type P = {
  name: string;
  institution: string | null;
  faculty: string | null;
  department: string | null;
  level: string | null;
  session: string | null;
};

export function ProfileForm({ user, mode }: { user: P; mode: "onboarding" | "edit" }) {
  const [state, action] = useActionState(saveProfile, undefined);
  const [faculty, setFaculty] = useState(user.faculty ?? "");
  const departments = FACULTIES[faculty] ?? Object.values(FACULTIES).flat();
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="mode" value={mode} />
      {mode === "edit" && (
        <div className="space-y-2">
          <Label htmlFor="name">Full name</Label>
          <Input id="name" name="name" defaultValue={user.name} />
        </div>
      )}
      <SelectOther name="institution" label="Institution" options={INSTITUTIONS} defaultValue={user.institution} />
      <div className="grid gap-4 md:grid-cols-2">
        <SelectOther name="faculty" label="Faculty" options={Object.keys(FACULTIES)} defaultValue={user.faculty} onChange={setFaculty} />
        <SelectOther key={faculty} name="department" label="Department" options={departments} defaultValue={user.department} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <SelectOther name="level" label="Level" options={LEVELS} defaultValue={user.level} />
        <SelectOther name="session" label="Session" options={SESSIONS} defaultValue={user.session ?? SESSIONS[0]} />
      </div>
      <FormMessage state={state} />
      <SubmitButton size="lg" className="w-full" pendingText="Saving…">
        {mode === "onboarding" ? "Continue →" : "Save profile"}
      </SubmitButton>
    </form>
  );
}
