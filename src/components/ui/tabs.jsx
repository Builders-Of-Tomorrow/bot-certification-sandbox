import * as React from "react"
import * as TabsPrimitive from "@radix-ui/react-tabs"

import { cn } from "@/lib/utils"

const Tabs = TabsPrimitive.Root

/**
 * @param {React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>} props
 * @param {React.ForwardedRef<React.ElementRef<typeof TabsPrimitive.List>>} ref
 */
function TabsListRender({ className, ...props }, ref) {
  return (
    <TabsPrimitive.List
      ref={ref}
      className={cn(
        "inline-flex h-9 items-center justify-center rounded-lg bg-muted p-1 text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

const TabsList = React.forwardRef(TabsListRender)
TabsList.displayName = TabsPrimitive.List.displayName

/**
 * @param {React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>} props
 * @param {React.ForwardedRef<React.ElementRef<typeof TabsPrimitive.Trigger>>} ref
 */
function TabsTriggerRender({ className, ...props }, ref) {
  return (
    <TabsPrimitive.Trigger
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow",
        className
      )}
      {...props}
    />
  )
}

const TabsTrigger = React.forwardRef(TabsTriggerRender)
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName

/**
 * @param {React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>} props
 * @param {React.ForwardedRef<React.ElementRef<typeof TabsPrimitive.Content>>} ref
 */
function TabsContentRender({ className, ...props }, ref) {
  return (
    <TabsPrimitive.Content
      ref={ref}
      className={cn(
        "mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className
      )}
      {...props}
    />
  )
}

const TabsContent = React.forwardRef(TabsContentRender)
TabsContent.displayName = TabsPrimitive.Content.displayName

export { Tabs, TabsList, TabsTrigger, TabsContent }
