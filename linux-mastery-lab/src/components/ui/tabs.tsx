import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react'
import { Tabs as T } from 'radix-ui'
import { cn } from '@/lib/utils'

export const Tabs = T.Root

export const TabsList = forwardRef<ElementRef<typeof T.List>, ComponentPropsWithoutRef<typeof T.List>>(
  ({ className, ...props }, ref) => (
    <T.List
      ref={ref}
      className={cn(
        'inline-flex items-center gap-1 rounded-[10px] border border-line bg-surface p-1',
        className,
      )}
      {...props}
    />
  ),
)
TabsList.displayName = 'TabsList'

export const TabsTrigger = forwardRef<
  ElementRef<typeof T.Trigger>,
  ComponentPropsWithoutRef<typeof T.Trigger>
>(({ className, ...props }, ref) => (
  <T.Trigger
    ref={ref}
    className={cn(
      'inline-flex h-8 items-center gap-2 rounded-[7px] px-3 text-sm font-medium text-ink-muted transition-colors duration-150 hover:text-ink data-[state=active]:bg-surface-3 data-[state=active]:text-ink data-[state=active]:shadow-[inset_0_1px_0_var(--highlight)] [&_svg]:size-4',
      className,
    )}
    {...props}
  />
))
TabsTrigger.displayName = 'TabsTrigger'

export const TabsContent = forwardRef<
  ElementRef<typeof T.Content>,
  ComponentPropsWithoutRef<typeof T.Content>
>(({ className, ...props }, ref) => (
  <T.Content ref={ref} className={cn('outline-none', className)} {...props} />
))
TabsContent.displayName = 'TabsContent'
