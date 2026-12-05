import { Button as BaseButton, type ButtonProps as BaseButtonProps } from "@opencode/ui/button"
import { Icon as BaseIcon, type IconProps } from "@opencode/ui/icon"
import { IconButton as BaseIconButton } from "@opencode/ui/icon-button"
import { type ComponentProps, type JSX, splitProps } from "solid-js"
import { iconName } from "./icons"

/**
 * The agent manager's views are written against a slightly different component vocabulary than the shared
 * library (variant names, icons passed by name). These adapters translate it, so each view keeps its original
 * markup and only changes here if the shared components change.
 */

import { Tooltip, type TooltipProps } from "@opencode/ui/tooltip"
export { Dialog } from "@opencode/ui/dialog"
export { ContextMenu } from "@opencode/ui/context-menu"
export { HoverCard } from "@opencode/ui/hover-card"
export { Popover } from "@opencode/ui/popover"
export { ResizeHandle } from "@opencode/ui/resize-handle"
export { Spinner } from "@opencode/ui/spinner"

export { Tooltip }
export type { IconProps }

export function TooltipKeybind(props: Omit<TooltipProps, "value"> & { title: string; keybind: string }) {
  const [local, rest] = splitProps(props, ["title", "keybind"])
  return (
    <Tooltip
      {...rest}
      value={
        <div data-slot="tooltip-keybind">
          <span>{local.title}</span>
          <span data-slot="tooltip-keybind-key">{local.keybind}</span>
        </div>
      }
    />
  )
}

export function Icon(props: IconProps) {
  const [local, rest] = splitProps(props, ["name"])
  return <BaseIcon {...rest} name={iconName(local.name)} />
}

type Variant = "primary" | "secondary" | "ghost" | "pill"

const BUTTON_VARIANT: Record<Variant, NonNullable<BaseButtonProps["variant"]>> = {
  primary: "submit",
  secondary: "neutral",
  ghost: "ghost",
  pill: "outline",
}

type BaseIconButtonProps = ComponentProps<typeof BaseIconButton>

const ICON_BUTTON_VARIANT: Record<Variant, NonNullable<BaseIconButtonProps["variant"]>> = {
  primary: "submit",
  secondary: "neutral",
  ghost: "ghost",
  pill: "ghost-muted",
}

export type ButtonProps = Omit<BaseButtonProps, "variant"> & { variant?: Variant }

export function Button(props: ButtonProps) {
  const [local, rest] = splitProps(props, ["variant", "icon"])
  return (
    <BaseButton
      {...rest}
      variant={BUTTON_VARIANT[local.variant ?? "secondary"]}
      icon={local.icon === undefined ? undefined : iconName(local.icon)}
    />
  )
}

export type IconButtonProps = Omit<ComponentProps<"button">, "children"> & {
  variant?: Variant
  size?: BaseIconButtonProps["size"]
  icon: string | JSX.Element
}

export function IconButton(props: IconButtonProps) {
  const [local, rest] = splitProps(props, ["variant", "icon", "size"])
  return (
    <BaseIconButton
      {...rest}
      size={local.size}
      variant={ICON_BUTTON_VARIANT[local.variant ?? "ghost"]}
      icon={typeof local.icon === "string" ? <Icon name={local.icon} size={local.size === "large" ? "normal" : "small"} /> : local.icon}
    />
  )
}
