"use client";

import { X, ChevronDown, Search, Check } from "lucide-react";
import React, {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  LabelHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
  useEffect,
  useState,
  useRef,
  useMemo,
  Children,
  isValidElement,
} from "react";

import { cn, formatStatusLabel } from "@/lib/utils";

export function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "outline";
  size?: "sm" | "md" | "icon";
}) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-md font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap shrink-0",
        size === "sm" && "h-7 px-2.5 text-xs",
        size === "md" && "h-9 px-3.5 text-sm",
        size === "icon" && "h-9 w-9",
        variant === "primary" && "bg-blue-600 text-white shadow-sm hover:bg-blue-700",
        variant === "secondary" && "bg-slate-100 text-slate-900 hover:bg-slate-200",
        variant === "ghost" && "text-slate-700 hover:bg-slate-100",
        variant === "outline" && "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50",
        variant === "danger" && "bg-rose-600 text-white hover:bg-rose-700",
        className,
      )}
      {...props}
    />
  );
}

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <section
      className={cn("rounded-lg border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.03]", className)}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("border-b border-slate-100 p-3", className)} {...props} />;
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-3", className)} {...props} />;
}

export function Badge({
  children,
  className,
  tone = "slate",
}: {
  children: ReactNode;
  className?: string;
  tone?: "slate" | "blue" | "green" | "amber" | "rose" | "violet";
}) {
  return (
    <span
      className={cn(
        "inline-flex min-h-6 h-auto items-center justify-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-normal shrink-0",
        tone === "slate" && "border-slate-200 bg-slate-50 text-slate-700",
        tone === "blue" && "border-blue-200 bg-blue-50 text-blue-700",
        tone === "green" && "border-emerald-200 bg-emerald-50 text-emerald-700",
        tone === "amber" && "border-sky-200 bg-sky-50 text-blue-800",
        tone === "rose" && "border-rose-200 bg-rose-50 text-rose-700",
        tone === "violet" && "border-violet-200 bg-violet-50 text-violet-700",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const displayStatus = formatStatusLabel(status);
  const normalized = displayStatus.toLowerCase();
  const tone =
    normalized.includes("active") ||
    normalized.includes("approved") ||
    normalized.includes("verified") ||
    normalized.includes("checked") ||
    normalized.includes("validated") ||
    normalized.includes("valid") ||
    normalized.includes("converted") ||
    normalized.includes("processed") ||
    normalized.includes("read")
      ? "green"
      : normalized.includes("pending") ||
          normalized.includes("progress") ||
          normalized.includes("draft") ||
          normalized.includes("hold") ||
          normalized.includes("awaiting") ||
          normalized.includes("submitted")
        ? "amber"
        : normalized.includes("reject") ||
            normalized.includes("failed") ||
            normalized.includes("lost") ||
            normalized.includes("suspend") ||
            normalized.includes("blacklist") ||
            normalized.includes("critical")
          ? "rose"
          : "blue";
  return <Badge tone={tone}>{displayStatus}</Badge>;
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-9 w-full rounded-md border border-slate-200 bg-white pl-3 pr-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100",
        props.type === "date" && "cursor-pointer",
        className,
      )}
      onClick={(e) => {
        if (props.type === "date" && "showPicker" in e.currentTarget) {
          try {
            (e.currentTarget as HTMLInputElement).showPicker();
          } catch {}
        }
        props.onClick?.(e);
      }}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "min-h-20 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100",
        className,
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  buttonClassName,
  children,
  onChange,
  value,
  disabled,
  name,
  id,
  placeholder,
  searchable,
  searchPlaceholder,
  onOpenChange,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  placeholder?: string;
  buttonClassName?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  onOpenChange?: (isOpen: boolean) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const toggleOpen = () => {
    if (disabled) return;
    const next = !isOpen;
    if (next && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      setOpenUpward(spaceBelow < 260 && spaceAbove > spaceBelow);
    }
    setIsOpen(next);
    onOpenChange?.(next);
  };

  const options = useMemo(() => {
    const list: { value: string; label: string }[] = [];
    const extractOptions = (nodes: ReactNode) => {
      Children.forEach(nodes, (child) => {
        if (!isValidElement(child)) return;
        if (child.type === "option") {
          const props = child.props as any;
          let label = "";
          if (Array.isArray(props.children)) {
            label = props.children.map((c: any) => (typeof c === "object" ? "" : String(c ?? ""))).join("");
          } else {
            label = String(props.children ?? props.value ?? "");
          }
          list.push({
            value: String(props.value ?? ""),
            label: label.trim(),
          });
        } else if ((child.props as any)?.children) {
          extractOptions((child.props as any).children);
        }
      });
    };
    extractOptions(children);
    return list;
  }, [children]);

  const selectedOption = useMemo(() => {
    const stringVal = value !== undefined && value !== null ? String(value) : "";
    return options.find((opt) => opt.value === stringVal) || options.find((opt) => opt.value === value) || (placeholder ? null : options[0]);
  }, [options, value, placeholder]);

  const showSearch = searchable !== undefined ? searchable : options.length > 5;

  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return options;
    const q = searchQuery.toLowerCase().trim();
    return options.filter((opt) =>
      opt.label.toLowerCase().includes(q) ||
      opt.value.toLowerCase().includes(q)
    );
  }, [options, searchQuery]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchQuery("");
        onOpenChange?.(false);
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        setSearchQuery("");
        onOpenChange?.(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onOpenChange]);

  useEffect(() => {
    if (isOpen && showSearch) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen, showSearch]);

  const handleSelect = (selectedValue: string) => {
    if (onChange) {
      const event = {
        target: {
          value: selectedValue,
          name: name || "",
          id: id || "",
        },
        currentTarget: {
          value: selectedValue,
          name: name || "",
          id: id || "",
        }
      } as unknown as React.ChangeEvent<HTMLSelectElement>;
      onChange(event);
    }
    setIsOpen(false);
    setSearchQuery("");
    onOpenChange?.(false);
  };

  return (
    <div className={cn("relative w-full", className)} ref={containerRef}>
      <select
        className="sr-only"
        value={value}
        onChange={onChange}
        disabled={disabled}
        name={name}
        id={id}
        tabIndex={-1}
        {...props}
      >
        {children}
      </select>

      <button
        type="button"
        disabled={disabled}
        onClick={toggleOpen}
        className={cn(
          "flex h-10 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 shadow-2xs outline-none transition-all hover:border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50 disabled:pointer-events-none disabled:bg-slate-50 cursor-pointer text-left",
          isOpen && "border-blue-500 ring-2 ring-blue-500/20 shadow-xs",
          buttonClassName
        )}
      >
        <span className={cn("truncate pr-2", (!selectedOption || selectedOption.value === "") && "text-slate-500 font-normal")}>
          {selectedOption?.label || placeholder || "Select..."}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-slate-400 transition-transform duration-200 shrink-0",
            isOpen && (openUpward ? "text-blue-600" : "rotate-180 text-blue-600")
          )}
        />
      </button>

      {isOpen && (
        <div
          className={cn(
            "absolute left-0 right-0 z-50 flex max-h-60 w-full flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xl ring-1 ring-black/5 animate-in fade-in duration-150",
            openUpward ? "bottom-full mb-1.5 slide-in-from-bottom-1" : "top-full mt-1.5 slide-in-from-top-1"
          )}
        >
          {showSearch && (
            <div className="flex items-center border-b border-slate-100 bg-slate-50/80 px-3 py-1.5 sticky top-0 z-10 backdrop-blur-xs">
              <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                ref={searchInputRef}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder || "Search options..."}
                className="h-7 w-full bg-transparent px-2 text-xs text-slate-800 placeholder:text-slate-400 outline-none font-medium"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition-colors"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          )}
          <div className="flex-1 overflow-y-auto p-1 space-y-0.5 max-h-56">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => {
                const isSelected =
                  opt.value === (value !== undefined && value !== null ? String(value) : "") ||
                  opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelect(opt.value)}
                    className={cn(
                      "flex w-full items-center justify-between px-3 py-2 text-left text-xs sm:text-sm rounded-lg transition-all cursor-pointer",
                      isSelected
                        ? "bg-blue-50/90 font-bold text-blue-700 shadow-2xs"
                        : "text-slate-700 font-medium hover:bg-slate-50 hover:text-slate-900"
                    )}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="h-4 w-4 text-blue-600 shrink-0 ml-2" />}
                  </button>
                );
              })
            ) : (
              <div className="px-3 py-4 text-center text-xs text-slate-400 font-medium">
                No matching options found
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function renderWithRedAsterisks(node: ReactNode): ReactNode {
  if (node === null || node === undefined || typeof node === "boolean" || typeof node === "number") {
    return node;
  }
  if (typeof node === "string") {
    if (!node.includes("*")) return node;
    const parts = node.split("*");
    return parts.map((part, i) => (
      <React.Fragment key={i}>
        {part}
        {i < parts.length - 1 && (
          <span
            className="text-red-500 font-bold ml-0.5"
            style={{ color: "#ef4444", fontWeight: "bold" }}
            aria-hidden="true"
          >
            *
          </span>
        )}
      </React.Fragment>
    ));
  }
  if (Array.isArray(node)) {
    return Children.map(node, (child) => renderWithRedAsterisks(child));
  }
  if (isValidElement(node) && (node.props as any)?.children) {
    return React.cloneElement(node as React.ReactElement<any>, {
      children: renderWithRedAsterisks((node.props as any).children),
    });
  }
  return node;
}

export function MandatoryAsterisk({ className }: { className?: string }) {
  return (
    <span
      className={cn("text-red-500 font-bold ml-0.5", className)}
      style={{ color: "#ef4444", fontWeight: "bold" }}
      aria-hidden="true"
    >
      *
    </span>
  );
}

export function Label({
  children,
  className,
  ...props
}: LabelHTMLAttributes<HTMLLabelElement> & { children: ReactNode }) {
  return (
    <label className={cn("text-sm font-bold uppercase tracking-wide text-slate-700", className)} {...props}>
      {renderWithRedAsterisks(children)}
    </label>
  );
}

export function Field({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("space-y-1.5", className)}>{children}</div>;
}

const MODAL_WIDTH_FALLBACKS: Record<string, string> = {
  "max-w-xs": "20rem",
  "max-w-sm": "24rem",
  "max-w-md": "28rem",
  "max-w-lg": "32rem",
  "max-w-xl": "36rem",
  "max-w-2xl": "42rem",
  "max-w-3xl": "48rem",
  "max-w-4xl": "56rem",
  "max-w-5xl": "64rem",
  "max-w-6xl": "72rem",
};

export function Modal({
  children,
  open,
  title,
  description,
  onClose,
  width = "max-w-2xl",
  className,
  bodyClassName,
  style,
}: {
  children: ReactNode;
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  width?: string;
  className?: string;
  bodyClassName?: string;
  style?: React.CSSProperties;
}) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const listener = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", listener);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", listener);
    };
  }, [onClose, open]);

  if (!open) return null;

  const resolvedMaxWidth =
    style?.maxWidth ||
    (MODAL_WIDTH_FALLBACKS[width] ? MODAL_WIDTH_FALLBACKS[width] : undefined);

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center p-4 sm:p-6" style={{ outline: 'none' }}>
      <button
        aria-label="Close modal overlay"
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        style={{ outline: 'none', border: 'none', boxShadow: 'none' }}
        type="button"
      />
      <div
        className={cn(
          "relative flex max-h-[90vh] w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl",
          width,
          className,
        )}
        role="dialog"
        aria-modal="true"
        style={{
          outline: "none",
          maxWidth: resolvedMaxWidth,
          ...style,
        }}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-950">{title}</h2>
            {description ? <p className="mt-0.5 text-xs text-slate-500">{description}</p> : null}
          </div>
          <Button aria-label="Close" onClick={onClose} size="icon" type="button" variant="ghost" className="h-8 w-8 text-slate-400 hover:text-slate-700">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className={cn("flex-1 px-6 py-5", bodyClassName?.includes("overflow-") ? bodyClassName : cn("overflow-y-auto", bodyClassName))}>{children}</div>
      </div>
    </div>
  );
}

export function Drawer({
  children,
  open,
  title,
  description,
  onClose,
}: {
  children: ReactNode;
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const listener = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [onClose, open]);

  if (!open) return null;
  return (
    <div className="fixed -inset-1 z-40" style={{ outline: 'none' }}>
      <button
        aria-label="Close drawer overlay"
        className="absolute inset-0 bg-slate-950/35"
        onClick={onClose}
        style={{ outline: 'none', border: 'none', boxShadow: 'none' }}
        type="button"
      />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl" style={{ outline: 'none' }}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-100" style={{ padding: '20px 24px' }}>
          <div>
            <h2 className="text-lg font-semibold text-slate-950">{title}</h2>
            {description ? <p className="mt-1 text-sm text-slate-500">{description}</p> : null}
          </div>
          <Button aria-label="Close" onClick={onClose} size="icon" type="button" variant="ghost">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex-1 overflow-auto" style={{ padding: '24px' }}>{children}</div>
      </aside>
    </div>
  );
}

export function Tabs({
  tabs,
  value,
  onChange,
}: {
  tabs: { label: string; value: string; dot?: boolean; dataTour?: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid w-full max-w-full auto-cols-[minmax(max-content,1fr)] grid-flow-col gap-[clamp(0.6rem,1.1vw,1rem)] overflow-x-auto rounded-md border border-slate-200 bg-slate-50 p-1">
      {tabs.map((tab) => (
        <button
          className={cn(
            "h-8 w-full whitespace-nowrap rounded px-[0.875rem] text-sm font-medium text-slate-600 transition",
            value === tab.value && "bg-white text-slate-950 shadow-sm",
          )}
          key={tab.value}
          data-tour={tab.dataTour || ('tab-' + tab.value)}
          onClick={() => onChange(tab.value)}
          type="button"
        >
          <span className="inline-flex items-center gap-1.5">
            {tab.label}
            {tab.dot ? (
              <span className="relative flex h-1.5 w-1.5 shrink-0" title="Pending action required">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-60" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#0095da]" />
              </span>
            ) : null}
          </span>
        </button>
      ))}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-slate-100", className)} />;
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-52 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
      <p className="text-base font-semibold text-slate-950">{title}</p>
      <p className="mt-2 max-w-md text-sm text-slate-500">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export { DatePicker, type DatePickerProps } from "./date-picker";
