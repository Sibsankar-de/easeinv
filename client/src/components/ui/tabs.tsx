"use client"

import * as React from "react"

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

function TabsRoot({
  className,
  orientation = "horizontal",
  ...props
}: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      className={cn(
        "group/tabs flex gap-2 data-horizontal:flex-col",
        className
      )}
      {...props}
    />
  )
}

const tabsListVariants = cva(
  "group/tabs-list inline-flex w-fit items-center justify-center rounded-lg p-[3px] text-muted-foreground group-data-horizontal/tabs:h-8 group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col data-[variant=line]:rounded-none",
  {
    variants: {
      variant: {
        default: "bg-muted",
        line: "gap-1 bg-transparent",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function TabsList({
  className,
  variant = "default",
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  )
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "relative inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5 rounded-md border border-transparent px-1.5 py-0.5 text-sm font-medium whitespace-nowrap text-foreground/60 transition-all group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 has-data-[icon=inline-end]:pr-1 has-data-[icon=inline-start]:pl-1 aria-disabled:pointer-events-none aria-disabled:opacity-50 dark:text-muted-foreground dark:hover:text-foreground group-data-[variant=default]/tabs-list:data-active:shadow-sm group-data-[variant=line]/tabs-list:data-active:shadow-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        "group-data-[variant=line]/tabs-list:bg-transparent group-data-[variant=line]/tabs-list:data-active:bg-transparent dark:group-data-[variant=line]/tabs-list:data-active:border-transparent dark:group-data-[variant=line]/tabs-list:data-active:bg-transparent",
        "data-active:bg-background data-active:text-foreground dark:data-active:border-input dark:data-active:bg-input/30 dark:data-active:text-foreground",
        "after:absolute after:bg-foreground after:opacity-0 after:transition-opacity group-data-horizontal/tabs:after:inset-x-0 group-data-horizontal/tabs:after:bottom-[-5px] group-data-horizontal/tabs:after:h-0.5 group-data-vertical/tabs:after:inset-y-0 group-data-vertical/tabs:after:-right-1 group-data-vertical/tabs:after:w-0.5 group-data-[variant=line]/tabs-list:data-active:after:opacity-100",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("flex-1 text-sm outline-none", className)}
      {...props}
    />
  )
}

/* ------------------------------------------------------------------------ */
/* EaseInv section tabs: `tabs` array + underlined list (design.md §5.2)     */
/* ------------------------------------------------------------------------ */

const TabContext = React.createContext<{ activeTab: string }>({ activeTab: "" })
const useTabContext = () => React.useContext(TabContext)

interface TabItem {
  id: string
  label: string
  icon?: React.ComponentType<{ className?: string }>
}

interface SectionTabsProps {
  children?: React.ReactNode
  tabs: TabItem[]
  activeTab: string
  onChange: (id: string) => void
  className?: string
}

function SectionTabs({ children, tabs, activeTab, onChange, className }: SectionTabsProps) {
  return (
    <TabContext.Provider value={{ activeTab }}>
      <TabsRoot
        value={activeTab}
        onValueChange={(value) => onChange(String(value))}
        className="gap-0"
      >
        <TabsList
          variant="line"
          className={cn(
            "no-scrollbar mb-6 h-auto! w-full justify-start gap-5 overflow-x-auto border-b p-0",
            className
          )}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon
            return (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className="flex-none rounded-none px-0.5 pt-1 pb-3 after:bg-primary group-data-horizontal/tabs:after:bottom-[-1px] data-active:text-foreground"
              >
                {Icon && <Icon className="size-4" />}
                {tab.label}
              </TabsTrigger>
            )
          })}
        </TabsList>
        {children}
      </TabsRoot>
    </TabContext.Provider>
  )
}

/** Panel for a SectionTabs tab; renders only while its tab is active. */
function TabContent({
  tabId,
  children,
  ...props
}: { tabId: string; children: React.ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  const { activeTab } = useTabContext()
  if (activeTab !== tabId) return null
  return (
    <div role="tabpanel" {...props}>
      {children}
    </div>
  )
}

/** `Tabs` = shadcn root, or the EaseInv section tabs when `tabs` is passed. */
function Tabs(props: TabsPrimitive.Root.Props | SectionTabsProps) {
  if ("tabs" in props && Array.isArray(props.tabs)) {
    return <SectionTabs {...(props as SectionTabsProps)} />
  }
  return <TabsRoot {...(props as TabsPrimitive.Root.Props)} />
}

export {
  Tabs,
  TabsRoot,
  TabsList,
  TabsTrigger,
  TabsContent,
  TabContent,
  TabContext,
  useTabContext,
  tabsListVariants,
}
export type { TabItem, SectionTabsProps }
