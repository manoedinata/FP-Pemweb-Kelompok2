// Shared by ActivityCard and AchievementCard so both cards keep one look
export const CARD = 'relative flex h-full flex-col overflow-hidden rounded-card border border-hairline bg-surface transition-colors duration-150 ease-soft hover:border-border'
// aspect ratio is set per card: activity posters 4:3, achievement photos 1:1
export const IMAGE = 'w-full bg-accent-soft object-cover'
export const IMAGE_EMPTY = 'flex items-center justify-center font-medium text-accent'
export const BODY = 'flex flex-1 flex-col gap-1 p-4'
export const TITLE = 'm-0 text-base font-medium leading-tight'
export const META = 'm-0 text-[13px] text-fg-muted tabular-nums'
