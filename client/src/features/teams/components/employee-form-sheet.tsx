import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { X } from "lucide-react";
import { z } from "zod";
import {
  AI_PROVIDERS,
  AI_PROVIDER_LABELS,
  aiProviderSchema,
  type Employee,
} from "@workforce/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  formatModelSize,
  useProviderModels,
  useProviders,
} from "@/features/providers/api";
import { useCreateEmployee, useUpdateEmployee } from "../api";

/**
 * Client-side form schema. Mirrors the shared createEmployeeSchema (minus
 * teamId) with friendlier validation messages; the server re-validates
 * against the shared contract.
 */
const employeeFormSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  role: z.string().min(1, "Role is required").max(100),
  responsibilities: z.string().max(2000),
  skills: z.array(z.string().min(1).max(50)),
  systemPrompt: z.string().max(10_000),
  provider: aiProviderSchema,
  model: z.string().max(200),
  temperature: z.number().min(0).max(2),
  enabled: z.boolean(),
});

type EmployeeFormValues = z.infer<typeof employeeFormSchema>;

const emptyValues: EmployeeFormValues = {
  name: "",
  role: "",
  responsibilities: "",
  skills: [],
  systemPrompt: "",
  provider: "ollama",
  model: "",
  temperature: 0.7,
  enabled: true,
};

function valuesFromEmployee(employee: Employee): EmployeeFormValues {
  return {
    name: employee.name,
    role: employee.role,
    responsibilities: employee.responsibilities,
    skills: employee.skills,
    systemPrompt: employee.systemPrompt,
    provider: employee.provider,
    model: employee.model,
    temperature: employee.temperature,
    enabled: employee.enabled,
  };
}

export function EmployeeFormSheet({
  open,
  onOpenChange,
  teamId,
  employee,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  teamId: string;
  /** When provided the sheet edits this employee, otherwise it creates one. */
  employee?: Employee;
}) {
  const createEmployee = useCreateEmployee();
  const updateEmployee = useUpdateEmployee();
  const isEditing = employee !== undefined;

  const form = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeFormSchema),
    defaultValues: emptyValues,
  });

  useEffect(() => {
    if (open) {
      form.reset(employee ? valuesFromEmployee(employee) : emptyValues);
    }
  }, [open, employee, form]);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      if (isEditing) {
        await updateEmployee.mutateAsync({ id: employee.id, input: values });
        toast.success(`${values.name} updated`);
      } else {
        await createEmployee.mutateAsync({ ...values, teamId });
        toast.success(`${values.name} joined the team`);
      }
      onOpenChange(false);
    } catch {
      // Handled by the global mutation error toast.
    }
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{isEditing ? `Edit ${employee.name}` : "New AI employee"}</SheetTitle>
          <SheetDescription>
            {isEditing
              ? "Update this employee's profile and AI settings."
              : "Define who this employee is and which AI model powers them."}
          </SheetDescription>
        </SheetHeader>

        <Form {...form}>
          <form onSubmit={onSubmit} className="flex flex-1 flex-col">
            <div className="flex-1 space-y-5 px-4 pb-4">
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Sarah" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Role</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. UI/UX Designer" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="responsibilities"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Responsibilities</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="What is this employee responsible for?"
                        rows={2}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="skills"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Skills</FormLabel>
                    <FormControl>
                      <SkillsInput value={field.value} onChange={field.onChange} />
                    </FormControl>
                    <FormDescription>
                      Press Enter or comma to add a skill.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="systemPrompt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>System prompt</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="You are Sarah, a senior UI/UX designer. You…"
                        rows={4}
                        className="font-mono text-xs"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Sets the employee's personality and expertise for every task.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="provider"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>AI provider</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {AI_PROVIDERS.map((provider) => (
                            <SelectItem key={provider} value={provider}>
                              {AI_PROVIDER_LABELS[provider]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="model"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Model</FormLabel>
                      <ModelField
                        provider={form.watch("provider")}
                        value={field.value}
                        onChange={field.onChange}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="temperature"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between">
                      <FormLabel>Temperature</FormLabel>
                      <span className="text-sm tabular-nums text-muted-foreground">
                        {field.value.toFixed(1)}
                      </span>
                    </div>
                    <FormControl>
                      <Slider
                        min={0}
                        max={2}
                        step={0.1}
                        value={[field.value]}
                        onValueChange={([value]) => field.onChange(value)}
                      />
                    </FormControl>
                    <FormDescription>
                      Lower is more focused, higher is more creative.
                    </FormDescription>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="enabled"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border p-3">
                    <div>
                      <FormLabel>Enabled</FormLabel>
                      <FormDescription>
                        Disabled employees don't participate in tasks.
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <SheetFooter className="flex-row justify-end gap-2 border-t">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {isEditing ? "Save changes" : "Add employee"}
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}

const MODEL_PLACEHOLDERS: Record<EmployeeFormValues["provider"], string> = {
  ollama: "e.g. llama3.1",
  openai: "e.g. gpt-4o",
  anthropic: "e.g. claude-sonnet-4-5",
  google: "e.g. gemini-2.5-flash",
  openrouter: "e.g. anthropic/claude-sonnet-4.5",
  deepseek: "e.g. deepseek-chat",
};

/**
 * Model picker: a select of detected models when the provider is configured
 * and reachable; falls back to a free-text input otherwise.
 */
function ModelField({
  provider,
  value,
  onChange,
}: {
  provider: EmployeeFormValues["provider"];
  value: string;
  onChange: (model: string) => void;
}) {
  const providers = useProviders();
  const available =
    providers.data?.find((p) => p.id === provider)?.available ?? false;
  const models = useProviderModels(provider, { enabled: available });

  if (available && models.data && models.data.length > 0) {
    // Keep a previously assigned model selectable even if it was removed.
    const options = models.data.some((m) => m.id === value) || !value
      ? models.data
      : [{ id: value, name: value, provider }, ...models.data];

    return (
      <Select value={value || undefined} onValueChange={onChange}>
        <FormControl>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Choose a model" />
          </SelectTrigger>
        </FormControl>
        <SelectContent>
          {options.map((model) => (
            <SelectItem key={model.id} value={model.id}>
              <span className="font-mono text-sm">{model.id}</span>
              {formatModelSize(model.sizeBytes) && (
                <span className="text-xs text-muted-foreground">
                  {formatModelSize(model.sizeBytes)}
                </span>
              )}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  return (
    <>
      <FormControl>
        <Input
          placeholder={MODEL_PLACEHOLDERS[provider]}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </FormControl>
      {!available && providers.data && (
        <FormDescription>
          {provider === "ollama"
            ? "Ollama isn't reachable — type a model name or check Settings."
            : "No API key configured — add one in Settings to list models."}
        </FormDescription>
      )}
    </>
  );
}

function SkillsInput({
  value,
  onChange,
}: {
  value: string[];
  onChange: (skills: string[]) => void;
}) {
  const [draft, setDraft] = useState("");

  const addSkill = () => {
    const skill = draft.trim();
    if (skill && !value.includes(skill)) {
      onChange([...value, skill]);
    }
    setDraft("");
  };

  return (
    <div className="space-y-2">
      <Input
        value={draft}
        placeholder="e.g. Figma, wireframing…"
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            addSkill();
          } else if (e.key === "Backspace" && draft === "" && value.length > 0) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={addSkill}
      />
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((skill) => (
            <Badge key={skill} variant="secondary" className="gap-1 pr-1">
              {skill}
              <button
                type="button"
                className="rounded-full p-0.5 hover:bg-muted-foreground/20"
                onClick={() => onChange(value.filter((s) => s !== skill))}
              >
                <X className="size-3" />
                <span className="sr-only">Remove {skill}</span>
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
