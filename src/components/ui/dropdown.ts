export interface DropdownOption<T extends string = string> {
  value: T | null
  label: string
  description?: string
  disabled?: boolean
}
