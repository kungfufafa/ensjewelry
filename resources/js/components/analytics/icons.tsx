import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

function Icon({ children, className = 'size-4', ...props }: IconProps) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
            className={className}
            {...props}
        >
            {children}
        </svg>
    );
}

export const IconOverview = (p: IconProps) => (
    <Icon {...p}>
        <rect x="3" y="3" width="7" height="9" rx="1.5" />
        <rect x="14" y="3" width="7" height="5" rx="1.5" />
        <rect x="14" y="12" width="7" height="9" rx="1.5" />
        <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </Icon>
);
export const IconRealtime = (p: IconProps) => (
    <Icon {...p}>
        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </Icon>
);
export const IconAcquisition = (p: IconProps) => (
    <Icon {...p}>
        <path d="M12 3v12" />
        <path d="m7 10 5 5 5-5" />
        <path d="M5 21h14" />
    </Icon>
);
export const IconBehavior = (p: IconProps) => (
    <Icon {...p}>
        <path d="m4 4 7 17 2.5-7.5L21 11Z" />
    </Icon>
);
export const IconAudience = (p: IconProps) => (
    <Icon {...p}>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18" />
        <path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18" />
    </Icon>
);
export const IconConversions = (p: IconProps) => (
    <Icon {...p}>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="5" />
        <circle cx="12" cy="12" r="1" />
    </Icon>
);
export const IconVisitors = (p: IconProps) => (
    <Icon {...p}>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
        <path d="M16 4.5a3.5 3.5 0 0 1 0 7" />
        <path d="M18 14.5a6.5 6.5 0 0 1 3.5 5.5" />
    </Icon>
);
export const IconUsers = (p: IconProps) => (
    <Icon {...p}>
        <path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6Z" />
        <path d="m9 12 2 2 4-4" />
    </Icon>
);
export const IconKey = (p: IconProps) => (
    <Icon {...p}>
        <path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z" />
        <circle cx="16.5" cy="7.5" r=".5" fill="currentColor" />
    </Icon>
);
export const IconSettings = (p: IconProps) => (
    <Icon {...p}>
        <path d="M4 7h10" />
        <path d="M18 7h2" />
        <circle cx="16" cy="7" r="2" />
        <path d="M4 17h2" />
        <path d="M10 17h10" />
        <circle cx="8" cy="17" r="2" />
    </Icon>
);
export const IconMenu = (p: IconProps) => (
    <Icon {...p}>
        <path d="M4 6h16" />
        <path d="M4 12h16" />
        <path d="M4 18h16" />
    </Icon>
);
export const IconClose = (p: IconProps) => (
    <Icon {...p}>
        <path d="M6 6l12 12" />
        <path d="M18 6 6 18" />
    </Icon>
);
export const IconDownload = (p: IconProps) => (
    <Icon {...p}>
        <path d="M12 4v11" />
        <path d="m7 10 5 5 5-5" />
        <path d="M5 20h14" />
    </Icon>
);
export const IconChevronDown = (p: IconProps) => (
    <Icon {...p}>
        <path d="m6 9 6 6 6-6" />
    </Icon>
);
export const IconChevronRight = (p: IconProps) => (
    <Icon {...p}>
        <path d="m9 6 6 6-6 6" />
    </Icon>
);
export const IconChevronLeft = (p: IconProps) => (
    <Icon {...p}>
        <path d="m15 6-6 6 6 6" />
    </Icon>
);
export const IconArrowUp = (p: IconProps) => (
    <Icon {...p}>
        <path d="M12 19V5" />
        <path d="m6 11 6-6 6 6" />
    </Icon>
);
export const IconArrowDown = (p: IconProps) => (
    <Icon {...p}>
        <path d="M12 5v14" />
        <path d="m6 13 6 6 6-6" />
    </Icon>
);
export const IconInfo = (p: IconProps) => (
    <Icon {...p}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5" />
        <path d="M12 8h.01" />
    </Icon>
);
export const IconLogout = (p: IconProps) => (
    <Icon {...p}>
        <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
        <path d="m10 16-4-4 4-4" />
        <path d="M6 12h10" />
    </Icon>
);
export const IconSearch = (p: IconProps) => (
    <Icon {...p}>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
    </Icon>
);
export const IconFilter = (p: IconProps) => (
    <Icon {...p}>
        <path d="M4 6h16M7 12h10M10 18h4" />
    </Icon>
);
export const IconCalendar = (p: IconProps) => (
    <Icon {...p}>
        <rect x="3.5" y="5" width="17" height="15" rx="2" />
        <path d="M3.5 10h17" />
        <path d="M8 3v4" />
        <path d="M16 3v4" />
    </Icon>
);
export const IconPlus = (p: IconProps) => (
    <Icon {...p}>
        <path d="M12 5v14" />
        <path d="M5 12h14" />
    </Icon>
);
export const IconExternal = (p: IconProps) => (
    <Icon {...p}>
        <path d="M14 4h6v6" />
        <path d="M20 4 11 13" />
        <path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4" />
    </Icon>
);
export const IconPage = (p: IconProps) => (
    <Icon {...p}>
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
        <path d="M14 3v5h5" />
    </Icon>
);
export const IconClick = (p: IconProps) => (
    <Icon {...p}>
        <path d="m9 9 5 12 1.8-5.2L21 14Z" />
        <path d="M7.2 2.2 8 5.1" />
        <path d="m5.1 8-2.9-.8" />
        <path d="M14 4.1 12 6" />
        <path d="m6 12-1.9 2" />
    </Icon>
);
export const IconEye = (p: IconProps) => (
    <Icon {...p}>
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
    </Icon>
);
export const IconNews = (p: IconProps) => (
    <Icon {...p}>
        <path d="M4 5a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1v14a1 1 0 0 0 1 1H6a2 2 0 0 1-2-2Z" />
        <path d="M17 9h2a1 1 0 0 1 1 1v8a2 2 0 0 1-2 2" />
        <path d="M8 8h5" />
        <path d="M8 12h5" />
        <path d="M8 16h3" />
    </Icon>
);
export const IconPencil = (p: IconProps) => (
    <Icon {...p}>
        <path d="M4 20h4L19 9a2.83 2.83 0 0 0-4-4L4 16v4Z" />
        <path d="m13.5 6.5 4 4" />
    </Icon>
);
export const IconTrash = (p: IconProps) => (
    <Icon {...p}>
        <path d="M4 7h16" />
        <path d="M10 11v6" />
        <path d="M14 11v6" />
        <path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12" />
        <path d="M9 7V4h6v3" />
    </Icon>
);
export const IconDots = (p: IconProps) => (
    <Icon {...p}>
        <circle cx="12" cy="5" r="1" fill="currentColor" />
        <circle cx="12" cy="12" r="1" fill="currentColor" />
        <circle cx="12" cy="19" r="1" fill="currentColor" />
    </Icon>
);
export const IconGrip = (p: IconProps) => (
    <Icon {...p}>
        <circle cx="9" cy="6" r="1" fill="currentColor" />
        <circle cx="15" cy="6" r="1" fill="currentColor" />
        <circle cx="9" cy="12" r="1" fill="currentColor" />
        <circle cx="15" cy="12" r="1" fill="currentColor" />
        <circle cx="9" cy="18" r="1" fill="currentColor" />
        <circle cx="15" cy="18" r="1" fill="currentColor" />
    </Icon>
);
export const IconTag = (p: IconProps) => (
    <Icon {...p}>
        <path d="M3 12.6V4a1 1 0 0 1 1-1h8.6a1 1 0 0 1 .7.3l7.4 7.4a1 1 0 0 1 0 1.4l-8.6 8.6a1 1 0 0 1-1.4 0l-7.4-7.4a1 1 0 0 1-.3-.7Z" />
        <circle cx="8" cy="8" r="1.5" />
    </Icon>
);
export const IconStar = (p: IconProps) => (
    <Icon {...p}>
        <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9Z" />
    </Icon>
);
export const IconSparkle = (p: IconProps) => (
    <Icon {...p}>
        <path d="M12 3c.5 4.2 1.8 5.5 6 6-4.2.5-5.5 1.8-6 6-.5-4.2-1.8-5.5-6-6 4.2-.5 5.5-1.8 6-6Z" />
        <path d="M18.5 15.5c.2 1.6.9 2.3 2.5 2.5-1.6.2-2.3.9-2.5 2.5-.2-1.6-.9-2.3-2.5-2.5 1.6-.2 2.3-.9 2.5-2.5Z" />
    </Icon>
);
export const IconHome = (p: IconProps) => (
    <Icon {...p}>
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
    </Icon>
);
export const IconChevronsLeft = (p: IconProps) => (
    <Icon {...p}>
        <path d="m11 17-5-5 5-5" />
        <path d="m18 17-5-5 5-5" />
    </Icon>
);
export const IconChevronsRight = (p: IconProps) => (
    <Icon {...p}>
        <path d="m6 17 5-5-5-5" />
        <path d="m13 17 5-5-5-5" />
    </Icon>
);
export const IconArrowUpRight = (p: IconProps) => (
    <Icon {...p}>
        <path d="M7 17 17 7" />
        <path d="M8 7h9v9" />
    </Icon>
);
export const IconPercent = (p: IconProps) => (
    <Icon {...p}>
        <line x1="19" y1="5" x2="5" y2="19" />
        <circle cx="6.5" cy="6.5" r="2.5" />
        <circle cx="17.5" cy="17.5" r="2.5" />
    </Icon>
);
export const IconLayers = (p: IconProps) => (
    <Icon {...p}>
        <path d="m12 3 9 4.5-9 4.5-9-4.5Z" />
        <path d="m3 12 9 4.5 9-4.5" />
        <path d="m3 16.5 9 4.5 9-4.5" />
    </Icon>
);

// Rich text toolbar.
export const IconBold = (p: IconProps) => (
    <Icon {...p}>
        <path d="M7 12h8a4 4 0 0 1 0 8H7V4h7a4 4 0 0 1 0 8" />
    </Icon>
);
export const IconItalic = (p: IconProps) => (
    <Icon {...p}>
        <path d="M19 4h-9" />
        <path d="M14 20H5" />
        <path d="M15 4 9 20" />
    </Icon>
);
export const IconUnderline = (p: IconProps) => (
    <Icon {...p}>
        <path d="M6 4v6a6 6 0 0 0 12 0V4" />
        <path d="M4 20h16" />
    </Icon>
);
export const IconStrike = (p: IconProps) => (
    <Icon {...p}>
        <path d="M16 4H9a3 3 0 0 0-2.8 4" />
        <path d="M14 12a4 4 0 0 1 0 8H6" />
        <path d="M4 12h16" />
    </Icon>
);
export const IconList = (p: IconProps) => (
    <Icon {...p}>
        <path d="M9 6h11" />
        <path d="M9 12h11" />
        <path d="M9 18h11" />
        <path d="M4.5 6h.01" />
        <path d="M4.5 12h.01" />
        <path d="M4.5 18h.01" />
    </Icon>
);
export const IconListOrdered = (p: IconProps) => (
    <Icon {...p}>
        <path d="M10 6h10" />
        <path d="M10 12h10" />
        <path d="M10 18h10" />
        <path d="M4 4h1v5" />
        <path d="M4 9h2" />
        <path d="M6 20H4c0-1 2-2 2-3s-1-1.5-2-1" />
    </Icon>
);
export const IconQuote = (p: IconProps) => (
    <Icon {...p}>
        <path d="M4 11h4a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a4 4 0 0 1 4-4" />
        <path d="M14 11h4a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V9a4 4 0 0 1 4-4" />
    </Icon>
);
export const IconDivider = (p: IconProps) => (
    <Icon {...p}>
        <path d="M4 12h16" />
    </Icon>
);
export const IconLink = (p: IconProps) => (
    <Icon {...p}>
        <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
        <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
    </Icon>
);
export const IconImage = (p: IconProps) => (
    <Icon {...p}>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="9" cy="9" r="2" />
        <path d="m21 15-3-3a2 2 0 0 0-2.8 0L6 21" />
    </Icon>
);
export const IconUndo = (p: IconProps) => (
    <Icon {...p}>
        <path d="M9 14 4 9l5-5" />
        <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </Icon>
);
export const IconRedo = (p: IconProps) => (
    <Icon {...p}>
        <path d="m15 14 5-5-5-5" />
        <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
    </Icon>
);
